# Gym Hero

Local fitness tracker: syncs Garmin Venu 4 activities (Garmin Connect Developer Program, Personal track) and lets you log strength workouts by hand (sets, reps or time, weight in kg, rest, supersets), with progression charts and session comparisons.

Single-user, runs locally, no auth.

## Prerequisites
- Node.js 24 (`nvm use` reads `.nvmrc`)

## Setup
```
npm ci
```
Create a git-ignored `.env` in the repo root with at least:
```
PORT=3000
```
| Variable | Required | Meaning |
|---|---|---|
| `PORT` | yes | Port the Fastify server listens on; the web dev proxy uses it too |
| `NODE_ENV` | no | `development` (default), `production` or `test` |

Invalid or missing config makes the server exit with a Zod error.

## Running
```
npm run dev
```
Starts the server (Node with `--watch`, running the TypeScript sources directly) and the web app (Vite with hot reload, proxying `/api` to the server). Open http://localhost:5173; the placeholder page shows the `/api/health` response.

For a production-style run:
```
npm run build
npm start
```
This serves only the API at `http://localhost:<PORT>/api/health`; serving the built web app from Fastify comes with the Docker task.

## npm scripts
Run from the repo root.

| Script | What it does |
|---|---|
| `npm run dev` | Server and web together with hot reload |
| `npm run build` | Builds `shared`, then `server` (to `server/dist`), then `web` (to `web/dist`) |
| `npm run typecheck` | `tsc --noEmit` in all three workspaces |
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
