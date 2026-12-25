import datetime as dt
from typing import Any, Literal

import psycopg
from psycopg.rows import dict_row

from .schema import GameSummary, GameTeam

QUERY = """
    -- each team's wins and losses in the season before each of its matches
    WITH record AS (
        SELECT
            mt.match_id,
            mt.team_id,
            count(*) FILTER (WHERE mt.is_winner) OVER earlier AS wins,
            count(*) FILTER (WHERE NOT mt.is_winner) OVER earlier AS losses
        FROM match_team AS mt
        INNER JOIN match AS m
            ON m.match_id = mt.match_id
        WINDOW earlier AS (
            PARTITION BY mt.team_id, m.season
            ORDER BY m.start_time, m.match_id
            ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
        )
    )
    SELECT
        m.match_id,
        m.state,
        m.start_time,
        m.venue_city,
        m.venue_state,
        m.is_neutral_site,
        m.bracket_round,

        home_t.team_id AS home_id,
        home_t.team_name AS home_name,
        -- A few small non-D1 schools have no name6Char. The page's chips fit 3-6
        -- characters, so fall back to the first four letters (UT Tyler -> UTTY)
        -- rather than the full name.
        coalesce(home_t.short_name, upper(left(regexp_replace(home_t.team_name, '[^A-Za-z]', '', 'g'), 4)))
            AS home_short_name,
        home_t.color AS home_color,
        home_conf.name AS home_conference,
        home_mt.rank_at_match AS home_rank,
        home_mt.seed AS home_seed,
        home_mt.sets_won AS home_sets_won,
        home_mt.is_winner AS home_is_winner,
        home_record.wins AS home_wins,
        home_record.losses AS home_losses,

        away_t.team_id AS away_id,
        away_t.team_name AS away_name,
        coalesce(away_t.short_name, upper(left(regexp_replace(away_t.team_name, '[^A-Za-z]', '', 'g'), 4)))
            AS away_short_name,
        away_t.color AS away_color,
        away_conf.name AS away_conference,
        away_mt.rank_at_match AS away_rank,
        away_mt.seed AS away_seed,
        away_mt.sets_won AS away_sets_won,
        away_mt.is_winner AS away_is_winner,
        away_record.wins AS away_wins,
        away_record.losses AS away_losses,

        (
            SELECT coalesce(
                json_agg(
                    json_build_object('home', hset.points, 'away', aset.points)
                    ORDER BY hset.set_number
                ),
                '[]'::json
            )
            FROM team_set_stats AS hset
            INNER JOIN team_set_stats AS aset
                ON aset.match_id = hset.match_id
                AND aset.set_number = hset.set_number
            WHERE hset.match_id = m.match_id
                AND hset.team_id = home_t.team_id
                AND aset.team_id = away_t.team_id
        ) AS sets
    FROM match AS m
    INNER JOIN match_team AS home_mt
        ON home_mt.match_id = m.match_id
        AND home_mt.is_home
    INNER JOIN team AS home_t
        ON home_t.team_id = home_mt.team_id
    LEFT JOIN team_season AS home_ts
        ON home_ts.team_id = home_mt.team_id
        AND home_ts.season = m.season
    LEFT JOIN conference AS home_conf
        ON home_conf.conference_id = home_ts.conference_id
    INNER JOIN match_team AS away_mt
        ON away_mt.match_id = m.match_id
        AND NOT away_mt.is_home
    INNER JOIN team AS away_t
        ON away_t.team_id = away_mt.team_id
    LEFT JOIN team_season AS away_ts
        ON away_ts.team_id = away_mt.team_id
        AND away_ts.season = m.season
    LEFT JOIN conference AS away_conf
        ON away_conf.conference_id = away_ts.conference_id
    INNER JOIN record AS home_record
        ON home_record.match_id = m.match_id
        AND home_record.team_id = home_mt.team_id
    INNER JOIN record AS away_record
        ON away_record.match_id = m.match_id
        AND away_record.team_id = away_mt.team_id
    WHERE (m.start_time AT TIME ZONE 'America/New_York')::date >= %(from_day)s
        AND (m.start_time AT TIME ZONE 'America/New_York')::date < %(to_day)s
        AND (%(conference)s::text IS NULL OR %(conference)s IN (home_conf.name, away_conf.name))
        AND (%(team)s::bigint IS NULL OR %(team)s IN (home_mt.team_id, away_mt.team_id))
    ORDER BY m.start_time, m.match_id
"""


def _team(row: dict[str, Any], side: Literal["home", "away"]) -> GameTeam:
    """
    one side of a game from the query's home_ or away_ columns.
    """
    return GameTeam(
        id=row[f"{side}_id"],
        name=row[f"{side}_name"],
        short_name=row[f"{side}_short_name"],
        color=row[f"{side}_color"],
        conference=row[f"{side}_conference"],
        rank=row[f"{side}_rank"],
        seed=row[f"{side}_seed"],
        wins=row[f"{side}_wins"],
        losses=row[f"{side}_losses"],
        sets_won=row[f"{side}_sets_won"],
        is_winner=row[f"{side}_is_winner"],
    )


async def fetch_games(
    connection: psycopg.AsyncConnection,
    from_day: dt.date,
    to_day: dt.date,
    conference: str | None = None,
    team: int | None = None,
) -> list[GameSummary]:
    """
    games whose start falls on an Eastern calendar day from from_day up to,
    not including, to_day, in start order. conference and team match either side.
    """
    async with connection.cursor(row_factory=dict_row) as cursor:
        await cursor.execute(QUERY, {"from_day": from_day, "to_day": to_day, "conference": conference, "team": team})
        rows = await cursor.fetchall()

    return [
        GameSummary(
            id=row["match_id"],
            state=row["state"],
            start_time=row["start_time"],
            home=_team(row, "home"),
            away=_team(row, "away"),
            sets=row["sets"],
            venue_city=row["venue_city"],
            venue_state=row["venue_state"],
            is_neutral_site=row["is_neutral_site"],
            bracket_round=row["bracket_round"],
        )
        for row in rows
    ]


async def fetch_latest_day(connection: psycopg.AsyncConnection, before: dt.date) -> dt.date | None:
    """
    the last Eastern calendar day before `before` that has a match, played or not.
    """
    cursor = await connection.execute(
        """
        SELECT (max(start_time) AT TIME ZONE 'America/New_York')::date
        FROM match
        WHERE start_time < %(before)s::date::timestamp AT TIME ZONE 'America/New_York'
        """,
        {"before": before},
    )
    row = await cursor.fetchone()
    return row[0] if row else None
