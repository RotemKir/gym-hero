# Gym Hero - Development rules

Status: draft for review. Architecture is in `architecture.md` and `architecture/`.

## Workflow
1. Work on one plan task at a time (`docs/plan.md` is the source of truth).
2. Branch from `main`, never commit on `main`. Name: `<type>/<short-slug>`, where type is one of `feature`, `bug`, `doc`, `refactor`, `test`, `chore`. Plan tasks include the number: `feature/task-5-garmin-sync`.
3. Commit in small logical steps using [Conventional Commits](https://www.conventionalcommits.org): `<type>(<optional scope>): <imperative summary>`, with types `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `build`, `ci`, `perf`. Body explains why when not obvious; mark breaking changes with `!` or a `BREAKING CHANGE:` footer. Example: `feat(sync): add idempotent activity upsert`.
4. **Pre-commit checks** (before every commit that touches code, config or dependencies):
   - Lint and typecheck pass.
   - All tests pass: 100% success, no skipped or flaky tests left behind.
   - Coverage is checked and must not drop below the thresholds in the Testing section.
   - `npm audit` reports no vulnerabilities at or above `moderate`, and `npm install` / `npm ci` runs clean with no errors or peer-dependency warnings left unexplained. Fix by upgrading; if a fix is impossible, record the exception in the PR.
   Commits that change only docs or other non-code files (`*.md`, `docs/samples`) skip these checks.
5. **Rebase, then squash.** Run the version bump (see Versioning) before opening the PR and after every rebase. Keep the branch up to date by rebasing it onto `main` (`git fetch && git rebase origin/main`), never by merging `main` into it; after a rebase push with `git push --force-with-lease`, only ever on your own feature branch. Open a PR to `main` with `gh pr create`, summarising what changed and how it was verified; the task's checklist items are ticked in `plan.md` in the same branch. Merge with **squash** only (merge commits are disabled on the repo), and the squash commit title is the PR title, which must be a conventional commit. The result is a linear `main` with one conventional commit per PR. `main` always builds and passes tests.
6. After the merge GitHub deletes the remote branch; delete the local one (`git switch main && git pull --ff-only && git branch -d <branch>`).
   The `/ship` skill (`.claude/skills/ship/SKILL.md`) runs steps 3 to 6 for the current branch and asks before it merges.
7. Decisions that change architecture or the stack get a new numbered record in `docs/decisions/` (never rewrite old ones; supersede them).

## Code
- TypeScript `strict`, no `any` (use `unknown` and narrow); no `@ts-ignore` without a comment explaining why.
- oxlint + oxfmt ([decision 0004](decisions/0004-oxlint-oxfmt.md)) enforced by an npm script and CI-style check; formatting is never debated in review.
- Validate every external input (HTTP, env, Garmin payloads) with Zod at the boundary; trust types inside.
- Respect the layering in `architecture/server.md`: no SQL outside repositories, no business logic in routes, no `server` imports in `web`.
- Prefer small pure functions; put domain calculations in `shared/` with tests.
- Names: files `kebab-case.ts`, React components `PascalCase.tsx`, DB columns `snake_case`, TS identifiers `camelCase`.
- Comments explain why, not what. No dead code, no commented-out code, no TODOs without a plan item.
- Keep dependencies few; add one only when it clearly saves more than it costs, and say why in the PR.

## Testing
- **Layout:** tests are co-located with the code as `*.test.ts`; integration tests (real Postgres) use `*.integration.test.ts`. Shared test helpers live in `server/test/`.
- **Unit tests (Vitest)** for all logic: e1RM, volume, comparison deltas, Garmin payload mapping, sync upsert decisions.
- **Integration tests** for the API and repositories against a real Postgres (separate test database, migrated before the run). Each test starts from a known state.
- **UI:** component tests only for components with real logic (set-entry form, charts' data prep); no end-to-end suite in v1. UI is verified by running the app.
- **Coverage (Vitest, v8):** run with `npm run test:coverage`. Thresholds, enforced by the tool: `shared/` and `server/src/services` 90% lines/branches; the rest of `server/` 80%; `web/` has no threshold. Coverage is reviewed for meaning, not just the number: every branch of calculations and sync logic is exercised.
- A bug fix starts with a failing test that reproduces it.
- Tests use the saved Garmin samples or fakes; they never call the real Garmin API.

## Versioning
- [SemVer](https://semver.org), staying on `0.x` until the first stable release. The single source of truth is `version` in the root `package.json`. Workspace packages stay private and unversioned.
- **Every PR bumps the version**, driven by the PR title (a Conventional Commit). `feat` is a minor bump, `!` or `BREAKING CHANGE` is a major bump (a minor bump while on `0.x`), and every other type is a patch.
- The bump is part of the PR's own diff, so `main` keeps one commit per PR and there are no bot commits.
- Run `npm run version:bump -- --title "<PR title>"` before opening the PR. Run it again after a title change or a rebase. It is idempotent.
- CI fails the PR when its version is not the version on `main` plus the bump the title implies.
- A workflow tags the squash commit `vX.Y.Z` on `main` after the merge. Tags are never created by hand or on branches.
- Details and rationale: [decision 0005](decisions/0005-per-pr-versioning.md).

## Reproducible builds
- **Node:** `.nvmrc` (`24`) and `engines.node` in `package.json`; the Dockerfile base image and CI use the same major version.
- **Lockfile:** `package-lock.json` is always committed. Docker and CI install with `npm ci`; `npm install` is for local dependency changes only. Use exact versions for direct dependencies (`save-exact=true` in `.npmrc`) so upgrades are deliberate.
- **Docker:** pin every image to an exact tag (e.g. `node:24.x.y-alpine`, `postgres:17.x`), never `latest` or a bare major. Upgrade deliberately by changing the tag in a PR.
- **Updates:** dependency and image upgrades are manual and deliberate; `npm audit` in the pre-commit checks and CI flags vulnerable versions.

## Automated enforcement
Rules that a tool can enforce are enforced by a tool, set up in task 2:
- **Git hooks (husky + lint-staged):** pre-commit runs lint/format on staged files and, for code changes, typecheck and tests; commit-msg runs commitlint (Conventional Commits). Hooks are never bypassed with `--no-verify`.
- **GitHub Actions:** on every PR, lint, typecheck, tests with coverage thresholds (Postgres service container) and `npm audit`. The repo is private on the free GitHub plan, so branch protection is unavailable: merge a PR only when CI is green.
- **Secret scanning:** none for now (GitHub push protection is unavailable on a private free repo; a local scanner such as gitleaks was considered and deferred). Secrets stay safe by being only in the git-ignored `.env`.
- **Pre-push hook:** runs the full lint, typecheck, test and coverage suite before anything is pushed.

## Data and migrations
- Schema changes only via generated, committed Drizzle migrations; never edit applied ones.
- No destructive migration (drop/rename of populated columns) without a data-preserving step and a note in the PR.
- Seed data (exercise library) is idempotent.

## Secrets and config
- Secrets only in git-ignored `.env`; `.env.example` (committed, no values) documents every variable.
- Never log keys or tokens; never commit real Garmin payloads containing personal fields (use the redacted samples approach).
- No hard-coded URLs, ports or credentials outside config.

## UI
- Use the design tokens and `web/src/ui` primitives; no ad-hoc colours or fonts.
- Mobile-first; every screen must work at phone width.
- No Hebrew and no Pokemon terms or art in the UI.
- Show loading, empty and error states for every data view.

## Definition of done (per task)
- [ ] Checklist items in `plan.md` ticked
- [ ] Lint, typecheck, tests (100% pass) and coverage thresholds pass; `npm audit` clean; new logic has tests
- [ ] App runs via `docker compose up` (and `npm run dev`) and the feature was exercised manually
- [ ] Docs updated if behaviour, setup or decisions changed
- [ ] PR merged to `main`
