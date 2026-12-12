---
name: dependabot
description: Handle open Dependabot PRs. Merge the ones whose CI passes. For a failing one, check out its branch, find the cause, fix it and push. Merge it once CI is green.
argument-hint: "[PR number, optional]"
---

# Handle Dependabot PRs

Follow `docs/development-rules.md` (Reproducible builds, Updates). Dependabot PRs do not bump the app version (decision 0008). Stop and report at the first surprise. Never use `--no-verify`, never print `.env` values and never commit on `main`.

The optional argument limits the run to one PR.

## 1. Preflight
- Run `git status --short`. Stop if the tree is dirty, because step 4 switches branches.
- Run `git branch --show-current` and remember it, so step 6 can return to it.
- Run `git fetch`.

## 2. List the PRs
- Run `gh pr list --author "app/dependabot" --state open --json number,title,headRefName,mergeable,statusCheckRollup`.
- Stop with "No open Dependabot PRs" when the list is empty.
- For each PR, read the checks with `gh pr checks <n>`. Classify it as passing, failing or pending.
- Show a table with the number, title and state. Wait for pending checks with `gh pr checks <n> --watch` before classifying.

## 3. Merge the passing PRs
- A PR is passing only when every check is green.
- For a semver-major bump, read the release notes first and ask the user before merging. The PR title and body show the versions.
- Otherwise run `gh pr merge <n> --squash --delete-branch`. The PR title is already a Conventional Commit.
- Merge one PR at a time. After each merge, the other PRs may need a rebase from Dependabot. Run `gh pr checks <n>` again before the next one. If the PR is behind, comment `@dependabot rebase` and handle it in the next run.

## 4. Fix a failing PR
- Run `gh pr checkout <n>`. This puts the Dependabot branch in the working tree.
- Find the failure: `gh run list --branch <headRefName> --limit 1`, then `gh run view <run-id> --log-failed`. Show the decisive lines.
- Read the PR body for the changelog of the bumped package. Find the cause in the changelog or in the code that uses the package. Say what the cause is and how you know.
- Reproduce locally with the failing step only: `npm ci`, then one of `npm run format:check`, `npm run lint`, `npm run typecheck` or `npm run test`. Do not run the whole integration suite locally. Run only an integration test you need, as in the development rules.
- Pick the smallest fix:
  - Adapt our code to a changed API.
  - Reformat or fix a lint rule that the new version changed.
  - Regenerate the lockfile with `npm install` when it is out of sync.
  - Pin a package back, for example `npm install --save-exact <pkg>@<old>`, only when the new version is broken and no code fix is reasonable. Tell the user.
- If a new version has a real incompatibility that needs a design decision, or the fix is larger than a few files, stop. Leave the PR open, report the cause and ask the user.
- Verify before pushing: the failing step passes locally, then `npm run check`.
- Commit with a Conventional Commit such as `build(deps): adapt to <package> <version>`. Do not bump the app version. Wrap body lines at 100 characters. End with this trailer:

```
Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
```

- Stage files by name. Never use `git add -A`.
- Push with `git push`. The pre-push hook runs `npm run check`. Tell the user that Dependabot stops rebasing a PR after someone pushes to it.
- Run `gh pr checks <n> --watch`. Merge as in step 3 only when CI is green. If it still fails, repeat this step once, then stop and report.

## 5. Rebuild decision
- Skip for PRs that changed only GitHub Actions (`ci` type). Say "No rebuild needed".
- For `build` PRs, tell the user the merged dependency update changes what runs. Offer the Docker rebuild from `/release` step 10. Do not rebuild without a yes.

## 6. Clean up and report
- Run `git switch <original branch>`. If it was `main`, run `git pull --ff-only`. Delete the local Dependabot branches with `git branch -D`.
- Report per PR: merged, fixed and merged, left open with the reason. For each fix, state the cause and the change.

## Writing style
Do not join clauses with semicolons in commit messages, PR comments or replies. Use a new sentence or a bullet list.
