# Architecture - Web

Part of [architecture](../architecture.md). Visual theme: [design brief](../design-brief.md).

- Feature folders (`web/src/features/sessions`, `progress`, `activities`, `garmin`), each with its components, hooks and API calls. Shared UI primitives in `web/src/ui` (panel, tag, table, button) built on the design tokens.
- Server state via TanStack Query; local UI state with React state. No global store.
- React Router for pages. All API access goes through one typed fetch wrapper that validates responses with the shared schemas.
- **Picked user** ([UC-14](../use-cases/UC-14-per-user-data.md)). The selector in the title panel picks the user. `selectedUserStore` in `web/src/features/users/selected-user.ts` keeps the id in `localStorage`, with a memory fallback. `useCurrentUser` returns the id only while that user is in the users list, so a removed user means no user. Every query of a user's data has the user id in its key, and the views show "No user picked. Pick a user in the title panel." when there is none.
- **Error toast** ([UC-09](../use-cases/UC-09-error-toast.md)). `createQueryClient` in `web/src/api/query-client.ts` raises the toast for every failed query and mutation. Queries do not retry. Pages show no inline load error. A query with `meta.quietWhenRefreshing` stays quiet when it fails while it already has data, as the sync-runs poll does. The Workout autosave does not use these caches. It shows "Not saved, retrying" for a retryable failure and raises no toast for it. A save the server refuses (a 4xx other than 408 and 412) raises one toast from `WorkoutTab`, because the draft is dropped. `errorMessage` maps a failure to one fixed message.
- **Workout saving** ([decision 0006](../decisions/0006-activity-data-model-and-api.md)). The Workout tab never waits for a save.
  - A change applies a pure change function from `shared/` to a local copy and shows at once.
  - One `PUT` runs at a time. A change made during a save is sent as the latest local state when that save completes.
  - Unsaved changes are kept as a draft in `localStorage`, with the `ETag` they were built on. A network error retries with a growing delay.
  - On a version mismatch, on opening the activity or as a 412, the page shows the server's workout and offers Restore or Discard for the draft.
- Plain CSS with the design tokens from the design brief as CSS variables; mobile-first (logging sets at the gym), desktop layout as an enhancement.
