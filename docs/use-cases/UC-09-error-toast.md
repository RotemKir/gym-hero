# UC-09: Error toast for server errors

Status: done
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
Settled with the user:
- **Which failures raise a toast.** Every failed request made through the API client, except two kinds. The Workout autosave keeps its "Not saved, retrying" message for a retryable failure and raises no toast for it. A save the server refuses raises the toast, because the draft is dropped. Background polls, such as the sync-runs poll while a sync runs, stay quiet. Failed mutations and failed loads (opening a page, changing a filter) both raise a toast.
- **Inline error lines.** The inline error lines for failed loads are removed, so the toast is the only error signal for a load. The Garmin page keeps the error text of a stored failed sync run, because that is stored data and not a failed request.
- **Wording.** One fixed message per kind of failure. Raw server output is never shown.
  - Network error: "Cannot reach the server. Check that it is running."
  - 5xx: "The server had a problem. Try again."
  - 409 or 412: "This changed elsewhere. Reload the page and try again."
  - Any other 4xx: "The server did not accept the request."
  - Anything else: "Something went wrong. Try again."
- **Duration.** The toast stays until it is closed. It is closed with the close button, a click on that button, or the Escape key.
- **Several errors.** Only one toast shows. A new error replaces the current one. An identical repeated error therefore replaces itself and shows no count.
- **Placement.** Bottom centre on a phone and bottom right on a wide screen.
- **Retry.** No Retry button. The user repeats the action by hand.
- **Save state message.** "Not saved, retrying" stays as it is.
- **Accessibility.** The toast has `role="alert"` and never takes focus. The close button is reachable with Tab and works with Enter and Space. Escape closes the toast.

## Origin
Review finding FR-003: a failed `POST /api/sync` shows nothing. `SyncButton` ignores the mutation error and the Garmin page reads its error only from the latest stored run. The fix should be one toast for every server error, not an error line for Sync alone.

The same finding suggested a "Synced: 2 new, 1 updated" message. It is not part of this use case. It conflicts with the rule in `docs/design-brief.md` that actions give no action message.

## UI
Approved sketch: `UC-09-sketch.html` (git ignores it). The toast is described in `docs/design-brief.md` under "Error toast (UC-09)".
- One panel-style toast with three red rings and the message in `--bad`.
- A red minus close button with red rings, on the right.
- It fades in and out over 0.2 s.
- No schema change.

## Definition of done
- [x] Every failed request from the web app shows the toast, including a failed Sync and a failed load. The Workout autosave and background polls are excluded.
- [x] The inline error lines for failed loads are removed. The stored sync run error on the Garmin page stays.
- [x] The toast text is clear and does not show raw server output.
- [x] The toast is announced to screen readers and can be closed with the keyboard.
- [x] The toast works at phone width.
- [x] Tests cover the logic that turns an error into a message.
- [x] `docs/design-brief.md` describes the toast.
- [x] Full definition of done from `docs/development-rules.md` met.
