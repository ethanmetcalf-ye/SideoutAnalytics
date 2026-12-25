import datetime as dt
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

import psycopg
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse
from psycopg_pool import AsyncConnectionPool

from ..db.loader import connect, make_url
from ..db.tables import IngestStatus
from ..observability import configure_observability
from ..settings import get_settings
from ..structlogconfig import configure_logging
from .games import fetch_games, fetch_latest_day
from .schema import GameSummary, LatestDay

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # Fail fast: load settings now so missing config crashes the container at
    # startup (visible in `docker compose logs api`, retried by the restart
    # policy) instead of surfacing as an error on the first request.
    get_settings()
    # Not at import: importing this module (tests, tooling) shouldn't need
    # settings. Both read them, so they come after the check above.
    configure_logging()
    configure_observability("api")
    # Opening doesn't wait for a connection, so the api still starts while the
    # database is down; readiness reports it and requests wait up to the pool timeout.
    async with open_pool(get_settings().database_url) as pool:
        app.state.pool = pool
        yield


POOL_MAX_SIZE = 10
# How long a request waits for a free connection, and how long one query may run.
POOL_TIMEOUT_SECONDS = 5
STATEMENT_TIMEOUT_SECONDS = 5


def open_pool(database_url: str) -> AsyncConnectionPool:
    """
    the api's connection pool for DATABASE_URL, used as `async with`. Like
    loader.connect: plain postgresql:// URL and autocommit, so a read never
    leaves a transaction open.
    """
    url = make_url(database_url).set(drivername="postgresql")
    options = f"-c statement_timeout={STATEMENT_TIMEOUT_SECONDS * 1000} -c TimeZone=UTC"
    return AsyncConnectionPool(
        url.render_as_string(hide_password=False),
        min_size=1,
        max_size=POOL_MAX_SIZE,
        timeout=POOL_TIMEOUT_SECONDS,
        kwargs={"autocommit": True, "options": options},
        open=False,
    )


async def get_connection(request: Request) -> AsyncIterator[psycopg.AsyncConnection]:
    """
    a pooled connection for one request, returned to the pool when the
    request finishes.
    """
    async with request.app.state.pool.connection() as connection:
        yield connection


# Endpoints take `connection: DatabaseConnection` to get one.
DatabaseConnection = Annotated[psycopg.AsyncConnection, Depends(get_connection)]


app = FastAPI(lifespan=lifespan)

READINESS_TIMEOUT_SECONDS = 2
# The jobs that load game data. A snapshot succeeding says nothing about whether
# the scores are current, so it doesn't count.
FRESHNESS_JOBS = ("poll", "backfill")


def _check_database() -> None:
    with connect(get_settings().database_url, timeout_seconds=READINESS_TIMEOUT_SECONDS) as connection:
        connection.execute("SELECT 1")


@app.get("/health/liveness")
def liveness_probe() -> JSONResponse:
    return JSONResponse({"status": "ok"}, status_code=200)


@app.get("/health/readiness")
def readiness_probe() -> JSONResponse:
    # One attempt: whoever calls the probe (Docker, a monitor, a load
    # balancer) has its own retries and timeout, and the probe should report
    # what it sees right now.
    try:
        _check_database()
    except psycopg.Error:
        # The error can name the host, user and database, so it goes to the
        # log and the response says only that the database is unavailable.
        logger.exception("readiness check failed: database unavailable")
        return JSONResponse({"status": "service unavailable"}, status_code=503)

    return JSONResponse({"status": "ok"}, status_code=200)


def _last_successful_ingest() -> tuple[dt.datetime | None, dt.datetime]:
    """
    finished_at of the last succeeded game-data run (None if there never was
    one) and the database's own clock, so the API server's clock doesn't matter.
    """
    with connect(get_settings().database_url, timeout_seconds=READINESS_TIMEOUT_SECONDS) as connection:
        return connection.execute(
            "SELECT max(finished_at), now() FROM ingest_run WHERE status = %s AND job = ANY(%s)",
            (IngestStatus.SUCCEEDED.value, list(FRESHNESS_JOBS)),
        ).fetchone()


@app.get("/health/freshness")
def freshness_probe() -> JSONResponse:
    # Kept apart from readiness on purpose. If readiness failed whenever the data
    # was stale, a broken NCAA API would make this healthy api look down. Stale
    # is a 200 with stale: true; the status is 503 only when the database
    # can't be read. Nothing that restarts or routes to the api should use this.
    try:
        finished_at, now = _last_successful_ingest()
    except psycopg.Error:
        logger.exception("freshness check failed: database unavailable")
        return JSONResponse({"status": "service unavailable"}, status_code=503)

    stale_after_minutes = get_settings().freshness_stale_after_minutes
    stale = finished_at is None or now - finished_at > dt.timedelta(minutes=stale_after_minutes)
    return JSONResponse(
        {
            "last_successful_ingest": finished_at.isoformat() if finished_at else None,
            "stale": stale,
            "stale_after_minutes": stale_after_minutes,
        },
        status_code=200,
    )


# A page shows a week. The cap stops one request from reading a whole season.
MAX_GAMES_DAYS = 31
# The largest bigint. Postgres raises an error for a bigger id, which would be a 500.
MAX_ID = 2**63 - 1


@app.get("/games")
async def list_games(
    connection: DatabaseConnection,
    from_day: Annotated[dt.date, Query(alias="from")],
    to_day: Annotated[dt.date, Query(alias="to")],
    conference: Annotated[str | None, Query(pattern="^[a-z0-9-]+$")] = None,
    team: Annotated[int | None, Query(ge=1, le=MAX_ID)] = None,
) -> list[GameSummary]:
    """
    the games from one Eastern calendar day up to, not including, another,
    in start order. The date range is the pagination. conference is a slug
    (big-ten), and it and team match either side.
    """
    if not 0 < (to_day - from_day).days <= MAX_GAMES_DAYS:
        raise HTTPException(422, f"to must be 1 to {MAX_GAMES_DAYS} days after from")
    return await fetch_games(connection, from_day, to_day, conference, team)


@app.get("/games/latest-day")
async def latest_day(connection: DatabaseConnection, before: dt.date) -> LatestDay:
    """
    the last Eastern calendar day before another that has a match. The Schedule
    page opens on it when no matches are left in the current week.
    """
    return LatestDay(day=await fetch_latest_day(connection, before))
