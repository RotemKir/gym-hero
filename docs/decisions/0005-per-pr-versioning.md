# 0005 - Version every PR, bump inside the PR, tag after the merge

Status: accepted (2026-11-03). Amended by [0008](0008-dependabot-prs-do-not-bump.md).

## Context
`main` holds one squash commit per PR. The app needs a visible version so a running container can be matched to a commit. The repo is private on the free GitHub plan, so there are no badges, no branch protection and no paid release tooling.

## Decision
- SemVer with `0.x` until the first stable release. The source of truth is `version` in the root `package.json`.
- Every PR bumps the version. The PR title (a Conventional Commit) decides the bump. `feat` is minor, `!` or `BREAKING CHANGE` is major (minor on `0.x`), and every other type is a patch.
- `npm run version:bump` computes the version from the version on `origin/main` plus the bump, never from the current version. Rerunning it is therefore idempotent. It rewrites `package.json`, `package-lock.json` and the marked README line.
- CI runs `npm run version:check` on pull requests and fails when the version is wrong. It reruns when the PR title is edited.
- A workflow on pushes to `main` tags the squash commit `vX.Y.Z` with the default `GITHUB_TOKEN`. It creates only the tag, with no commit, changelog or release.
- The Docker image takes `APP_VERSION` and `GIT_COMMIT` build args, tags the image with the version and exposes both through `/api/health` and the web footer.

## Consequences
- `main` stays linear with one commit per PR and no bot commits.
- Two open PRs both bump from the same base, so the second one to merge must rebase and rerun the bump.
- A PR that edits its title changes its bump. The title edit triggers the check, and the author reruns the bump.
- The tag workflow runs after the merge, so a failed run leaves a commit without a tag until it is rerun.

## Alternatives considered
- **A release bot that bumps on `main`:** adds commits to `main` and needs a token with write access to it.
- **Tags only, no version in the repo:** the version could not be baked into the build without git history.
- **release-please or semantic-release:** more machinery and dependencies than a single script, and they bump after the merge.
