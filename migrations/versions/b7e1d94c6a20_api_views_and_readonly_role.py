"""api views and read-only role

Revision ID: b7e1d94c6a20
Revises: 4f8a6c2e9b51
Create Date: 2026-12-24 21:00:00.000000

ADR-006: the views the AI assistant can read, and the role it reads them as
(W9-04, issue #47). The role has no login until a password is set by hand,
docs/runbook/deploy.md.
"""

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b7e1d94c6a20"
down_revision: str | Sequence[str] | None = "4f8a6c2e9b51"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# The comments are the assistant's documentation, so every view and column has one.
TEAMS = """
CREATE VIEW api.teams AS
SELECT
    ts.season,
    t.team_id,
    t.team_name,
    ts.division,
    c.name AS conference
FROM public.team_season AS ts
INNER JOIN public.team AS t ON t.team_id = ts.team_id
LEFT JOIN public.conference AS c ON c.conference_id = ts.conference_id;

COMMENT ON VIEW api.teams IS 'One row per team per season.';
COMMENT ON COLUMN api.teams.season IS 'Starting year of the season.';
COMMENT ON COLUMN api.teams.team_id IS 'Joins to team_id in the other views.';
COMMENT ON COLUMN api.teams.team_name IS 'School name as the NCAA shortens it, e.g. Penn St.';
COMMENT ON COLUMN api.teams.division IS 'd1, d2, d3, or other for non-NCAA teams. Filter to d1 for leaderboards.';
COMMENT ON COLUMN api.teams.conference IS 'Conference slug, e.g. big-ten or sec. NULL for non-NCAA teams.';
"""

PLAYER_MATCH_STATS = """
CREATE VIEW api.player_match_stats AS
SELECT
    m.season,
    m.match_id,
    (m.start_time AT TIME ZONE 'America/New_York')::date AS match_date,
    b.team_id,
    t.team_name,
    b.player_id,
    concat_ws(' ', p.first_name, p.last_name) AS player_name,
    b.position,
    b.started,
    b.sets_played,
    b.kills,
    b.attack_errors,
    b.attack_attempts,
    b.assists,
    b.aces,
    b.serve_errors,
    b.digs,
    b.reception_attempts,
    b.reception_errors,
    b.blocks_solo,
    b.blocks_assist
FROM public.box_score_line AS b
INNER JOIN public.match AS m ON m.match_id = b.match_id
INNER JOIN public.team AS t ON t.team_id = b.team_id
INNER JOIN public.player AS p ON p.player_id = b.player_id;

COMMENT ON VIEW api.player_match_stats IS
    'One row per player per match, from the box score. Counts are integers: sum them, then cast to numeric before dividing, or the result is cut to a whole number.';
COMMENT ON COLUMN api.player_match_stats.season IS 'Starting year of the season.';
COMMENT ON COLUMN api.player_match_stats.match_id IS 'Joins to match_id in the other views.';
COMMENT ON COLUMN api.player_match_stats.match_date IS 'Eastern calendar day the match started.';
COMMENT ON COLUMN api.player_match_stats.team_id IS 'The team the player played for.';
COMMENT ON COLUMN api.player_match_stats.team_name IS 'The team the player played for.';
COMMENT ON COLUMN api.player_match_stats.player_id IS
    'Group by this, not the name. A player who transfers gets a new id.';
COMMENT ON COLUMN api.player_match_stats.player_name IS 'First and last name. Not unique.';
COMMENT ON COLUMN api.player_match_stats.position IS 'Position in this match. NULL when not listed.';
COMMENT ON COLUMN api.player_match_stats.started IS 'Whether the player started.';
COMMENT ON COLUMN api.player_match_stats.sets_played IS 
    'Sets the player played in. Kills per set, and the same for other counts: sum(kills)::numeric / nullif(sum(sets_played), 0)';
COMMENT ON COLUMN api.player_match_stats.kills IS 'Kills.';
COMMENT ON COLUMN api.player_match_stats.attack_errors IS 'Attack errors.';
COMMENT ON COLUMN api.player_match_stats.attack_attempts IS
    'Attack attempts. Hitting percentage: sum(kills - attack_errors)::numeric / nullif(sum(attack_attempts), 0)';
COMMENT ON COLUMN api.player_match_stats.assists IS 'Assists.';
COMMENT ON COLUMN api.player_match_stats.aces IS 'Service aces.';
COMMENT ON COLUMN api.player_match_stats.serve_errors IS 'Service errors.';
COMMENT ON COLUMN api.player_match_stats.digs IS 'Digs.';
COMMENT ON COLUMN api.player_match_stats.reception_attempts IS 'Serve reception attempts.';
COMMENT ON COLUMN api.player_match_stats.reception_errors IS 'Serve reception errors.';
COMMENT ON COLUMN api.player_match_stats.blocks_solo IS 'Solo blocks.';
COMMENT ON COLUMN api.player_match_stats.blocks_assist IS
    'Block assists. A player''s total blocks are blocks_solo + blocks_assist.';
"""

POLL_RANKINGS = """
CREATE VIEW api.poll_rankings AS
SELECT
    r.season,
    r.poll,
    r.poll_date,
    r.ranking,
    r.team_id,
    t.team_name,
    r.total_points,
    r.first_place_votes
FROM public.team_rank AS r
INNER JOIN public.team AS t ON t.team_id = r.team_id;

COMMENT ON VIEW api.poll_rankings IS
    'One row per ranked team per weekly poll. Weeks that were never saved are missing.';
COMMENT ON COLUMN api.poll_rankings.season IS 'Starting year of the season.';
COMMENT ON COLUMN api.poll_rankings.poll IS 'Which poll the ranking is from.';
COMMENT ON COLUMN api.poll_rankings.poll_date IS 'Date of the poll. The current ranking is the latest date.';
COMMENT ON COLUMN api.poll_rankings.ranking IS '1 is the best. Teams can tie.';
COMMENT ON COLUMN api.poll_rankings.team_id IS 'Joins to team_id in the other views.';
COMMENT ON COLUMN api.poll_rankings.team_name IS 'School name as the NCAA shortens it.';
COMMENT ON COLUMN api.poll_rankings.total_points IS 'Voting points received.';
COMMENT ON COLUMN api.poll_rankings.first_place_votes IS 'First-place votes received.';
"""

# is_neutral_site is left out until something fills it in, it's always NULL.
TEAM_MATCHES = """
CREATE VIEW api.team_matches AS
SELECT
    m.season,
    m.match_id,
    m.start_time,
    (m.start_time AT TIME ZONE 'America/New_York')::date AS match_date,
    m.state,
    m.bracket_round,
    mt.team_id,
    t.team_name,
    mt.is_home,
    mt.rank_at_match AS team_rank,
    mt.seed AS team_seed,
    opponent_mt.team_id AS opponent_id,
    opponent.team_name AS opponent_name,
    opponent_mt.rank_at_match AS opponent_rank,
    opponent_mt.seed AS opponent_seed,
    mt.is_winner,
    mt.sets_won,
    opponent_mt.sets_won AS sets_lost,
    m.venue,
    m.venue_city,
    m.venue_state
FROM public.match_team AS mt
INNER JOIN public.match AS m ON m.match_id = mt.match_id
INNER JOIN public.team AS t ON t.team_id = mt.team_id
INNER JOIN public.match_team AS opponent_mt
    ON opponent_mt.match_id = mt.match_id
    AND opponent_mt.team_id <> mt.team_id
INNER JOIN public.team AS opponent ON opponent.team_id = opponent_mt.team_id;

COMMENT ON VIEW api.team_matches IS
    'One row per team per match, so every match is two rows, one from each side. Includes matches not played yet.';
COMMENT ON COLUMN api.team_matches.season IS 'Starting year of the season.';
COMMENT ON COLUMN api.team_matches.match_id IS
    'Joins to match_id in the other views. Count distinct values to count matches.';
COMMENT ON COLUMN api.team_matches.start_time IS 'Scheduled start.';
COMMENT ON COLUMN api.team_matches.match_date IS 'Eastern calendar day the match starts.';
COMMENT ON COLUMN api.team_matches.state IS
    'pre (not started), live or final. Filter to final for records and results.';
COMMENT ON COLUMN api.team_matches.bracket_round IS
    'NCAA tournament round as text, from 1 (first round) to 6 (the final). NULL if not a tournament match.';
COMMENT ON COLUMN api.team_matches.team_id IS 'The team this row is about. Joins to team_id in the other views.';
COMMENT ON COLUMN api.team_matches.team_name IS 'The team this row is about.';
COMMENT ON COLUMN api.team_matches.is_home IS
    'Whether the team is the designated home team. One team is even at a neutral site, and the data does not say which sites are neutral.';
COMMENT ON COLUMN api.team_matches.team_rank IS
    'The team''s national rank at the time of the match. NULL if unranked, and always NULL in NCAA tournament matches (bracket_round is not NULL), where it does not mean unranked: use team_seed, or poll_rankings for the last poll.';
COMMENT ON COLUMN api.team_matches.team_seed IS 'The team''s tournament seed. NULL if it has none.';
COMMENT ON COLUMN api.team_matches.opponent_id IS 'The other team''s team_id.';
COMMENT ON COLUMN api.team_matches.opponent_name IS 'The other team.';
COMMENT ON COLUMN api.team_matches.opponent_rank IS
    'The opponent''s national rank at the time of the match. NULL if unranked, and always NULL in NCAA tournament matches (bracket_round is not NULL), where it does not mean unranked: use opponent_seed, or poll_rankings for the last poll.';
COMMENT ON COLUMN api.team_matches.opponent_seed IS 'The opponent''s tournament seed. NULL if it has none.';
COMMENT ON COLUMN api.team_matches.is_winner IS 'Whether the team won. NULL until the match is final.';
COMMENT ON COLUMN api.team_matches.sets_won IS 'Sets the team won. NULL if the match has not started.';
COMMENT ON COLUMN api.team_matches.sets_lost IS 'Sets the opponent won. NULL if the match has not started.';
COMMENT ON COLUMN api.team_matches.venue IS 'Venue name. NULL when not listed.';
COMMENT ON COLUMN api.team_matches.venue_city IS 'Venue city. NULL when not listed.';
COMMENT ON COLUMN api.team_matches.venue_state IS 'Venue state, two letters. NULL when not listed.';
"""

VIEWS = (TEAMS, TEAM_MATCHES, PLAYER_MATCH_STATS, POLL_RANKINGS)

# Roles belong to the whole server, not one database, so it may already exist.
CREATE_ROLE = """
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'sideout_readonly') THEN
        CREATE ROLE sideout_readonly NOLOGIN;
    END IF;
END
$$
"""


def upgrade() -> None:
    """Upgrade schema."""
    op.execute("CREATE SCHEMA api")
    for view in VIEWS:
        op.execute(view)
    op.execute(CREATE_ROLE)
    # so a burst of questions can't use up the connections the pipeline needs
    op.execute("ALTER ROLE sideout_readonly CONNECTION LIMIT 5")
    op.execute("GRANT USAGE ON SCHEMA api TO sideout_readonly")
    op.execute("GRANT SELECT ON ALL TABLES IN SCHEMA api TO sideout_readonly")


def downgrade() -> None:
    """Downgrade schema."""
    # The role stays: another database on the server may still grant to it.
    op.execute("DROP SCHEMA api CASCADE")
