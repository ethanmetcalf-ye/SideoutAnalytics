import datetime as dt

import psycopg
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import make_url
from test_loader import fixture_game

from sideout_analytics.api import main as api
from sideout_analytics.db.loader import ParsedGame, load_game
from sideout_analytics.db.tables import MatchState


@pytest.fixture
def ingest_run_id(database) -> int:
    return database.execute(
        "INSERT INTO ingest_run (job, started_at, status) VALUES ('test', now(), 'running') RETURNING ingest_run_id"
    ).fetchone()[0]


@pytest.fixture
def client(database_schema, monkeypatch):
    """
    the api reading the test schema, without its lifespan or pool.
    """
    database_url, schema = database_schema
    url = make_url(database_url).set(drivername="postgresql").render_as_string(hide_password=False)

    async def test_connection():
        async with await psycopg.AsyncConnection.connect(url, options=f"-c search_path={schema}") as connection:
            yield connection

    monkeypatch.setitem(api.app.dependency_overrides, api.get_connection, test_connection)
    return TestClient(api.app)


def nebraska_game(source_game_id: str, start_time: dt.datetime, *, won: bool | None, season: int = 2025) -> ParsedGame:
    """
    the Nebraska vs LIU fixture on another date, with Nebraska winning or
    losing it. won=None is a match that hasn't been played.
    """
    game = fixture_game("6500656")
    nebraska, long_island = game.match.teams
    if won is None:
        state, results = MatchState.PRE, ((None, None), (None, None))
    else:
        state, results = MatchState.FINAL, ((3, True), (0, False)) if won else ((0, False), (3, True))
    teams = tuple(
        team.model_copy(update={"sets_won": sets_won, "is_winner": is_winner})
        for team, (sets_won, is_winner) in zip((nebraska, long_island), results, strict=True)
    )
    match = game.match.model_copy(
        update={
            "source_game_id": source_game_id,
            "start_time": start_time,
            "season": season,
            "state": state,
            "teams": teams,
        }
    )
    return ParsedGame(match, game.scoreboard)


def test_games_returns_a_game(client, database, ingest_run_id) -> None:
    """
    a tournament final: 8 pm Eastern on Dec 5, which is already Dec 6 in UTC.
    """
    match_id = load_game(database, fixture_game("6500656"), ingest_run_id).match_id

    response = client.get("/games", params={"from": "2025-12-05", "to": "2025-12-06"})

    assert response.status_code == 200
    (game,) = response.json()
    home, away = game.pop("home"), game.pop("away")
    sets = game.pop("sets")
    assert game == {
        "id": match_id,
        "state": "final",
        "start_time": "2025-12-06T01:00:00Z",
        "venue_city": "Lincoln",
        "venue_state": "NE",
        "is_neutral_site": None,
        "bracket_round": "1",
    }
    assert (home["name"], home["short_name"], home["color"]) == ("Nebraska", "NEB", "#C8102E")
    assert (home["conference"], home["rank"], home["seed"]) == ("big-ten", None, 1)
    assert (home["sets_won"], home["is_winner"]) == (3, True)
    assert (away["name"], away["conference"], away["sets_won"], away["is_winner"]) == ("LIU", "nec", 0, False)
    assert len(sets) == 3
    assert all(score["home"] > score["away"] for score in sets)


def test_games_uses_eastern_days(client, database, ingest_run_id) -> None:
    """
    the same game isn't on Dec 6, its UTC day, and to is exclusive.
    """
    load_game(database, fixture_game("6500656"), ingest_run_id)

    assert client.get("/games", params={"from": "2025-12-06", "to": "2025-12-07"}).json() == []
    assert client.get("/games", params={"from": "2025-12-04", "to": "2025-12-05"}).json() == []


def test_games_records_are_going_into_the_match(client, database, ingest_run_id) -> None:
    """
    a match's own result, later matches and other seasons don't count, and
    an unplayed match gets the record so far. Loaded out of order on purpose.
    """
    for source_game_id, day, won in (
        ("third", 5, True),
        ("first", 1, True),
        ("unplayed", 7, None),
        ("second", 3, False),
    ):
        start_time = dt.datetime(2025, 9, day, 23, tzinfo=dt.UTC)
        load_game(database, nebraska_game(source_game_id, start_time, won=won), ingest_run_id)
    last_season = nebraska_game("last season", dt.datetime(2024, 9, 1, 23, tzinfo=dt.UTC), won=True, season=2024)
    load_game(database, last_season, ingest_run_id)

    games = client.get("/games", params={"from": "2025-09-01", "to": "2025-09-08"}).json()

    assert [(game["home"]["wins"], game["home"]["losses"]) for game in games] == [(0, 0), (1, 0), (1, 1), (2, 1)]
    assert [(game["away"]["wins"], game["away"]["losses"]) for game in games] == [(0, 0), (0, 1), (1, 1), (1, 2)]
    assert games[-1]["state"] == "pre"
    assert games[-1]["home"]["is_winner"] is None


def test_games_filters_match_either_side(client, database, ingest_run_id) -> None:
    load_game(database, fixture_game("6500656"), ingest_run_id)
    week = {"from": "2025-12-01", "to": "2025-12-08"}
    (game,) = client.get("/games", params=week).json()

    for conference in ("big-ten", "nec"):
        assert client.get("/games", params={**week, "conference": conference}).json() == [game]
    for side in ("home", "away"):
        assert client.get("/games", params={**week, "team": game[side]["id"]}).json() == [game]
    assert client.get("/games", params={**week, "conference": "sec"}).json() == []
    assert client.get("/games", params={**week, "team": 2**63 - 1}).json() == []


@pytest.mark.parametrize(
    ("from_day", "to_day", "status_code"),
    [
        ("2025-12-01", "2026-01-01", 200),
        ("2025-12-01", "2026-01-02", 422),
        ("2025-12-01", "2025-12-01", 422),
        ("2025-12-02", "2025-12-01", 422),
        ("2025-02-31", "2025-03-01", 422),
        (None, "2025-12-01", 422),
    ],
)
def test_games_checks_the_date_range(client, database, from_day, to_day, status_code) -> None:
    params = {name: day for name, day in (("from", from_day), ("to", to_day)) if day is not None}

    assert client.get("/games", params=params).status_code == status_code


@pytest.mark.parametrize(
    "filters",
    [{"team": 2**63}, {"team": 0}, {"conference": "\x00"}, {"conference": "Big Ten"}, {"conference": ""}],
)
def test_games_rejects_filters_that_cannot_match(client, database, filters) -> None:
    """
    a team id past bigint or a NUL character is an error in Postgres, so they have to stop here.
    """
    params = {"from": "2025-12-01", "to": "2025-12-08", **filters}

    assert client.get("/games", params=params).status_code == 422


def test_latest_day(client, database, ingest_run_id) -> None:
    """
    before is exclusive and Eastern: 8 pm on Dec 5 is Dec 6 in UTC, and still counts as Dec 5.
    """
    load_game(database, fixture_game("6500656"), ingest_run_id)

    def latest(before: str) -> str | None:
        return client.get("/games/latest-day", params={"before": before}).json()["day"]

    assert latest("2026-07-01") == "2025-12-05"
    assert latest("2025-12-06") == "2025-12-05"
    assert latest("2025-12-05") is None
