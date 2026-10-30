# Gym Hero - Architecture

Status: draft for review. Stack choices are in `decisions/0001-tech-stack.md`; Garmin API facts in `decisions/0002-garmin-api-findings.md`.

Details by area (read only the one you need):
- [Server](architecture/server.md): layers, API conventions, Garmin sync, testing seams
- [Data model](architecture/data-model.md): ER diagram, units, time, ids, migrations
- [Web](architecture/web.md): feature folders, state, styling

## Overview
```mermaid
flowchart LR
    user([You])
    garmin[("Garmin Personal API<br/>personal.connectapi.garmin.com")]

    subgraph host["Your PC"]
        browser["Browser<br/>React SPA"]
        subgraph docker["Docker Compose"]
            subgraph app["app container"]
                fastify["Fastify<br/>/api + static SPA"]
                gclient["Garmin client"]
            end
            db[("db container<br/>Postgres 17<br/>named volume")]
        end
        env[/".env (git-ignored)"/]
    end

    user --> browser
    browser -- "HTTP /api/*" --> fastify
    fastify -- "Drizzle" --> db
    fastify --> gclient
    gclient -- "HTTPS, Bearer token (pull only)" --> garmin
    env -. "env_file" .-> app
```
One `app` container serves the API under `/api` and the built SPA as static files. One `db` container runs Postgres. In development, Vite serves the SPA with hot reload and proxies `/api` to Fastify.

## Running
| Mode | Command | What runs where |
|---|---|---|
| Development | `npm run dev` | server (Fastify) and web (Vite, hot reload) natively on the host; only Postgres in Docker, port 5432 published to `localhost` |
| Normal use | `docker compose up` | `app` and `db` containers on one Docker network; Fastify serves the API and the built SPA |

- **`.env` is never mounted or copied into an image.** Compose passes it with `env_file: .env` on the `app` service (values become environment variables); `.env` is listed in `.dockerignore`. Natively, the server loads it with Node's `--env-file` flag.
- **Config is parsed once at startup** by a Zod schema (see [server layers](architecture/server.md#layers)) and the app fails fast on missing values.
- **`DATABASE_URL`** differs by mode: `localhost:5432` natively, `db:5432` inside compose. `.env` holds only the database user, password and name; Compose and the dev script each build the URL for their mode, so there is one source of truth.
- **State:** Postgres data lives in a named Docker volume; the Garmin access token is cached in memory only.
- `.env.example` (committed, no values) documents every variable.

## Workspaces
| Package | Contains | May import |
|---|---|---|
| `shared/` | Zod schemas, inferred types, pure domain logic (e1RM, volume, comparison deltas, unit helpers) | nothing from the other packages |
| `server/` | API, services, DB, Garmin client | `shared` |
| `web/` | React app | `shared` (never `server`) |

```mermaid
flowchart BT
    shared["shared/<br/>Zod schemas, types, pure domain logic"]
    server["server/<br/>API, services, DB, Garmin client"]
    web["web/<br/>React app"]
    server --> shared
    web --> shared
    web -. "never" .-x server
```

The API contract is the Zod schemas in `shared/`: the server validates requests and responses with them, the web app derives its types from them. No hand-copied types.

## Deliberately not in v1
Auth, multi-user, background jobs, caching layers, microservices, an ORM-less query builder alongside Drizzle, global state libraries.
