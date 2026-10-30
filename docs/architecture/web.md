# Architecture - Web

Part of [architecture](../architecture.md). Visual theme: [design brief](../design-brief.md).

- Feature folders (`web/src/features/sessions`, `progress`, `activities`, `settings`), each with its components, hooks and API calls. Shared UI primitives in `web/src/ui` (panel, tag, table, button) built on the design tokens.
- Server state via TanStack Query; local UI state with React state. No global store.
- React Router for pages. All API access goes through one typed fetch wrapper that validates responses with the shared schemas.
- Plain CSS with the design tokens from the design brief as CSS variables; mobile-first (logging sets at the gym), desktop layout as an enhancement.
