import os
import pathlib
import re
import subprocess
import sys
import time
import uuid

import psycopg
import pytest
from sqlalchemy.engine import make_url
from test_loader import fixture_game

from sideout_analytics.db.loader import connect, load_game
from sideout_analytics.db.readonly import run_query

REPO_ROOT = pathlib.Path(__file__).parent.parent
VIEWS = {"teams", "team_matches", "player_match_stats", "poll_rankings"}


@pytest.fixture(scope="module")
def migrated_database(tmp_path_factory):
    """
    a throwaway database at the latest migration, since tables.py doesn't have
    the views. Yields the owner's url and the url of a login that is only a
    member of sideout_readonly, so the real role's password isn't touched.
    """
    database_url = os.environ.get("TEST_DATABASE_URL")
    if not database_url:
        if os.environ.get("REQUIRE_TEST_DB") == "1":
            pytest.fail("TEST_DATABASE_URL isn't set and REQUIRE_TEST_DB=1.")
        pytest.skip("TEST_DATABASE_URL isn't set.")
    name = f"test_{uuid.uuid4().hex[:12]}"
    owner_url = make_url(database_url).set(database=name).render_as_string(hide_password=False)
    reader_url = make_url(owner_url).set(username=name, password=name).render_as_string(hide_password=False)
    with connect(database_url) as connection:
        connection.execute(f"CREATE DATABASE {name}")
        try:
            # its own process, alembic's logging config would change this one's
            subprocess.run(
                [sys.executable, "-m", "alembic", "upgrade", "head"],
                cwd=REPO_ROOT,
                env={**os.environ, "DATABASE_URL": owner_url, "DATA_DIRECTORY": str(tmp_path_factory.mktemp("data"))},
                check=True,
            )
            connection.execute(f"CREATE ROLE {name} LOGIN PASSWORD '{name}' IN ROLE sideout_readonly")
            yield owner_url, reader_url
        finally:
            connection.execute(f"DROP DATABASE {name} WITH (FORCE)")
            connection.execute(f"DROP ROLE IF EXISTS {name}")


@pytest.fixture
def reader_url(migrated_database):
    return migrated_database[1]


def test_views_exist_and_are_readable(reader_url) -> None:
    """
    the role reads every view by its short name, and there are no others.
    """
    result = run_query(reader_url, "SELECT table_name FROM information_schema.views WHERE table_schema = 'api'")
    assert {name for (name,) in result.rows} == VIEWS
    for view in VIEWS:
        run_query(reader_url, f"SELECT * FROM {view}")  # noqa: S608


def test_views_are_documented(migrated_database) -> None:
    """
    the comments are what the assistant knows about a view, so none is missing.
    """
    with connect(migrated_database[0]) as connection:
        undocumented = connection.execute(
            """
            SELECT c.relname, a.attname
            FROM pg_class AS c
            INNER JOIN pg_attribute AS a ON a.attrelid = c.oid AND a.attnum > 0
            WHERE c.relnamespace = 'api'::regnamespace
                AND (col_description(c.oid, a.attnum) IS NULL OR obj_description(c.oid, 'pg_class') IS NULL)
            """
        ).fetchall()
    assert undocumented == []


@pytest.mark.parametrize("table", ["match", "ingest_run", "raw_response", "load_failure"])
def test_role_cannot_read_tables(reader_url, table) -> None:
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        run_query(reader_url, f"SELECT * FROM public.{table}")  # noqa: S608


def test_role_cannot_write(reader_url) -> None:
    """
    the grants alone stop a write, without run_query's read-only transaction.
    """
    with connect(reader_url) as connection:
        for statement in (
            "DELETE FROM public.match",
            "CREATE TABLE public.notes (id int)",
            "CREATE TABLE api.notes (id int)",
        ):
            with pytest.raises(psycopg.errors.InsufficientPrivilege):
                connection.execute(statement)


@pytest.mark.parametrize(
    "query",
    [
        "SET statement_timeout = 0",
        "DROP VIEW api.teams",
        "SELECT 1; SELECT 2",
        "SELECT 1; COMMIT; SET statement_timeout = 0",
        "WITH gone AS (DELETE FROM api.teams RETURNING *) SELECT * FROM gone",
    ],
)
def test_run_query_only_takes_one_select(reader_url, query) -> None:
    with pytest.raises(psycopg.Error):
        run_query(reader_url, query)


def test_run_query_returns_columns_and_rows(reader_url) -> None:
    """
    a trailing semicolon and a % are both normal in SQL the model writes.
    """
    result = run_query(reader_url, "SELECT 1 AS one, 'a' LIKE 'a%' AS matches;")
    assert result.columns == ["one", "matches"]
    assert result.rows == [(1, True)]
    assert not result.truncated


@pytest.mark.parametrize(("available", "truncated"), [(3, False), (4, True)])
def test_run_query_caps_rows(reader_url, available, truncated) -> None:
    result = run_query(reader_url, f"SELECT generate_series(1, {available})", max_rows=3)
    assert result.rows == [(1,), (2,), (3,)]
    assert result.truncated is truncated


def test_run_query_times_out(reader_url) -> None:
    """
    also when the query turns the timeout off for itself.
    """
    for query in (
        "SELECT pg_sleep(30)",
        "SELECT set_config('statement_timeout', '0', false), pg_sleep(30)",
    ):
        with pytest.raises(psycopg.errors.QueryCanceled):
            run_query(reader_url, query, timeout_seconds=1)


def test_run_query_has_one_deadline(reader_url) -> None:
    """
    a slow query can't get a fresh timeout with every batch, or turn it off
    in its first rows.
    """
    started = time.monotonic()
    with pytest.raises(psycopg.errors.QueryCanceled):
        run_query(
            reader_url,
            "SELECT set_config('statement_timeout', '0', false), pg_sleep(0.05) FROM generate_series(1, 200)",
            timeout_seconds=1,
        )
    assert time.monotonic() - started < 3


def test_run_query_caps_size(reader_url) -> None:
    result = run_query(reader_url, "SELECT repeat('x', 40) FROM generate_series(1, 5)", max_characters=100)
    assert len(result.rows) == 2
    assert result.truncated


def test_run_query_refuses_a_superuser(migrated_database) -> None:
    with pytest.raises(ValueError, match="superuser"):
        run_query(migrated_database[0], "SELECT 1")


def test_role_has_a_connection_limit(reader_url) -> None:
    result = run_query(reader_url, "SELECT rolconnlimit FROM pg_roles WHERE rolname = 'sideout_readonly'")
    assert result.rows == [(5,)]


def test_run_query_releases_advisory_locks(reader_url) -> None:
    """
    a query that takes a lock can't keep it, or it could block the pipeline.
    """
    for _ in range(2):
        assert run_query(reader_url, "SELECT pg_try_advisory_lock(904)").rows == [(True,)]


def test_views_return_loaded_games(migrated_database) -> None:
    """
    each view has the rows its tables do, and team_matches shows one match
    from both sides.
    """
    owner_url, reader_url = migrated_database
    with connect(owner_url) as connection:
        ingest_run_id = connection.execute(
            "INSERT INTO ingest_run (job, started_at, status) VALUES ('test', now(), 'running') RETURNING ingest_run_id"
        ).fetchone()[0]
        match_id = load_game(connection, fixture_game("6500656"), ingest_run_id).match_id
        connection.execute(
            """
            INSERT INTO team_rank (team_id, poll, poll_date, season, ranking, total_points, first_place_votes)
            SELECT team_id, 'test', '2025-12-01', season, 1, 10, 1 FROM team_season LIMIT 1
            """
        )
        lines = connection.execute("SELECT count(*) FROM box_score_line").fetchone()[0]

    first, second = run_query(
        reader_url,
        f"""
        SELECT team_name, opponent_name, team_rank, opponent_rank, sets_won, sets_lost, is_winner, state, bracket_round
        FROM team_matches WHERE match_id = {match_id}
        """,  # noqa: S608
    ).rows
    team, opponent, team_rank, opponent_rank, sets_won, sets_lost, is_winner, state, bracket_round = first
    assert second == (
        opponent,
        team,
        opponent_rank,
        team_rank,
        sets_lost,
        sets_won,
        not is_winner,
        state,
        bracket_round,
    )
    assert team != opponent
    assert state == "final"
    assert bracket_round is not None
    assert is_winner == (sets_won > sets_lost)
    for view, expected in (("teams", 2), ("player_match_stats", lines), ("poll_rankings", 1)):
        assert run_query(reader_url, f"SELECT count(*) FROM {view}").rows == [(expected,)]  # noqa: S608

    assert bracket_round is not None and (team_rank, opponent_rank) == (None, None)
    # the formulas in the comments, against the same sums done in Python
    for column, numerator, denominator in (
        ("attack_attempts", "sum(kills) - sum(attack_errors)", "sum(attack_attempts)"),
        ("sets_played", "sum(kills)", "sum(sets_played)"),
    ):
        comment = run_query(
            reader_url,
            f"""
            SELECT col_description(attrelid, attnum) FROM pg_attribute
            WHERE attrelid = 'player_match_stats'::regclass AND attname = '{column}'
            """,  # noqa: S608
        ).rows[0][0]
        formula = re.search(r"sum\(.+, 0\)", comment).group()
        rate, top, bottom = run_query(
            reader_url,
            f"SELECT {formula}, {numerator}, {denominator} FROM player_match_stats",  # noqa: S608
        ).rows[0]
        assert float(rate) == pytest.approx(top / bottom)
