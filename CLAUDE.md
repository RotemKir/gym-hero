# Gym Hero

Single-user local fitness tracker (Garmin Venu 4 sync + manual strength logging). See `README.md`.

## Read when relevant
- `docs/plan.md` - requirements and task checklist; source of truth for progress. Tick items when done.
- `docs/development-rules.md` - git workflow, code, testing, secrets, definition of done. Read before starting any task.
- `docs/architecture.md` - overview; links to `docs/architecture/` (server, data model, web) for the area you touch.
- `docs/decisions/` - accepted decisions (tech stack, Garmin API findings).
- `docs/design-brief.md` - visual theme.

## Non-negotiable
- Never commit on `main`; do not commit or push unless asked.
- Never read, print or commit `.env` values or Garmin tokens.
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
