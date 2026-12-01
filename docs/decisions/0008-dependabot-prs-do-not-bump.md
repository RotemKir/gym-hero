# 0008 - Dependabot PRs do not bump the version

Status: accepted (2026-12-01). Amends [0005](0005-per-pr-versioning.md).

## Context
Decision 0005 makes every PR bump the version, and CI fails a PR with the wrong version. Dependabot cannot run `npm run version:bump`. Its PRs failed the Version check, and the Audit step after it was skipped.

## Decision
- A PR opened by Dependabot keeps the version on `main`. CI skips the Version step when `github.event.pull_request.user.login` is `dependabot[bot]`.
- The next PR from a person bumps the version as usual. `version:bump` computes from the version on `origin/main`, so it needs no change.
- The tag workflow already exits when the tag exists. A Dependabot merge therefore gets no tag, and its changes ship in the next release.
- To release a dependency fix on its own, open a small `chore` or `fix` PR. It bumps the version like any other PR.
- `.github/dependabot.yml` covers GitHub Actions and npm. The npm updates are weekly and grouped, so minor and patch updates arrive as one PR.
- Dependabot PRs are assigned to the owner, so GitHub sends a notification when one opens.

## Consequences
- A Dependabot merge changes the code but not the version. A rebuilt Docker instance shows the same `version`. The `commit` in `/api/health` tells the builds apart.
- The skip depends on the PR author, so a person who pushes to a Dependabot branch still skips the check.
- No token, bot commit or extra workflow is needed.

## Alternatives considered
- **A workflow that bumps on the Dependabot branch:** it needs a GitHub App token or a PAT in the Dependabot secrets, because pushes with `GITHUB_TOKEN` do not start new runs. It also adds a bot commit to each PR.
- **Bump by hand on every Dependabot branch:** works, but it is manual work on every update.
