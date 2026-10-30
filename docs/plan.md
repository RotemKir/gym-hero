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
- **Design:** name **Gym Hero**; early-handheld pixel style, Sapphire palette (navy bg, sky-blue accent, gold tags), headings in Jersey 25, body/numbers in Inter. Draft saved as `docs/ui-draft.html`.
- Out of scope v1: nutrition, body metrics, sleep/wellness, AI insights, goals/streaks, workout templates (workouts come from the trainer via plan-image import).

## Data model (sketch)
`activity` (garmin_id, type, start, duration, hr, calories, raw_json) → `workout_session` (links activity, notes, workout_label e.g. "Monday functional"/"Thursday strength") → `block` (order, type: straight|superset, time_limit_s, rounds) → `block_exercise` (exercise_id, order within block) → `set` (one per exercise per round) (weight_kg, reps|duration_s, set_time_s, rest_s) — every stored set counts as performed; failed/skipped sets are simply deleted. `exercise` (name, category, mode: reps|time). `sync_state`.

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
- [ ] **2. Project scaffold**
  - [ ] npm workspaces: `server/` (Fastify), `web/` (React + Vite), `shared/` (types, Zod schemas)
  - [ ] Postgres 17 + Drizzle ORM + migrations tooling
  - [ ] Dockerfile (multi-stage) and `docker-compose.yml` (`app` + `db`, healthcheck, volume); `.env.example`
  - [ ] Run: `docker compose up` starts everything; `npm run dev` for hot-reload development (DB in Docker)
  - [ ] Lint/test setup (ESLint, Prettier, Vitest with coverage thresholds per `docs/development-rules.md`)
  - [ ] Reproducible builds: `.nvmrc`, `engines`, `.npmrc` save-exact, committed lockfile, `npm ci` in Docker, exact Docker image tags
  - [ ] Git hooks: husky + lint-staged + commitlint
  - [ ] GitHub Actions CI (lint, typecheck, tests + coverage, `npm audit`); merge PRs only when green (no branch protection on a private free repo)
  - [ ] Pre-push hook runs the full checks
  - [ ] `.env.example` plus `!.env.example` exception in `.gitignore`
  - [ ] Apply design tokens (Sapphire palette, fonts) as the base theme
- [ ] **3. Database schema & models**
  - [ ] Tables per data model with migrations
  - [ ] Basic model tests
- [ ] **4. Garmin auth/config**
  - [ ] Store API key/tokens locally (git-ignored)
  - [ ] Settings screen with connection test

### Phase 2 — Garmin data
- [ ] **5. Garmin activity sync**
  - [ ] Pull activities from the API
  - [ ] Idempotent upsert (no duplicates on re-sync)
  - [ ] First-sync history backfill (as far as the API allows)
  - [ ] "Sync now" button + sync status display
- [ ] **6. Activity list & detail view**
  - [ ] List of synced activities (any type)
  - [ ] Detail page: duration, HR, calories

### Phase 3 — Strength logging
- [ ] **7. Exercise library**
  - [ ] CRUD exercises (English names, rep-based vs time-based, category)
  - [ ] Seed with common exercises
- [ ] **8. Strength session creation**
  - [ ] Create session linked to a synced Garmin strength activity, or standalone
  - [ ] Workout label (Monday functional / Thursday strength)
- [ ] **9. Manual set logging**
  - [ ] Add/edit/delete sets: weight (kg), reps or duration, set time, rest
  - [ ] Fast keyboard-friendly entry (desktop first)
  - [ ] Reorder exercises
- [ ] **9b. Superset blocks**
  - [ ] Group 2 exercises into a block with time limit and rounds
  - [ ] Log each round's reps/weight per exercise
  - [ ] Superset-aware rest/time display
- [ ] **10. Previous-session hints while logging**
  - [ ] Show last time's weight/reps for the same exercise

### Phase 4 — Analytics
- [ ] **12. Per-exercise progression charts**
  - [ ] Max weight, volume, e1RM over time
- [ ] **13. Previous-session comparison**
  - [ ] Per exercise: delta in weight/reps/volume vs last session, with up/down indicator
- [ ] **14. Session-to-session comparison**
  - [ ] Pick two sessions (default: previous with same workout label)
  - [ ] Compare total volume, sets, avg rest, duration, HR, e1RM
- [ ] **15. Dashboard**
  - [ ] Recent sessions, weekly volume, progress highlights, milestones

### Phase 5 — Extras
- [ ] **16. Other activities view**
  - [ ] Running/walking/cycling views using the generic activity model
- [ ] **17. Data export/backup** (optional; no backup needed for now)
  - [ ] Export DB/JSON/CSV
- [ ] **18. Planned workout image import (deferred spike — start only once the full app is running; manual entry is used until then)**
  - [ ] Spike: evaluate vision-model parsing (Anthropic API key in `.env`) on a real trainer plan image
  - [ ] Upload image
  - [ ] Parse with a vision model; translate Hebrew exercise names to English library exercises (create entry if none)
  - [ ] Review/edit screen before saving
  - [ ] Save as normal pre-filled sets (no planned/done state); user deletes sets not performed

## Critical dependencies
Task 1 outcome may change tasks 5–6 (JSON vs FIT parsing). Task 0b gates everything after it.

## Verification
Per task: unit tests for logic (sync idempotency, e1RM/volume calcs, comparison deltas), plus manual run of the app: sync real Venu 4 data, log a full session by hand, confirm charts and comparisons match hand-calculated values.

