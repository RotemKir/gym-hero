# Gym Hero

Local fitness tracker: syncs Garmin Venu 4 activities (Garmin Connect Developer Program, Personal track) and lets you log strength workouts by hand (sets, reps or time, weight in kg, rest, supersets), with progression charts and session comparisons.

Single-user, runs locally, no auth.

## Prerequisites
- Node.js 24 (`nvm use` reads `.nvmrc`)
- Docker (runs Postgres)

## Setup
```
npm ci
```
Copy `.env.example` to a git-ignored `.env` in the repo root and fill it in, at least:
```
PORT=3000
POSTGRES_USER=gym_hero
POSTGRES_PASSWORD=<choose one>
POSTGRES_DB=gym_hero
```
Then start the database and apply migrations:
```
npm run db:up
npm run db:migrate
```
| Variable | Required | Meaning |
|---|---|---|
| `PORT` | yes | Port the Fastify server listens on; the web dev proxy uses it too |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | yes | Credentials and name for the Postgres container; the server and migration tools connect with the same values |
| `POSTGRES_HOST` | no | Where the server finds Postgres (default `localhost`; Docker Compose sets it to `db`) |
| `POSTGRES_PORT` | no | Postgres port (default `5432`) |
| `NODE_ENV` | no | `development` (default), `production` or `test` |

Invalid or missing config makes the server exit with a Zod error.

## Running
```
npm run dev
```
Starts the server (Node with `--watch`, running the TypeScript sources directly) and the web app (Vite with hot reload, proxying `/api` to the server). Open http://localhost:5173; the placeholder page shows the `/api/health` response (which includes a database check: `503` if Postgres is unreachable).

For a production-style run:
```
npm run build
npm start
```
This serves only the API at `http://localhost:<PORT>/api/health`; serving the built web app from Fastify comes with the Docker task.

## Connecting to the database
With the container running (`npm run db:up`), any Postgres client can connect with:

| Parameter | Value |
|---|---|
| Host | `127.0.0.1` (not `localhost`: the port is published on IPv4 only, and some clients try IPv6 first and time out) |
| Port | `5432` |
| Database | `POSTGRES_DB` from `.env` (`gym_hero_test` for the test database) |
| User | `POSTGRES_USER` from `.env` |
| Password | `POSTGRES_PASSWORD` from `.env` |
| SSL | off |

The port is bound to `127.0.0.1`, so the database is reachable only from this machine.

## npm scripts
Run from the repo root.

| Script | What it does |
|---|---|
| `npm run dev` | Server and web together with hot reload |
| `npm run build` | Builds `shared`, then `server` (to `server/dist`), then `web` (to `web/dist`) |
| `npm run typecheck` | `tsc --noEmit` in all three workspaces |
| `npm run db:up` | Starts the Postgres container and waits until it is healthy |
| `npm run db:generate` | Generates a Drizzle migration from `server/src/db/schema.ts` changes |
| `npm run db:migrate` | Applies pending migrations (re-running is a no-op) |
| `npm run db:create-test` | Creates the `gym_hero_test` database in an existing Postgres volume (new volumes get it automatically) |
| `npm start` | Runs the built server (`server/dist/main.js`) |

Per workspace, e.g. `npm run dev -w web` or `npm run build -w server`.

## Layout
- `shared/` - Zod schemas and pure logic, imports nothing from the other packages
- `server/` - Fastify API
- `web/` - React app (never imports `server`)

## Docs
- `docs/plan.md` - requirements and task checklist. **Source of truth for progress**: tick items off as they are done.
- `docs/design-brief.md` - visual theme (palette, fonts, components).
- `docs/ui-draft.html` - UI draft, open in a browser.
