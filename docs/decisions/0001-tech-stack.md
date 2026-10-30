# 0001 - Tech stack

Status: accepted (2026-10-28)

## Context
Gym Hero is a single-user, local, no-auth web app. It pulls Garmin Venu 4 data (Garmin Connect Developer Program, Personal track: plain REST, pull-only) and lets the user log strength workouts by hand (sets, reps or time, kg, rest, supersets), with progression charts and session comparisons. It is used on the PC after training. The user wants a simple setup (Docker) but not at all costs, and has no language preference.

## Decision
| Layer | Choice |
|---|---|
| Language | TypeScript end-to-end |
| Backend | Fastify (Node), Zod validation |
| Database | PostgreSQL 17 in Docker Compose, Drizzle ORM + migrations |
| Frontend | React + Vite SPA, plain CSS with design tokens (see `docs/design-brief.md`) |
| Charts | Recharts, restyled to the theme (swap for custom SVG if the pixel look needs it) |
| Tests | Vitest |
| Packaging | One `app` container (Fastify serves the API and the built React files) plus a `db` container; `docker compose up` |
| Repo layout | npm workspaces: `server/`, `web/`, `shared/` |
| Secrets | git-ignored `.env` (Garmin API key; later the Anthropic key) |

## Why
- One language: shared types between API and UI; the Python advantages (FIT parsing, data tooling) are small here, and Garmin's FIT SDK exists for JavaScript too.
- Analytics (volume, e1RM, previous-session lookups) are cross-session queries: joins and `GROUP BY` fit better than a document store.
- Postgres over SQLite: stricter types, JSONB for raw Garmin payloads and future activity types, richer SQL, tooling, and room to host later. Docker is already in use, so the extra container is cheap.
- Raw Garmin payloads are stored in a JSONB column; the strength data is relational.

## Alternatives considered
- **Python (FastAPI) + React**: two languages, duplicated types, no decisive benefit.
- **HTMX / server-rendered**: simplest, but fast set entry and charts are clumsier.
- **Document database (MongoDB)**: workouts look like documents, but the main features query across sessions, and a second service is needed anyway. JSONB covers the flexible parts.
- **SQLite**: simplest to run and back up, but weaker types and tooling; rejected once Docker was accepted.
- **Managed/hosted Postgres** (Neon, Supabase, Aiven free tiers; DigitalOcean about $15/month, RDS about $12/month): not needed for a PC-only app, adds latency, an internet dependency and another credential. Keep plain Postgres features and a single `DATABASE_URL` so moving to Neon later is a config change. (Amended by [0003](0003-database-connection-config.md): the server now builds the URL from `POSTGRES_*` variables.)

## Environment check (2026-10-28)
Installed: Node 24.22.1 (LTS) with npm 11.19.1, Git 2.56.0.3, GitHub CLI 2.103.3, Docker 29.1.3 with Compose v5.0.1 (Docker Desktop 4.57.0, update to 4.97.0 pending). Docker Desktop must be running before `docker compose up`.

## Consequences
- Tests need a real Postgres (throwaway container).
- No backup script for now (task 17 is optional).
- The plan-image import (vision model, needs an Anthropic API key) is deferred to a spike after the full app runs; sets are entered manually until then (plan task 18).
