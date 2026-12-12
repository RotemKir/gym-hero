# Gym Hero

Local fitness tracker: syncs Garmin Venu 4 activities (Garmin Connect Developer Program, Personal track) and lets you log strength workouts by hand (sets, reps or time, weight in kg, rest, supersets), with progression charts and session comparisons.

Single-user, runs locally, no auth.

Current version: `0.20.10` <!-- version -->

## Prerequisites
- Node.js 26 (`nvm use` reads `.nvmrc`)
- Docker (runs Postgres)

## Setup
```
npm ci
```
Copy `.env.example` to a git-ignored `.env` in the repo root and fill it in, at least:
```
PORT=5817
POSTGRES_USER=gym_hero
POSTGRES_PASSWORD=<choose one>
POSTGRES_DB=gym_hero
APP_DB_USER=gym_hero_app
APP_DB_PASSWORD=<choose another one>
```
Then start the database and apply migrations:
```
npm run db:up
npm run db:migrate
```
| Variable | Required | Meaning |
|---|---|---|
| `PORT` | yes | Port the Fastify server listens on; the web dev proxy uses it too |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | yes | Superuser and database name for the Postgres container. Only the container and its init script use the superuser |
| `APP_DB_USER`, `APP_DB_PASSWORD` | yes | The role the server, the migrations and the tests connect with. The container creates it as a non-superuser that owns the databases ([decision 0007](docs/decisions/0007-app-database-role.md)) |
| `POSTGRES_HOST` | no | Where the server finds Postgres (default `localhost`; Docker Compose sets it to `db`) |
| `POSTGRES_PORT` | no | Postgres port (default `5432`) |
| `GARMIN_API_BASE_URL` | no | Garmin API host (default `https://personal.connectapi.garmin.com`) |
| `GARMIN_REQUEST_TIMEOUT_MS` | no | Milliseconds to wait for Garmin before a sync fails (default `30000`) |

Invalid or missing config makes the server exit with a Zod error.

The Garmin key is not in `.env`. Each user has their own key, which you add on the Users page. A key expires after 30 to 365 days, and Garmin emails a reminder.

## Running
Two ways to run the app. They use different ports and databases, so they can run at the same time.

### Local development
```
npm run db:up
npm run dev
```
- **API:** Fastify under Node with `--watch`, running the TypeScript sources directly.
- **Web:** Vite with hot reload, proxying `/api` to the API.
- Loads `.env.development` after `.env`, which sets the dev ports and database.
- The UI shows a DEV banner and a `DEV -` tab title; production builds have neither.
- On an existing Postgres volume, add `APP_DB_USER` and `APP_DB_PASSWORD` to `.env`, run `npm run db:up` and then `npm run db:create-databases` once. It creates the app role and `gym_hero_dev`, and moves the existing tables to the app role.

| | Local development |
|---|---|
| Start command | `npm run dev` |
| API URL | http://localhost:5818 (`PORT` in `.env.development`) |
| Web URL | http://localhost:5819 (`WEB_PORT`; fails instead of moving if the port is taken) |
| Database name | `gym_hero_dev` (`POSTGRES_DB` in `.env.development`) |
| Postgres host | `localhost:5432` (Postgres runs in Docker, started by `npm run db:up`) |
| Migrations | applied when the server starts |
| Hot reload | yes (server and web) |
| Data | kept in the `db-data` Docker volume, separate database from the Docker app |

### Docker
```
npm run compose -- up --build
```
- `npm run compose` passes the version and commit to the build, then runs `docker compose` with your arguments. Plain `docker compose up --build` works too, but the footer then shows `dev (unknown)`.
- Fastify serves the built web app and the API from the `app` container.
- Reads `.env` only; `.env.development` is not used.
- Postgres data lives in the `db-data` volume and survives `docker compose down`; only `down -v` removes it.

| | Docker |
|---|---|
| Start command | `npm run compose -- up --build` |
| API URL | http://localhost:5817 (`PORT` in `.env`) |
| Web URL | http://localhost:5817 (served by the API) |
| Database name | `gym_hero` (`POSTGRES_DB` in `.env`) |
| Postgres host | `db:5432` inside the compose network (`POSTGRES_HOST=db`) |
| Migrations | applied when the app container starts |
| Hot reload | no (rebuild with `--build`) |
| Data | kept in the `db-data` Docker volume |

## Connecting to the database
With the container running (`npm run db:up`), any Postgres client can connect with:

| Parameter | Value |
|---|---|
| Host | `127.0.0.1` (not `localhost`: the port is published on IPv4 only, and some clients try IPv6 first and time out) |
| Port | `5432` |
| Database | `POSTGRES_DB` from `.env` (`gym_hero_dev` for `npm run dev`, `gym_hero_test_1` to `gym_hero_test_4` for the test databases) |
| User | `APP_DB_USER` from `.env` |
| Password | `APP_DB_PASSWORD` from `.env` |
| SSL | off |

The port is bound to `127.0.0.1`, so the database is reachable only from this machine.

## npm scripts
Run from the repo root.

| Script | What it does |
|---|---|
| `npm run dev` | Server and web together with hot reload |
| `npm run build` | Builds `shared`, then `server` (to `server/dist`), then `web` (to `web/dist`) |
| `npm run typecheck` | `tsc --noEmit` in all three workspaces |
| `npm run lint`, `npm run format`, `npm run format:check` | Runs oxlint and Stylelint (CSS), then oxfmt in write mode or check-only mode |
| `npm run test:unit` | Runs the unit tests of all workspaces in parallel. Needs no database |
| `npm run test:integration` | Runs the server integration tests against the test databases from `npm run db:up` |
| `npm run test`, `npm run test:coverage` | Runs Vitest in all workspaces, unit and integration tests. The second also enforces the coverage thresholds. Both need the DB from `npm run db:up` |
| `npm run check` | Format check, lint, typecheck and unit tests: the gate of the pre-push hook |
| `npm run check:ci` | `check` with all tests and the coverage thresholds. Needs the DB. CI runs these steps one by one |
| `npm run version:bump -- --title "<PR title>"` | Sets the version in `package.json`, `package-lock.json` and this README to the version on `origin/main` plus the bump the title implies. Without `--title` it uses the branch's commits. Rerun after a title change or a rebase |
| `npm run version:check -- --title "<PR title>"` | Fails when the version is not the expected one. CI runs it on every PR |
| `npm run compose -- <args>` | `docker compose` with `APP_VERSION` and `GIT_COMMIT` set from `package.json` and git |
| `npm run db:up` | Starts the Postgres container and waits until it is healthy |
| `npm run db:generate` | Generates a Drizzle migration from `server/src/db/schema.ts` changes |
| `npm run db:migrate` | Applies pending migrations (re-running is a no-op) |
| `npm run db:create-databases` | Creates the app role and the `gym_hero_dev` and `gym_hero_test_1` to `gym_hero_test_4` databases in an existing Postgres volume, and moves its tables to the app role (new volumes get all of this automatically) |
| `npm start` | Runs the built server (`server/dist/main.js`) |

Per workspace, e.g. `npm run dev -w web` or `npm run build -w server`.

## Versioning
Every PR bumps the version, except PRs opened by Dependabot. The PR title decides how. `feat` is a minor bump, `!` or `BREAKING CHANGE` is a major bump (minor while on `0.x`), and every other type is a patch. A workflow tags the squash commit `vX.Y.Z` after the merge. The version shows in the page footer and in `/api/health`. See [decision 0005](docs/decisions/0005-per-pr-versioning.md) and [decision 0008](docs/decisions/0008-dependabot-prs-do-not-bump.md).

## Styling
- Design tokens live in `web/src/ui/tokens.css` (colour roles, type scale, border step). The Sapphire palette is in `web/src/ui/palette.css`.
- Base styles live in `web/src/ui/base.css`.
- Jersey 25 is self-hosted through a Fontsource package, so the app loads nothing from external hosts.

## Layout
- `shared/` - Zod schemas and pure logic, imports nothing from the other packages
- `server/` - Fastify API
- `web/` - React app (never imports `server`)
- `scripts/` - Versioning and Docker helper scripts

## Docs
- `docs/user-guide/` - how to use the app, with screenshots. Start at `docs/user-guide/README.md`.
- `docs/plan.md` - requirements and task checklist. **Source of truth for progress**: tick items off as they are done.
- `docs/design-brief.md` - visual theme (palette, fonts, components).
- `docs/style-guide.html` - wordmark, favicon, panel borders and layout decisions. Open it in a browser after `npm ci`, because the fonts come from `node_modules`.
- `docs/ui-draft.html` - UI draft, open in a browser.
