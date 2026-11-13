# UC-09: Error toast for server errors

Status: draft
Depends on: UC-01 and UC-08

## Actor and goal
As a user, I am told when a request to the server fails, in one consistent place. I see the failure without losing my place on the page.

## Trigger
Any request from the web app to the server fails. Examples are a network error, a 5xx answer, a validation error or a conflict.

## Main flow
1. The user does something that sends a request, such as pressing Sync.
2. The request fails.
3. An error toast appears and tells the user what failed.
4. The toast goes away, or the user closes it.

## Edge cases
To be defined:
- Which failures raise a toast. A background poll that fails quietly may not need one.
- How a toast is worded for each kind of failure, for example server unreachable, server error and conflict.
- Whether the toast leaves on its own after a time, or stays until it is closed.
- How several errors at once are shown. Options are a stack, a single toast with a count, or replace the old one.
- How a repeated identical error is shown.
- Where the toast sits on a phone and on a wide screen.
- How the toast relates to the save state message "Not saved, retrying" in the workout tab. It may stay as it is.
- Whether the toast has a Retry button.
- Accessibility. The toast uses `role="alert"` and does not take focus. It can be closed with the keyboard.

## Origin
Review finding FR-003: a failed `POST /api/sync` shows nothing. `SyncButton` ignores the mutation error and the Garmin page reads its error only from the latest stored run. The fix should be one toast for every server error, not an error line for Sync alone.

The same finding suggested a "Synced: 2 new, 1 updated" message. It is not part of this use case. It conflicts with the rule in `docs/design-brief.md` that actions give no action message.

## UI
To be designed. Draft a sketch with the design tokens from `docs/design-brief.md` and get approval before building, as `docs/development-rules.md` describes.

## Definition of done
- [ ] Every failed request from the web app shows the toast, including a failed Sync.
- [ ] The toast text is clear and does not show raw server output.
- [ ] The toast is announced to screen readers and can be closed with the keyboard.
- [ ] The toast works at phone width.
- [ ] Tests cover the logic that turns an error into a message.
- [ ] `docs/design-brief.md` describes the toast.
- [ ] Full definition of done from `docs/development-rules.md` met.
