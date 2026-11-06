---
name: ship
description: Bump the version, commit, push, open a PR, and after approval squash-merge it, clean up the local branch and, for runtime changes only, rebuild the Docker instance.
disable-model-invocation: true
argument-hint: "[PR title as a Conventional Commit]"
---

# Ship the current branch

Follow `docs/development-rules.md` (Workflow and Versioning). The optional argument is the PR title. Stop and report at the first failure. Never use `--no-verify`, never print `.env` values and never commit on `main`.

This skill does not tick completion boxes. The development process ticks the use case DoD boxes and the `docs/plan.md` index before shipping. Do not edit them here.

## 1. Preflight
- Run `git branch --show-current`. Stop if it is `main` or if the name does not match `<type>/<slug>` with a type from the rules.
- Run `git fetch` and `git status -sb`. Stop if there is nothing to commit and no commit ahead of `origin/main`.
- Stop if the branch is behind `origin/main`. Tell the user to rebase (`git rebase origin/main`). Never merge `main` into the branch.

## 2. Title
- Use the argument if given. Otherwise derive one from the diff and branch name, show it and ask the user to confirm.
- It must be a Conventional Commit. The same title is used for the bump, the commit and the PR.

## 3. Bump
- Run `npm run version:bump -- --title "<title>"`.
- It rewrites `package.json`, `package-lock.json` and the README version line. It is safe to rerun.
- Report the old and new version.

## 4. Commit
- Stage files by name. Never use `git add -A` and never stage `.env`. Include the three bump files.
- Commit message is the title, plus a short body when the why is not obvious. Wrap body lines at 100 characters or commitlint rejects it. End with this trailer:

```
Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
```

- The hooks run normally. If one fails, fix the cause and commit again as a new commit.

## 5. Push
- Run `git push -u origin <branch>`. The pre-push hook runs the full `npm run check`.
- If the branch was rebased, use `git push --force-with-lease`, only on this branch.

## 6. Open the PR
- Run `gh pr create --title "<title>" --body "<body>"`.
- The body has a Summary and a Verification section with what you actually ran. For a use case, name it and say that its DoD boxes were ticked by the development process.
- End the body with: `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

## 7. Wait for CI
- Run `gh pr checks --watch`.
- If a check fails, show the failing step and stop. Do not merge.

## 8. Approval gate
- Show the PR URL, the new version and the CI result.
- Ask the user whether to merge. Stop on no answer or on "no". The PR stays open and the branch stays as it is.
- If the title changes after review, run step 3 again with the new title, commit the result and push.

## 9. Merge and clean up (only after approval)
- Run `gh pr merge --squash --delete-branch`.
- Run `git switch main && git pull --ff-only && git branch -d <branch>`.
- After the tag workflow finishes, run `git ls-remote --tags origin vX.Y.Z` and report whether the tag exists.

## 10. Rebuild and deploy the Docker instance (only for runtime changes)
- Decide first whether the merge changes what runs in the app. Look at the PR title type and run `git show --stat --format= HEAD`.
- Deploy for `feat`, `fix`, `perf`, `refactor` and `build`, and for any change to dependencies, `Dockerfile`, `docker-compose.yml`, or code under `shared/`, `server/` and `web/` that is not a test file.
- Skip for `docs`, `test`, `ci` and `style`, and for `chore` changes that touch only docs, tests, `.claude/`, `.github/` or hooks. Say "No rebuild needed" with the reason and stop.
- When unsure, ask the user instead of rebuilding.
- Run the rest of this step only after step 9, from `main` at the merged commit. The build uses the working tree, so stop if `git status --short` shows changes.
- Run `npm run compose -- up --build -d`. The wrapper sets `APP_VERSION` and `GIT_COMMIT` from `package.json` and git.
- Never run `down -v` or remove the `db` volume. It holds the real data. Migrations run on app start.
- Run `npm run compose -- ps` and wait until `db` and `app` are healthy or running. Stop and report if not.
- Fetch `/api/health` from the published port and report the `version` and `commit`. They must match the merged version and commit.
- If the build or start fails, show the logs with `npm run compose -- logs app` and stop. The previous container is only replaced after the new image builds.

## Writing style
Do not join clauses with semicolons in commit messages, PR bodies or replies. Use a new sentence or a bullet list.
