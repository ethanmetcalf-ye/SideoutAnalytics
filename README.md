# Sideout Analytics

Scores, ratings and match predictions for NCAA Division I women's volleyball, at [sideoutanalytics.dev](https://sideoutanalytics.dev).

The site isn't public yet. The data pipeline and the server it runs on are live; the web app is being built one feature at a time.

## Current state

Working and deployed:

- A pipeline that pulls games, box scores and play-by-play from the NCAA API into Postgres. It polls hourly, saves the AVCA poll daily, and can backfill a full past season.
- A FastAPI service, so far only health checks. `/health/freshness` reports when the last successful poll is more than two hours old.
- One EC2 instance running Docker Compose: Caddy, Postgres, the API and a cron scheduler. Images are built in CI, pushed to GHCR and deployed on merge to `main` through GitHub OIDC and SSM. No SSH keys or AWS secrets live in the repo.
- Nightly Postgres backups, errors reported to Sentry, and Healthchecks.io pings when a scheduled job fails or doesn't run.

In progress:

- The web app in `web/` (Vite, React, TypeScript, TanStack Router and Query, Tailwind). The scores page comes first.

Planned, roughly in this order:

1. Scores: a games endpoint and the scores page
2. Ratings and predictions, published before each match and graded afterwards against a win-percentage baseline
3. Ask: plain-English questions answered from curated SQL views, showing the query that was run
4. AI features: an MCP server over the data, match previews grounded in the stats, explanations for each prediction, and tracing with LLM-judged evals

Work is tracked in [issues](https://github.com/ethanmetcalf-ye/SideoutAnalytics/issues).

## Design decisions

- The box score is the source of truth. Play-by-play stats only count when they add up to it.
- Raw counts are stored and rates are computed at query time, so a percentage can't drift from the numbers behind it.
- Raw API responses are kept on disk (about 888 MB a season), so fixing a parser means re-parsing, not re-fetching.
- Each feature is built as a vertical slice, page first. The page defines the shape of the data it needs, and the endpoint is written to match.

The reasoning behind these is in [docs/adr](docs/adr). The schema is described in [docs/schema.md](docs/schema.md), and deploys and restores are in [docs/runbook](docs/runbook).

## Stack

- Backend: Python 3.13 (uv), FastAPI, Postgres 17, SQLAlchemy and Alembic, httpx, Pydantic, Typer
- Frontend: Vite, React, TypeScript, TanStack Router and Query, Tailwind, Radix
- Infrastructure: AWS EC2, Docker Compose, Caddy, GitHub Actions, GHCR, Sentry, Healthchecks.io

## Running it locally

Backend:

```bash
uv sync
cp .env.example .env          # fill in DATA_DIRECTORY and the DB_* values
docker compose up -d --wait   # local Postgres
uv run alembic upgrade head
uv run pytest
uv run pipeline backfill --season 2025
uv run fastapi dev src/sideout_analytics/api/main.py
```

Frontend:

```bash
cd web
npm install
npm run dev                   # http://localhost:5173
```

## Data

From the unofficial NCAA API. Not affiliated with the NCAA.
