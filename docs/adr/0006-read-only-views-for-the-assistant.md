# ADR-006: The Assistant Reads Views Through a Read-Only Role

**Status:** Proposed.

## Context

The AI assistant writes its own SQL (W9-05), and the statement of work limits
it to curated views. A prompt can't enforce that, and neither can checking the
SQL text: Postgres has too many ways to write the same thing.

## Decision

- **Views in an `api` schema.** They leave out pipeline tables and carry a
  comment on every column, which is what the assistant is told about them.
- **A `sideout_readonly` role** with `SELECT` on those views and nothing else.
  It has its own login. `SET ROLE` on the app's connection isn't enough,
  because a `SELECT` can undo it with `set_config`.
- **`run_query` sets the limits:** one `SELECT` through a cursor, in a read-only
  transaction, with a statement timeout and a row cap. They aren't role
  settings, because a session can change its own.
- **A new connection per query.** A `SELECT` can take the pipeline's advisory
  lock, and on a pooled connection it would keep it and block every run.

## Consequences

- The password is set by hand, once per server (`docs/runbook/deploy.md`).
- Each query pays for a connection. If that gets slow, a pool has to release
  locks and reset settings when a connection is returned.
- The row cap limits rows, not their size.
