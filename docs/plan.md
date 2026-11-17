# Gym Hero — Requirements & Task Checklist (source of truth)

Mark items `[x]` as they are completed. Tasks are implemented one by one, each = one feature.

## Context
A local-only (no auth/security) web app that combines data from a Garmin Venu 4 with manually entered strength-training detail, so the user can track exercise metrics and how weights progress over time. Strength is the v1 focus; other activities (run/walk/bike) must be addable later without rework.

## Requirements (gathered)
- **Platform:** local web app, single user, no auth. Stack decided in Task 0b (backend "whatever fits").
- **Garmin data:** official Garmin Connect Developer Program, **Personal** track (own API key, pull-only; Activity JSON + FIT, Health JSON). FIT is NOT mandatory — decided by Task 1 spike.
- **Garmin does not know the sets** (user does "Free strength workout"). Watch supplies session start/duration, HR, calories. Sets are entered manually in the app.
- **Planned-sets import:** user can supply an image of the planned workout (in **Hebrew**) which is parsed (vision/LLM) and translated to English exercises/sets. It does not cover everything (e.g. abs finisher), so manual add/edit is always available. No Hebrew is displayed in the UI.
- **Set model:** exercise, weight (**kg**), and either **reps** or **duration** (some sessions rep-based, some time-based), plus **set time** and **rest between sets**.
- **Analytics:** per-exercise progression charts; compare a session's exercise with the previous session of the same exercise (did weight go up?); compare training sessions' metrics (volume, e1RM, duration, rest, HR).
- **Extensibility:** activity model generic (type field) so running etc. can be added; v1 UI focuses on strength.
- **Routine today:** two strength workouts/week defined by a trainer — Monday (functional) and Thursday (strength). Recently introduced **supersets**: a block of 2 exercises performed back-to-back within a **time limit** (assumed: the block repeats for N rounds / until the time limit; each round records both exercises' reps/weight). Plain single-exercise sets must still work. Sessions carry a workout label so the same weekday workout can be compared week over week.
- **Design:** name **Gym Hero**; early-handheld pixel style, Sapphire palette (navy bg, sky-blue accent, gold tags), all text in Jersey 25. Draft saved as `docs/ui-draft.html`.
- Out of scope v1: nutrition, body metrics, sleep/wellness, AI insights, goals/streaks, workout templates (workouts come from the trainer via plan-image import).

## Data model (sketch)
`activity` (garmin_id, type, start, duration, hr, calories, raw_json) → `workout_session` (links activity, notes, workout_label e.g. "Monday functional"/"Thursday strength") → `block` (order, type: straight|superset, time_limit_s, rounds) → `block_exercise` (exercise_id, order within block) → `set` (one per exercise per round) (weight_kg, reps|duration_s, set_time_s, rest_s) — every stored set counts as performed; failed/skipped sets are simply deleted. `exercise` (name, category, mode: reps|time). `sync_run`.

## Checklist

### Phase 0 — Decisions & setup
- [x] **0a. App name & visual theme** — Gym Hero, Sapphire, Jersey 25 + Inter, no Hebrew in UI.
- [x] **0a-2. Create git repo**
  - [x] Create `C:\Users\rotem\source\repos\gym-hero` with README, .gitignore (.env, DB, uploads), `docs/` (plan, design brief, ui-draft.html)
  - [x] `git init` and initial commit
  - [x] Create private repo on personal GitHub and push (https://github.com/RotemKir/gym-hero)
- [x] **0b. Decide tech stack** — see `docs/decisions/0001-tech-stack.md`
  - [x] Compare options (Python / TS full-stack / HTMX; SQLite / document DB / Postgres / managed DBs)
  - [x] Write short decision record in `docs/decisions/`
- [x] **1. Garmin API spike** — see `docs/decisions/0002-garmin-api-findings.md`
  - [x] Get personal API key from Garmin Connect (no portal approval needed)
  - [x] Authenticate and fetch recent Venu 4 activities
  - [x] Document what the JSON contains for a strength activity; save sample payloads (`docs/samples/garmin/`)
  - [x] Decide whether FIT files are needed — no (only adds an HR time series)

### Phase 1 — Foundation
- [x] **2. Project scaffold** — split into sub-tasks 2a-2h. They are strictly sequential: **one branch and one PR each**, started in a fresh session ("start task 2b") only after the previous PR is squash-merged. No feature code: only a health endpoint and a placeholder page to prove the wiring. Use exact versions (look up current stable versions and Docker tags when implementing). Read first for every sub-task: `docs/development-rules.md` and the architecture file for the area (`docs/architecture.md`, `architecture/server.md`, `architecture/web.md`). A sub-task is done only when every DoD box is verified and reported; tick its boxes in its own PR. Tick the parent box after 2h.

  - [x] **2a. Workspaces and app skeletons** — branch `chore/task-2a-workspaces`, PR `chore: add npm workspaces and app skeletons`. Depends on: nothing.
    - Scope
      - [x] Root: `package.json` (private, `workspaces: [shared, server, web]`, `engines.node: ">=24 <25"`), `.nvmrc` = `24`, `.npmrc` `save-exact=true`, `tsconfig.base.json` (strict), committed `package-lock.json`
      - [x] `shared/`: `healthResponseSchema` (Zod) and its inferred type; imports nothing from the other packages
      - [x] `server/`: Fastify app factory (`src/app.ts`), entry (`src/main.ts`), `src/config.ts` (Zod-parsed env, fail fast: `PORT`, `NODE_ENV`), `GET /api/health` validated by the shared schema
      - [x] `web/`: React + Vite + TS, React Router, TanStack Query; one placeholder page calling `/api/health` through a typed fetch wrapper (`src/api/`) that validates with the shared schema; Vite dev proxy `/api` to Fastify
      - [x] Root scripts: `dev`, `build`, `typecheck`, `start`
    - DoD
      - [x] `npm ci` completes with no errors or unexplained peer warnings
      - [x] `npm run typecheck` passes in all three workspaces (strict, no `any`)
      - [x] `npm run build` produces `shared`, `server` and `web/dist` outputs
      - [x] `npm run dev`: the placeholder page shows the health payload fetched via the proxy; editing the page hot-reloads
      - [x] `curl localhost:<PORT>/api/health` returns the schema-valid body; invalid/missing config exits with a clear Zod error
      - [x] `web` imports nothing from `server`; `shared` imports nothing from the others (grep)
      - [x] PR merged (squash), `main` still builds, local branch deleted

  - [x] **2b. Postgres, Drizzle and migration tooling** — branch `chore/task-2b-drizzle`, PR `build(server): add Postgres, Drizzle and migration tooling`. Depends on: 2a merged.
    - Scope
      - [x] `docker-compose.yml` with only the `db` service (exact `postgres:17.x` tag, healthcheck, named volume, port 5432 published to localhost); credentials from `.env` variables
      - [x] `.env.example` (no values, documents every variable) plus `!.env.example` exception in `.gitignore` (the `*.env` rule currently matches it)
      - [x] `server/`: Drizzle ORM + drizzle-kit, `drizzle.config.ts`, `src/db/client.ts`, `src/db/migrate.ts`; `POSTGRES_HOST` (default `localhost`), `POSTGRES_PORT` (default `5432`), `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB` added to the config schema; the connection URL is built from them in `config.ts`
      - [x] Scripts `db:up`, `db:generate`, `db:migrate`; schema stays empty (task 3 owns tables), one baseline migration generated and committed
      - [x] `gym_hero_test` database creation documented/scripted for 2d
    - DoD
      - [x] `npm run db:up` starts Postgres; `docker compose ps` shows it `healthy`
      - [x] `npm run db:migrate` applies the migration; the Drizzle migrations table exists (checked via `docker compose exec db psql`)
      - [x] Re-running `db:migrate` is a no-op without error
      - [x] `npm run dev` starts the server connected to the DB; missing/invalid `POSTGRES_*` values fail fast
      - [x] `.env.example` is tracked and `.env` is not (`git ls-files`, `git check-ignore`)
      - [x] Typecheck and build still pass
      - [x] PR merged (squash), local branch deleted

  - [x] **2c. Dockerfile and full compose** — branch `chore/task-2c-docker`, PR `build: add Dockerfile and app service to docker-compose`. Depends on: 2b merged.
    - Scope
      - [x] Multi-stage `Dockerfile` (`npm ci` deps, build shared/web/server, runtime), exact `node:24.x.y-alpine` tag, non-root user
      - [x] Fastify serves `web/dist` as static files with SPA fallback for non-`/api` routes
      - [x] `docker-compose.yml`: add `app` (`depends_on` db healthy, `env_file: .env`, `POSTGRES_HOST=db`); migrations run on app start before listening
      - [x] `.dockerignore` (`.env`, `node_modules`, `.git`, `dist`)
      - [x] Run modes: `docker compose up` starts everything; `npm run dev` for hot reload (DB in Docker)
    - DoD
      - [x] `docker compose up --build` from a clean state starts `db` (healthy) then `app` with no manual steps
      - [x] `/` serves the React page, `/api/health` returns the valid payload, a deep link such as `/some/route` serves the SPA, an unknown `/api/x` returns the JSON error shape
      - [x] Data survives `docker compose down` + `up`; removed only by `down -v`
      - [x] The image has no `.env` (`docker run --rm <image> ls -a /app`), runs as non-root, and every image tag is exact (no `latest`/bare majors)
      - [x] `npm run dev` (DB only in Docker) still works
      - [x] Decision flagged in the PR: migrations auto-run on app start (single user, single instance)
      - [x] PR merged (squash), local branch deleted

  - [x] **2d. Lint, format and tests with coverage** — branch `chore/task-2d-lint-test`, PR `build: add oxlint, oxfmt and Vitest with coverage thresholds`. Depends on: 2c merged (needs the compose DB).
    - Scope
      - [x] oxlint (no `any`, react-hooks) and oxfmt instead of ESLint/Prettier (typescript-eslint does not support TypeScript 7, see [decision 0004](decisions/0004-oxlint-oxfmt.md)), `.editorconfig`; scripts `lint`, `format`, `format:check`
      - [x] Vitest per workspace; `npm run test`, `npm run test:coverage` (v8) with the thresholds from `docs/development-rules.md` enforced by the tool
      - [x] Integration test setup: global setup creates/migrates `gym_hero_test`; each test starts from a known state (no tables yet, so the per-test reset helper arrives with the first table in task 3; separate test DB in the same compose Postgres, flagged in the PR)
      - [x] Initial tests: shared schema, config parsing (valid and each missing value), health route via `app.inject`, one DB integration test on the real test Postgres, web fetch wrapper response validation
      - [x] Root `check` script = format:check + lint + typecheck + test:coverage (reused by the pre-push hook and CI)
    - DoD
      - [x] `lint` and `format:check` pass; an `any` or badly formatted file makes them fail (demonstrated, reverted)
      - [x] `npm run test` passes 100%, no skipped tests
      - [x] `test:coverage` passes, and fails when a threshold is raised above actual coverage on purpose (demonstrated, reverted)
      - [x] Integration tests use real Postgres, not mocks, and are repeatable (two runs in a row)
      - [x] `npm run check` passes end to end; `npm audit --audit-level=moderate` is clean
      - [x] PR merged (squash), local branch deleted

  - [x] **2e. Git hooks** — branch `chore/task-2e-git-hooks`, PR `chore: add husky, lint-staged and commitlint hooks`. Depends on: 2d merged (`check` script).
    - Scope
      - [x] husky + lint-staged + commitlint (`@commitlint/config-conventional`), installed through the `prepare` script
      - [x] pre-commit: lint-staged on staged files, plus typecheck and tests when code/config/dependencies are staged (docs-only commits skip them)
      - [x] commit-msg: commitlint
      - [x] pre-push: full `npm run check`
    - DoD
      - [x] A non-conventional commit message is rejected; a conventional one is accepted
      - [x] A lint/format error in a staged file blocks the commit (or is auto-fixed by lint-staged); a docs-only commit succeeds without running tests
      - [x] A commit touching code runs typecheck and tests; a failing test blocks it
      - [x] `git push` runs the full `check`; a deliberate failure blocks the push (demonstrated on a throwaway change, reverted)
      - [x] A fresh clone plus `npm ci` has the hooks installed (temp clone); `--no-verify` never used
      - [x] PR merged (squash), local branch deleted

  - [x] **2f. GitHub Actions CI** — branch `chore/task-2f-ci`, PR `ci: add GitHub Actions workflow`. Depends on: 2e merged. The branch must be pushed (ask first); this PR's own CI run is the first gate.
    - Scope
      - [x] `.github/workflows/ci.yml` on pull requests and pushes to `main`: Node from `.nvmrc`, Postgres 17 service container (same exact tag as compose), `npm ci`, format:check, lint, typecheck, test with coverage, `npm audit --audit-level=moderate`
      - [x] Actions pinned to exact versions; no secrets; tests never call the real Garmin API
      - [x] Merge PRs only when green (no branch protection on a private free repo)
    - DoD
      - [x] The workflow runs on the PR and is green (`gh pr checks`)
      - [x] Each stage is a visible step; a deliberate failing test or lint error turns the run red (demonstrated on a throwaway commit, reverted)
      - [x] CI Postgres tag and Node version match compose and `.nvmrc`
      - [x] PR merged (squash) only after its own CI run is green, local branch deleted

  - [x] **2g. Design tokens, docs and wrap-up** — branch `feature/task-2g-theme-and-docs`, PR `feat(web): apply Sapphire theme tokens and document setup`. Depends on: 2f merged.
    - Scope
      - [x] `web/src/ui/tokens.css` with the full palette and type scale from `docs/design-brief.md`; Jersey 25 and Inter via self-hosted Fontsource packages (no CDN; flagged in the PR); base styles (background grid, tabular numerals, heading spacing); placeholder page inside a themed panel (UI primitives come with the features that need them)
      - [x] Wordmark, favicon, stepped three-ring panel borders and single-column layout (full-width logo panel, content below), recorded in `docs/style-guide.html`. Favicon and touch icon are in `web/public`
      - [x] Update `README.md`: prerequisites, `.env` setup, `npm run dev`, `docker compose up`, `npm run check`
      - [x] Tick the 2g boxes in this file; add a decision record only if a choice deviates from `0001`
    - DoD
      - [x] Placeholder shows the Sapphire palette, Jersey 25 headings and Inter body text, correct at about 375px and on desktop; no hard-coded colours/fonts outside `tokens.css` (grep)
      - [x] No fonts load from external hosts (grep for `fonts.googleapis`, network tab)
      - [x] A fresh clone can follow `README.md` alone to run both modes
      - [x] Full definition of done from `docs/development-rules.md` met: `check` green, `npm audit` clean, `docker compose up` and `npm run dev` both exercised, CI green
      - [x] PR merged (squash), local branch deleted

  - [x] **2h. Versioning** — branch `feature/task-2h-versioning`, PR `feat: add per-PR versioning and visible build info`. Depends on: 2g merged (needs commitlint from 2e, CI from 2f and the themed UI from 2g). All versioning lives in this one PR.
    - Scope
      - [x] Policy in `docs/development-rules.md`: SemVer, `0.x` until the first stable release; **every PR bumps the version**, driven by the PR title (a Conventional Commit): `feat` minor, `!` or `BREAKING CHANGE` major (minor while on `0.x`), every other type patch; the bump is part of the PR's own diff so `main` keeps one commit per PR (no bot commits to `main`); tags `vX.Y.Z` on `main` only
      - [x] Single source of truth: `version` in the root `package.json` (workspace packages stay private and unversioned)
      - [x] Bump script (`npm run version:bump`, a small script; any helper dependency is justified in the PR): reads the PR title (or the branch's commit types), computes the next version, rewrites `package.json`, `package-lock.json` and the README version line; run before opening the PR and again after a title change or rebase
      - [x] CI check (in the 2f workflow): fails the PR when its version does not equal the version on `main` plus the bump implied by the PR title
      - [x] Tag workflow on pushes to `main`: tags the squash commit `vX.Y.Z` from `package.json` (tag only, no commit); actions pinned to exact versions; no secrets beyond the default `GITHUB_TOKEN`; no changelog or GitHub release unless asked later
      - [x] README shows the current version on a marked line that the bump script rewrites; no GitHub badge, which does not work on a private repo
      - [x] Build info: `Dockerfile` build args `APP_VERSION` and `GIT_COMMIT` become runtime env vars; `docker-compose.yml` passes them; `config.ts` parses them (default `dev` / `unknown` for native runs); the image is tagged with the version
      - [x] `healthResponseSchema` in `shared/` gains `version` and `commit`; `/api/health` returns them; the web page shows `v<version> (<short commit>)` in a small footer, in the themed style
      - [x] Update `README.md` and `docs/architecture/server.md`; add a decision record for the per-PR versioning scheme (bump inside the PR, tag after merge)
    - DoD
      - [x] The bump script gives the right version for each PR type (`feat`, `fix`, `docs`, breaking) and is idempotent when rerun on the same PR; unit-tested
      - [x] This PR's own bump updates `package.json`, `package-lock.json` and the README line together; CI fails on a deliberately wrong version (demonstrated on a throwaway commit, reverted)
      - [x] After merge the tag workflow creates the matching `vX.Y.Z` tag on the squash commit (verified with `git ls-remote --tags`)
      - [x] `docker compose build` with the build args: `/api/health` and the footer show the version and commit; `npm run dev` shows `dev` / `unknown`
      - [x] Tests cover the config parsing (valid, defaults) and the extended health schema; all existing tests still pass
      - [x] Full definition of done from `docs/development-rules.md` met: `check` green, `npm audit` clean, `docker compose up` and `npm run dev` both exercised, CI green
      - [x] All Task 2 boxes in this file ticked, including the parent
      - [x] PR merged (squash), local branch deleted

### Use cases (implementation order)
Each use case is a file in `docs/use-cases/` with its own definition of done. A use case is done when its DoD boxes are ticked in the implementing PR. Database tables are added by the first use case that needs them. Dependencies are listed in each file.

- [x] 1. [UC-01 Sync Garmin activities](use-cases/UC-01-sync-garmin-activities.md), including Garmin configuration
- [x] 2. [UC-02 View activities](use-cases/UC-02-view-activities.md)
- [x] 3. [UC-03 Manage activity sets](use-cases/UC-03-manage-activity-sets.md)
- [x] 4. [UC-04 Set repetitions or time, and rounds](use-cases/UC-04-set-repetitions-or-time.md)
- [x] 5. [UC-05 Set weights](use-cases/UC-05-set-weights.md)
- [x] 6. [UC-06 Group sets into a superset](use-cases/UC-06-group-sets-into-superset.md)
- [x] 7. [UC-07 Superset rounds and time](use-cases/UC-07-superset-rounds-and-time.md)
- [x] 8. [UC-08 Reorder sets and supersets](use-cases/UC-08-reorder-sets-and-supersets.md)
- [x] 9. [UC-09 Error toast for server errors](use-cases/UC-09-error-toast.md)
- [x] 10. [UC-10 Manage exercises](use-cases/UC-10-manage-exercises.md)
- [x] 11. [UC-11 Activity metric charts](use-cases/UC-11-activity-metric-charts.md)
- [x] 12. [UC-13 Manage users](use-cases/UC-13-manage-users.md)
- [ ] 13. [UC-14 Per-user data](use-cases/UC-14-per-user-data.md) (draft)
- [ ] 14. [UC-15 Remove a user with their data](use-cases/UC-15-remove-user-with-data.md) (draft)
- [ ] 15. [UC-16 Garmin status and runs on the user page](use-cases/UC-16-user-garmin-status-and-runs.md) (draft)

### Deferred
The user will add more use cases once the list above is implemented. These earlier ideas have no use case yet:
- Rest between sets
- Previous-session hints while logging
- Previous-session comparison, session-to-session comparison and a dashboard (a per-exercise weight chart is drafted in `use-cases/UC-12-exercise-weight-charts.md` and deferred)
- Views for other activity types (running, walking, cycling)
- Data export and backup
- Planned workout image import

## Critical dependencies
Sub-tasks 2a-2h are strictly sequential, one PR each. Use cases follow the order above.

## Verification
Per task: unit tests for logic (sync idempotency, e1RM/volume calcs, comparison deltas), plus manual run of the app: sync real Venu 4 data, log a full session by hand, confirm charts and comparisons match hand-calculated values.

