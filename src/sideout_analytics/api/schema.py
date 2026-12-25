import datetime as dt

from pydantic import BaseModel

from ..db.tables import MatchState


class GameTeam(BaseModel):
    id: int
    name: str
    short_name: str
    color: str | None
    conference: str | None
    rank: int | None
    seed: int | None
    wins: int
    losses: int
    sets_won: int | None
    is_winner: bool | None


class SetScore(BaseModel):
    home: int
    away: int


class GameSummary(BaseModel):
    id: int
    state: MatchState
    start_time: dt.datetime
    home: GameTeam
    away: GameTeam
    sets: list[SetScore]
    venue_city: str | None
    venue_state: str | None
    is_neutral_site: bool | None
    bracket_round: str | None


class LatestDay(BaseModel):
    """
    the last Eastern day with a match, or None if there isn't one.
    """

    day: dt.date | None
