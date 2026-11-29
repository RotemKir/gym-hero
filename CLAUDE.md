# Gym Hero

Single-user local fitness tracker (Garmin Venu 4 sync + manual strength logging). See `README.md`.

## Read when relevant
- `docs/plan.md` - requirements and task checklist; source of truth for progress. Tick items when done.
- `docs/use-cases/` - one file per use case with its definition of done. Order is in `docs/plan.md`.
- `docs/terminology.md` - meaning of set, exercise, superset, round and activity.
- `docs/development-rules.md` - git workflow, code, testing, secrets, definition of done. Read before starting any task.
- `docs/architecture.md` - overview; links to `docs/architecture/` (server, data model, web) for the area you touch.
- `docs/decisions/` - accepted decisions.
- `docs/design-brief.md` - visual theme.
- `docs/user-guide/` - user guide with screenshots. Update it when a feature the user sees is added or changed.

## Non-negotiable
- Never commit on `main`; do not commit or push unless asked.
- Never read, print or commit `.env` values or Garmin tokens.
- Only the user starts and stops the `npm run dev` servers. If you need them running, ask the user to start them.
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
