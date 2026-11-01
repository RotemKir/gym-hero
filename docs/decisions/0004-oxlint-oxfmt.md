# 0004 - Lint and format with oxlint and oxfmt instead of ESLint and Prettier

Status: accepted (2026-11-01). Amends the lint/format tooling in [0001](0001-tech-stack.md) and `development-rules.md`.

## Context
Task 2d planned ESLint (typescript-eslint strict) and Prettier. The repo uses TypeScript 7.0.2 (the native compiler), but the latest typescript-eslint (8.72.1) declares a peer range of `typescript <6.1.0`, so `npm install` fails. Working around it would mean either downgrading TypeScript or forcing the peer with an override, against the rule of no unexplained peer warnings.

## Decision
- **oxlint** for linting (`.oxlintrc.json`): `correctness` and `suspicious` categories as errors, plus `typescript/no-explicit-any`, `typescript/no-non-null-assertion`, `typescript/ban-ts-comment`, the React hooks rules (`rules-of-hooks`, `exhaustive-deps`) and the type-aware rules that matter most here (`no-floating-promises`, `no-misused-promises`, `await-thenable`, `no-unsafe-*`, `only-throw-error`). Type-aware linting runs through `oxlint-tsgolint` (`oxlint --type-aware`), which is built on the native TypeScript compiler and so works with TypeScript 7.
- **oxfmt** for formatting (`.oxfmtrc.json`: 100 columns, single quotes), applied to code only; `docs/`, `*.md`, `package.json` files and `docker-compose.yml` are not formatted.
- `.editorconfig` for editor basics. Scripts: `lint`, `format`, `format:check`, and `check` (format:check, lint, typecheck, test:coverage).

## Consequences
- No dependency on the TypeScript JS API, so TypeScript 7 stays.
- Much faster lint and format runs.
- oxlint does not match typescript-eslint's `strict` preset rule for rule; the rules above are the subset chosen deliberately. Add more as needed.
- `oxlint-tsgolint` is one more dependency, and type-aware runs are slower than plain oxlint (still fast).
- oxfmt is pre-1.0 (0.75.0): its output may change between versions, so upgrades are deliberate (exact versions) and may reformat files.

## Alternatives considered
- **Downgrade TypeScript to 6.0.x** to keep typescript-eslint: gives type-aware rules but gives up TypeScript 7.
- **Force the typescript-eslint peer with an override:** likely broken, since TypeScript 7 has no compatible JS API.
