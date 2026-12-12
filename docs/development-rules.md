# Gym Hero - Development rules

Status: draft for review. Architecture is in `architecture.md` and `architecture/`.

## Workflow
1. Work on one plan task at a time (`docs/plan.md` is the source of truth).
2. **Check the dependencies before starting a task.** Run `npm outdated` and show the user what can be updated, with the current, wanted and latest versions. Ask whether to update them. If the user agrees, update, then run `npm install`, the checks and `npm audit --audit-level=moderate`. Show the user the result. A finding that has no fix is not fixed in the task. Record it in the PR, as in the pre-push checks below.
3. Branch from `main`, never commit on `main`. Name: `<type>/<short-slug>`, where type is one of `feature`, `bug`, `doc`, `refactor`, `test`, `chore`. Plan tasks include the number: `feature/task-5-garmin-sync`.
4. Commit in small logical steps using [Conventional Commits](https://www.conventionalcommits.org): `<type>(<optional scope>): <imperative summary>`, with types `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `build`, `ci`, `perf`. Body explains why when not obvious; mark breaking changes with `!` or a `BREAKING CHANGE:` footer. Example: `feat(sync): add idempotent activity upsert`. commitlint rejects a body line longer than 100 characters, so break the body into short lines before committing. Write the message with a heredoc and keep each line under 100 characters, including the trailer.
5. **Pre-push checks** (the pre-push hook runs the first two with unit tests only, and CI runs all of them):
   - Lint and typecheck pass.
   - All tests pass: 100% success, no skipped or flaky tests left behind. The hook runs the unit tests. The integration tests (real Postgres) run in CI. Do not run the whole integration suite locally. Run only the integration tests you added or changed, to check that they work, for example `npm run test:integration -w server -- src/routes/foo.integration.test.ts`. CI runs the full suite.
   - Coverage is checked in CI and must not drop below the thresholds in the Testing section. The server thresholds count the integration tests, so a local run cannot check them.
   - `npm audit --audit-level=moderate` reports no vulnerabilities, dev dependencies included, and CI runs the same command. `npm install` and `npm ci` run clean with no errors or peer-dependency warnings left unexplained. Fix by upgrading. If a fix is impossible, record the exception in the PR. For a dev dependency finding with no fix, CI may use `--omit=dev` until a fix exists, and the PR says so.
   The pre-commit hook only formats and lints the staged files.
6. **Rebase, then squash.** Run the version bump (see Versioning) before opening the PR and after every rebase. Keep the branch up to date by rebasing it onto `main` (`git fetch && git rebase origin/main`), never by merging `main` into it; after a rebase push with `git push --force-with-lease`, only ever on your own feature branch. Open a PR to `main` with `gh pr create`, summarising what changed and how it was verified; the task's checklist items are ticked in `plan.md` in the same branch. Merge with **squash** only (merge commits are disabled on the repo), and the squash commit title is the PR title, which must be a conventional commit. The result is a linear `main` with one conventional commit per PR. `main` always builds and passes tests.
7. After the merge GitHub deletes the remote branch; delete the local one (`git switch main && git pull --ff-only && git branch -d <branch>`).
   The `/release` skill (`.claude/skills/release/SKILL.md`) runs steps 4 to 7 for the current branch and asks before it merges. After the merge it rebuilds and restarts the Docker instance, but only when the change affects the running app. Docs, tests and CI changes do not trigger a rebuild. It does not tick checklist or DoD boxes, so tick them before running it.
8. Decisions that change architecture or the stack get a new numbered record in `docs/decisions/` (never rewrite old ones; supersede them).

## Use case implementation process
Features are built from the use cases in `docs/use-cases/`. The order is the index in `docs/plan.md`. The terms are defined in [terminology](terminology.md).
1. Pick the next use case in the index whose dependencies are done. Set its status to `in progress`.
2. Read the use case, `docs/terminology.md`, this file and the architecture file for the area you touch.
3. Settle every "To be defined" edge case with the user before writing code. Record the answers in the use case file.
4. **Schema approval.** If the use case changes the database, propose the change before writing any migration. Show the tables, columns, types, constraints and relations, and the reason for each. Wait for the user's approval. Skip this step when there is no schema change.
5. **Design approval.** If the use case changes the UI, draft a sketch of each new or changed page as a single HTML file that uses the design tokens from `docs/design-brief.md`. Show it to the user and wait for approval. Skip this step when there is no UI change. Put toggles in the sketch for every open choice, such as font, size or colour, so the user compares them in one view. Place the toggles in a yellow bar (`--gold`) at the top of the page, never in a floating panel. The bar stays on top while the page scrolls. Show the choices as radio buttons, one row per open choice. Every option has a letter (A, B, C and so on), and the letters run across the whole bar, so one choice offers A to C and the next offers D and E. The user answers with one letter per choice, such as "B D". A row that only changes the preview, such as a dialog state, has no letters. Controls in the sketch respond to clicks and animate as they will in the app. Open the page in the browser once and never again. The user refreshes it manually after each change. Batch the open questions into one message. Apply the decisions to `docs/design-brief.md` once, after the sketch is approved, then search the docs for stale terms. Sketches are temporary. Work on them in the session scratchpad and never commit them.
   **Design outside a use case.** The same sketch format applies to any UI design draft, even when no use case is active. Use a local single HTML file with the design tokens and the yellow toggle bar. Do not publish it as an Artifact. Artifacts are for reports only.
   **Session split.** Steps 1 to 5 are the design session. Before it ends, check that the use case file holds the edge case answers, the approved schema and a UI section detailed enough to build from. Check that `docs/design-brief.md` holds any new design decisions. Copy the final approved sketch to `docs/use-cases/UC-NN-sketch.html` so the next session can use it. Git ignores that file. Then end the session. Steps 6 to 14 run in a new session that starts from those files.
6. Branch from `main` as `feature/uc-NN-<slug>`, for example `feature/uc-02-view-activities`.
7. For logic, write tests from the DoD items first. Add the approved tables and migrations in this same branch.
8. Implement the use case in small conventional commits. The result matches the approved schema and sketch. Ask again if either needs to change.
9. Check every DoD item and report the evidence for each one, such as a command output, a database query or a manual step.
10. **Manual acceptance.** When development is done, give the user a short list of manual test steps with the expected result for each, covering every DoD item and the main edge cases. Include keyboard checks for any UI change: Tab order, a visible focus ring and Enter or Space activation. Confirm the locale for dates and numbers during design approval, not later. Say how to run the app, and use `npm run dev` for anything that writes data. The Docker instance holds the real data, so use it only for looking at the UI. The user runs the tests and reports the result. Fix any failure and repeat until the user approves. Do not complete the use case without that approval.
11. **Cleanup.** Delete every temporary file and page created for the use case before the PR is opened. This includes the copied sketch `docs/use-cases/UC-NN-sketch.html`, scratch scripts, sample or debug data, throwaway branches and local test databases or containers. Check with `git status` that nothing untracked is left over. List what was deleted in the PR description.
12. Tick the DoD boxes in the use case file. Set its status to `done` and tick it in the `docs/plan.md` index.
13. Update docs if behaviour, setup or terms changed. When the use case adds or changes anything the user sees, update the matching page of `docs/user-guide/` and retake its screenshots (see User guide).
14. Open the PR and merge it with the steps in Workflow. The `/release` skill covers this.

A use case is done only when every DoD box is ticked and verified, the user has approved the manual tests and the cleanup is finished. If implementation shows a use case is wrong or incomplete, update the use case file in the same PR and say so in the PR description.

## Code
- TypeScript `strict`, no `any` (use `unknown` and narrow); no `@ts-ignore` without a comment explaining why.
- oxlint + oxfmt ([decision 0004](decisions/0004-oxlint-oxfmt.md)) enforced by an npm script and CI-style check; formatting is never debated in review.
- Stylelint checks the CSS in `npm run lint`. Outside `palette.css` it rejects hex and named colours and color functions. It also rejects fonts and colour role tokens (`--*-color`) that are not a `var(--...)`, bold weights and class names that are not kebab-case. Raw colour values live only in `palette.css`. Role tokens in `tokens.css` point at it. Outside `tokens.css` it also rejects the palette colours `var(--bad)`, `var(--good)` and `var(--muted)`, so a component uses a role token such as `--message-error-color` and adds a new role token to `tokens.css` when none fits. Add a new palette colour to the palette list in `docs/design-brief.md` in the same change.
- Validate every external input (HTTP, env, Garmin payloads) with Zod at the boundary; trust types inside.
- Respect the layering in `architecture/server.md`: no SQL outside repositories, no business logic in routes, no `server` imports in `web`.
- Prefer small pure functions; put domain calculations in `shared/` with tests.
- Names: files `kebab-case.ts`, React components `PascalCase.tsx`, DB columns `snake_case`, TS identifiers `camelCase`.
- Comments explain why, not what. No dead code, no commented-out code, no TODOs without a plan item. That includes CSS: no rule or class name that no component uses. When a change removes the last use of a class, it removes the rule in the same change.
- A repository read selects the columns its mapper uses. Never `select()` all columns of a table that holds a large column such as `raw_json`. Type the store result as a `Pick` of the row.
- Do not decide uniqueness or foreign-key use with a read followed by a write. Fold case and compare in SQL with the same expression as the unique index. Catch the Postgres violation (`23505`, `23503`) by constraint name and map it to the documented 4xx result. The pre-check is only a shortcut for the common path.
- Keep dependencies few; add one only when it clearly saves more than it costs, and say why in the PR.

## Testing
- **Layout:** tests are co-located with the code as `*.test.ts`; integration tests (real Postgres) use `*.integration.test.ts`. Shared test helpers live in `server/test/`.
- **Unit tests (Vitest)** for all logic: e1RM, volume, comparison deltas, Garmin payload mapping, sync upsert decisions.
- **Integration tests** for the API and repositories against a real Postgres (one test database per Vitest worker, `gym_hero_test_1` to `gym_hero_test_4`, migrated before the run). They run in CI. Locally they are opt-in with `npm run test:integration`. Each test starts from a known state.
- **UI:** component tests only for components with real logic (set-entry form, charts' data prep); no end-to-end suite in v1. UI is verified by running the app.
- **Coverage (Vitest, v8):** run with `npm run test:coverage`. Thresholds, enforced by the tool: `shared/` and `server/src/services` 90% lines/branches; the rest of `server/` 80%; `web/` has no threshold. Coverage is reviewed for meaning, not just the number: every branch of calculations and sync logic is exercised.
- A bug fix starts with a failing test that reproduces it.
- Tests use the saved Garmin samples or fakes; they never call the real Garmin API.

## Versioning
- [SemVer](https://semver.org), staying on `0.x` until the first stable release. The single source of truth is `version` in the root `package.json`. Workspace packages stay private and unversioned.
- **Every PR bumps the version**, except PRs opened by Dependabot. Those keep the version on `main` ([decision 0008](decisions/0008-dependabot-prs-do-not-bump.md)). The bump is driven by the PR title (a Conventional Commit). `feat` is a minor bump, `!` or `BREAKING CHANGE` is a major bump (a minor bump while on `0.x`), and every other type is a patch.
- The bump is part of the PR's own diff, so `main` keeps one commit per PR and there are no bot commits.
- Run `npm run version:bump -- --title "<PR title>"` before opening the PR. Run it again after a title change or a rebase. It is idempotent.
- CI fails the PR when its version is not the version on `main` plus the bump the title implies.
- A workflow tags the squash commit `vX.Y.Z` on `main` after the merge. Tags are never created by hand or on branches.
- Details and rationale: [decision 0005](decisions/0005-per-pr-versioning.md) and [decision 0008](decisions/0008-dependabot-prs-do-not-bump.md).

## Reproducible builds
- **Node:** `.nvmrc` (`26`) and `engines.node` in `package.json`; the Dockerfile base image and CI use the same major version.
- **Lockfile:** `package-lock.json` is always committed. Docker and CI install with `npm ci`; `npm install` is for local dependency changes only. Use exact versions for direct dependencies (`save-exact=true` in `.npmrc`) so upgrades are deliberate.
- **Docker:** pin every image to an exact tag (e.g. `node:26.x.y-alpine`, `postgres:17.x`), never `latest` or a bare major. Upgrade deliberately by changing the tag in a PR.
- **Docker build cache:** the install stages read the root `package.json` and lockfile from the `manifests` build context with the version fixed to `0.0.0`. `npm run compose` writes them to `node_modules/.cache/docker-manifests`. A version bump therefore does not rerun `npm ci`. Use `npm run compose` and not bare `docker compose` to build.
- **Updates:** image upgrades are manual and deliberate, and `npm audit` in CI flags vulnerable versions. Dependabot opens a weekly PR for GitHub Actions, which moves a pinned SHA to the new release. It opens a weekly grouped PR for npm minor and patch updates (`.github/dependabot.yml`). Review each one and merge it only when CI is green. Dependabot PRs do not bump the app version and CI skips the Version step for them. The next PR from a person bumps it. To release a dependency fix on its own, open a small `chore` PR.

## Automated enforcement
Rules that a tool can enforce are enforced by a tool, set up in task 2:
- **Git hooks (husky + lint-staged):** pre-commit runs lint/format on staged files only. commit-msg runs commitlint (Conventional Commits). Hooks are never bypassed with `--no-verify`.
- **GitHub Actions:** on every PR, lint, typecheck, tests with coverage thresholds (Postgres service container) and `npm audit`. The repo is public, so the ruleset "Protect main" applies. It requires a PR and a green `check` job, allows squash merges only, and blocks force-pushes and deletion of `main`. Merge a PR only when CI is green. Every action is pinned to a full commit SHA with the version in a comment, and the repo setting requires it. To upgrade an action, resolve the new tag to its commit with `gh api repos/<owner>/<action>/git/ref/tags/<tag>`.
- **Secret scanning:** none for now (GitHub push protection is unavailable on a private free repo; a local scanner such as gitleaks was considered and deferred). Secrets stay safe by being only in the git-ignored `.env`.
- **Pre-push hook:** runs `npm run check`: format check, lint, typecheck and the unit tests. It needs no database. CI runs the same steps and adds the integration tests and the coverage thresholds.

## Data and migrations
- Schema changes only via generated, committed Drizzle migrations; never edit applied ones.
- No destructive migration (drop/rename of populated columns) without a data-preserving step and a note in the PR.
- Seed data (exercise library) is idempotent.
- Index every column a repository filters, joins or sorts on, foreign keys included, with the column order the query uses. Write a keyset or neighbour comparison as a row comparison, such as `(start_at, id) > (x, y)`, so the index serves it as a range. Check a new query with `EXPLAIN` on realistic data.
- An invariant the application enforces, such as a non-empty name or a value range, also gets a `CHECK` constraint in the schema in the same change. Before a migration adds a constraint, tell the user to run a SELECT for violations on the real data.
- A conditional upsert compares every column it writes, not a proxy such as a hash or the raw payload. Otherwise a change to the mapping never reaches stored rows.

## Secrets and config
- Secrets only in git-ignored `.env`; `.env.example` (committed, no values) documents every variable.
- Never log keys or tokens; never commit real Garmin payloads containing personal fields (use the redacted samples approach).
- No hard-coded URLs, ports or credentials outside config.

## UI
- Use the design tokens and `web/src/ui` primitives; no ad-hoc colours or fonts. Stylelint enforces this.
- Mobile-first; every screen must work at phone width.
- No Hebrew and no Pokemon terms or art in the UI.
- Show loading and empty states for every data view. A failed request shows the error toast (UC-09), not an inline error line.
- Do not poll layout in a `requestAnimationFrame` loop. Measure on open, then on `resize`, on `scroll` (capture) and with a `ResizeObserver`.

## User guide
- The guide lives in `docs/user-guide/`, one page per area, with images in `docs/user-guide/images/`. `README.md` there is the index.
- Every new or changed feature that the user sees updates its page in the same PR. Add a page and an index entry for a new area. Retake every screenshot that no longer matches the UI.
- Take screenshots from `npm run dev`, never from the Docker instance, because it holds the real data. Use a demo user with made-up data and never show a real name or Garmin key. Filter a list so that no other user shows.
- Use a 1280px wide window. Crop out the yellow DEV banner and the version footer. Save PNG files named `<page>-NN-<slug>.png`, and keep the numbers in reading order.
- Write like the rest of the docs: short sentences, no semicolons. Describe only what the app does. Say in the PR what you did not exercise.

## Definition of done (per task)
- [ ] Checklist items in `plan.md` ticked, and for a use case every DoD box in its file
- [ ] Lint, typecheck, tests (100% pass) and coverage thresholds pass; `npm audit` clean; new logic has tests
- [ ] App runs via `docker compose up` (and `npm run dev`) and the feature was exercised manually
- [ ] Docs updated if behaviour, setup or decisions changed. A change to `schema.ts` updates the diagram in `docs/architecture/data-model.md`. A change to a UI size, token or class updates `docs/design-brief.md`.
- [ ] The user guide in `docs/user-guide/` and its screenshots match the change, for any new or changed feature the user sees
- [ ] PR merged to `main`
