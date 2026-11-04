---
name: ship
description: Tick plan boxes, bump the version, commit, push, open a PR, and after approval squash-merge it and clean up the local branch.
disable-model-invocation: true
argument-hint: "[PR title as a Conventional Commit]"
---

# Ship the current branch

Follow `docs/development-rules.md` (Workflow and Versioning). The optional argument is the PR title. Stop and report at the first failure. Never use `--no-verify`, never print `.env` values and never commit on `main`.

## 1. Preflight
- Run `git branch --show-current`. Stop if it is `main` or if the name does not match `<type>/<slug>` with a type from the rules.
- Run `git fetch` and `git status -sb`. Stop if there is nothing to commit and no commit ahead of `origin/main`.
- Stop if the branch is behind `origin/main`. Tell the user to rebase (`git rebase origin/main`). Never merge `main` into the branch.

## 2. Tick completion boxes
- Find the task this branch implements in `docs/plan.md`, from the branch name (such as `feature/task-5-...`) or the diff.
- Tick a box only when its evidence exists, for example a green `npm run check`, a merged dependency or a run you verified. Never tick on assumption.
- Tick a parent box only when every child box is ticked.
- Show the user the boxes you ticked and the ones left open with the reason. Let them correct it before going on.

## 3. Title
- Use the argument if given. Otherwise derive one from the diff and branch name, show it and ask the user to confirm.
- It must be a Conventional Commit. The same title is used for the bump, the commit and the PR.

## 4. Bump
- Run `npm run version:bump -- --title "<title>"`.
- It rewrites `package.json`, `package-lock.json` and the README version line. It is safe to rerun.
- Report the old and new version.

## 5. Commit
- Stage files by name. Never use `git add -A` and never stage `.env`. Include `docs/plan.md` and the three bump files.
- Commit message is the title, plus a short body when the why is not obvious. Wrap body lines at 100 characters or commitlint rejects it. End with this trailer:

```
Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
```

- The hooks run normally. If one fails, fix the cause and commit again as a new commit.

## 6. Push
- Run `git push -u origin <branch>`. The pre-push hook runs the full `npm run check`.
- If the branch was rebased, use `git push --force-with-lease`, only on this branch.

## 7. Open the PR
- Run `gh pr create --title "<title>" --body "<body>"`.
- The body has a Summary, a list of the plan boxes ticked, and a Verification section with what you actually ran.
- End the body with: `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

## 8. Wait for CI
- Run `gh pr checks --watch`.
- If a check fails, show the failing step and stop. Do not merge.

## 9. Approval gate
- Show the PR URL, the new version and the CI result.
- Ask the user whether to merge. Stop on no answer or on "no". The PR stays open and the branch stays as it is.
- If the title changes after review, run step 4 again with the new title, commit the result and push.

## 10. Merge and clean up (only after approval)
- Run `gh pr merge --squash --delete-branch`.
- Run `git switch main && git pull --ff-only && git branch -d <branch>`.
- After the tag workflow finishes, run `git ls-remote --tags origin vX.Y.Z` and report whether the tag exists.

## Writing style
Do not join clauses with semicolons in commit messages, PR bodies or replies. Use a new sentence or a bullet list.
