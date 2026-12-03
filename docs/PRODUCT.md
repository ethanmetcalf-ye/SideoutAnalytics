# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + React + TypeScript (strict), TanStack Router and TanStack Query, Tailwind CSS and shadcn/ui, in `web/`. The API client is generated from FastAPI's OpenAPI schema. The build is served by Caddy on the same domain as the API (`sideoutanalytics.dev`). Backend: FastAPI, Postgres 17, Python 3.13.

## Users

Primary: NCAA Division I women's volleyball **fans and writers** following the season. They check scores, ratings and win probabilities during the season and tournament, often on a phone, and ask quick questions in plain English ("who has the best hitting percentage in the SEC?"). Writers want numbers they can trust and cite.

Secondary (from the statement of work): analysts at Sideout Analytics, a fictional sports-media client. The project is also a public portfolio piece, so the site is judged by how real and trustworthy it feels to the primary users.

## Product Purpose

One public place for live D1 women's volleyball stats, honest predictions and quick answers. No login. Data refreshes on its own (polled at least hourly), predictions are posted before every match and scored in public, the tournament bracket is simulated, and an AI analyst answers questions from curated data views and shows its work. Success is defined by the measurable acceptance checks in `docs/engagement.md`.

## Positioning

The predictions and the AI are accountable in public. Every prediction is stored before the match and never edited, and a public scorecard shows calibration and Brier score against a simple baseline. The AI analyst shows the SQL it ran, abstains when the data can't answer, and is measured by a frozen eval set. Generated text (prediction explanations, previews, recaps) is grounded in the data and claim-checked before it's published.

## Operating Context

- In-season checking: today's scores, upcoming matches with win probabilities, team pages, match pages with box scores and momentum.
- Tournament (from Selection Sunday through the final): bracket odds that update after each round.
- Asking: a chat analyst that streams answers, with each tool call and its SQL visible.
- The same tools are also available over MCP for use from Claude Desktop or Claude Code.
- Data freshness is part of the product: last-update time and stale status are shown.

## Capabilities and Constraints

- Data comes from an unofficial NCAA API (3 requests/second). Non-commercial use, credit the source, **no team logos**.
- Budget is about $40/month for hosting and model calls; chat has a hard daily spend cap and per-IP rate limits, so it can switch off cleanly.
- Terminology: "match" (a volleyball match), "set", "box score", "play-by-play", "rating" (Elo), "win probability", "bracket".
- Feature slices planned: scores, ratings and predictions, scorecard, bracket, Ask (chat), team page, match page, AI previews and recaps.
- Open: page-level designs; no frontend exists yet.

## Brand Commitments

- Name: **Sideout Analytics**.
- Always credit the NCAA API as the data source and say the site is not affiliated with the NCAA.
- Anything model-written (prediction explanations, previews, recaps, chat answers) is visibly labelled as AI-written and shows its sources or the query it ran.

## Evidence on Hand

- Two seasons of real data in Postgres (2025 and 2026: about 9,900 matches and 1.6 million plays), plus weekly poll snapshots.
- `docs/engagement.md` (statement of work and acceptance checks), `docs/schema.md`, `docs/validation.md`, `docs/adr/`.
- No testimonials, users, press or partners exist. The client is fictional and must be described as such; don't invent any.

## Product Principles

1. **Show the evidence.** Numbers link back to where they came from: the query, the data's freshness, the model version.
2. **Honest about uncertainty.** Probabilities, not picks; the scorecard shows when the model is wrong.
3. **AI is labelled and checkable.** Model output is never passed off as fact without its sources.
4. **Fast answers for fans.** The common question (who's playing, who's favored, what happened) is answered on first load.

## Accessibility & Inclusion

WCAG 2.2 AA is required: contrast, full keyboard use and screen-reader labels, including for charts and streamed chat output. Light and dark themes are both supported from the start.
