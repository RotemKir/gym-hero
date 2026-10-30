# 0003 - Database connection config: `POSTGRES_HOST` instead of `DATABASE_URL`

Status: accepted (2026-10-30). Amends the "single `DATABASE_URL`" note in [0001](0001-tech-stack.md).

## Context
Decision 0001 kept a single `DATABASE_URL` so that moving to a hosted Postgres (Neon) would be a config change. Task 2b showed the cost of that: the Postgres container cannot read a URL. The official image creates its role and database on first start from `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB`, so `.env` would hold the credentials twice (container variables and the URL). Neither Node's `--env-file` nor Compose can build one from the other, which needed a wrapper script just to assemble the URL for local runs.

## Decision
`.env` holds the credentials once, as `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB`, plus optional `POSTGRES_HOST` (default `localhost`) and `POSTGRES_PORT` (default `5432`). `server/src/config.ts` validates them with Zod and `buildDatabaseUrl()` builds the (URL-encoded) connection string for the server, `drizzle-kit` and the migration runner. There is no `DATABASE_URL` variable.

Docker Compose sets only `POSTGRES_HOST=db` for the `app` service (task 2c); everything else comes from the same `.env`.

## Consequences
- One source of truth for credentials; a changed password cannot drift between two variables.
- No wrapper script: the `dev`, `db:generate` and `db:migrate` scripts load `../.env` with `--env-file-if-exists`, like `npm start`.
- Fail-fast config errors name the specific variable (`POSTGRES_PASSWORD`, `POSTGRES_PORT`).
- A hosted Postgres that needs connection options such as `sslmode` would need a small config change (for example an optional `POSTGRES_SSLMODE`, or reintroducing an optional `DATABASE_URL` override). Accepted: the app is local-only and hosting is not planned.

## Alternatives considered
- **`DATABASE_URL` only:** simplest code and keeps the hosting path open, but duplicates the credentials with the container variables.
- **`DATABASE_URL` built from the parts by a script (the first 2b implementation):** one source of truth, but needs a wrapper script and a variable nothing sets by hand.
