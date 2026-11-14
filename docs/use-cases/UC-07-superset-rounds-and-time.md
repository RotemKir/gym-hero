# UC-07: Superset rounds and time

Status: done

> UC-08 replaced the remove button, the superset edit button and the name buttons with the item menu. See [UC-08](UC-08-reorder-sets-and-supersets.md) and the Item menu section of the design brief. The UI text below is the original design.
Depends on: UC-04, UC-06

## Actor and goal
As a user, I can edit supersets by adding the number of rounds and a time.

## Trigger
The user chooses a superset.

## Main flow
1. The user chooses a superset.
2. The user adds the number of rounds to it. When rounds are entered, the rounds on the sets inside are cleared.
3. The user adds time to it. The time is for the whole block. When it is entered, the time on the sets inside is cleared.
4. The reps or time per round stay on each set inside the superset, unless cleared by step 3.

## Edge cases
- Superset time is in whole seconds, from 1 to 600, the same as set time. The UI may show it as m:ss.
- Superset rounds are a whole number from 1 to 20. The default of 3 is UI logic and the database has no default.
- A superset may have rounds, time, both or neither. Clearing a field removes the value.
- Entering rounds on a superset clears the rounds of every set inside it. Entering time clears the time of every set inside it. Reps stay on the sets. A cleared value is gone and does not come back when the superset value is removed.
- When a set joins a superset that has rounds or time, the set's own rounds or time is cleared to match. This happens on confirm, in the same transaction.
- While a superset has rounds, the Rounds field in the popup of a set inside it is disabled. While it has time, the Time field is disabled. A short hint says why.
- A set that has a time cannot hold reps, so a superset time does not conflict with reps. A set with reps stays valid inside a superset with time.
- Ungrouping deletes the superset together with its rounds and time. The sets become plain sets with no rounds or time, as they were left.
- Taking a set out of a superset in edit mode leaves its cleared values empty.

## Changes to earlier use cases
- **UC-04 summary:** a set with no values no longer has an empty summary. Its button shows the muted text "Enter set data".
- **UC-04 set popup:** a set inside a superset that has rounds or time shows that value in a locked field. See the UI section.
- **UC-06 header:** the empty summary slot after "Superset" is filled, and the text is now a button that opens the superset popup.

## UI
The approved sketch is `docs/use-cases/UC-07-sketch.html`. Git ignores it and the build session deletes it at cleanup. `docs/design-brief.md` holds the styles.

### Superset header
- The text "Superset" and its summary are one button. It reads as plain text until hover or keyboard focus, when its frame appears, as on the exercise button of a set. On a device without hover the frame is always visible.
- A running number "#1", "#2" and so on stands before the text. It counts supersets only, separately from the set numbers, and sits in the same column as the set numbers so the text lines up with the exercise names below.
- In edit mode the text and the summary stay, as plain text, until the superset is saved or the edit is cancelled.
- The summary uses the same format as a set: "3 rounds x 360 s", "360 s" or "3 rounds". The time is for the whole block, so it is not per round.
- A superset with neither value shows the muted text "Enter superset data".
- Pressing the button opens the superset popup.

### Superset popup
- A modal dialog in the picker dialog style, 30rem wide at most. The title is "Edit superset".
- Two fields sit side by side in one row: Rounds and Time (s). The row wraps on a phone. Each label sits on the left of its input.
- The popup shows the current values. A superset with no rounds shows the default of 3 in the Rounds field, and the user can clear it. Time starts empty unless the superset has time.
- An error message sits above the buttons, in the error colour. Rounds must be a whole number from 1 to 20. Time must be a whole number from 1 to 600.
- The bottom row holds Cancel and Save. Save applies the values and the clearing at once. Escape, Cancel and a press on the backdrop discard the changes.
- Keyboard: Rounds has focus when the popup opens. Enter in a field saves. Tab moves through Rounds, Time, Cancel and Save.

### Set popup, locked field
- When the set is inside a superset that has rounds, the Rounds field is disabled and shows the superset's rounds. The same holds for Time and the superset's time.
- A note, "Set by the superset", sits to the right of the locked input in `--muted`. The input has `aria-describedby` for the note.
- The popup is wider to make room, 60rem at most, and its fields column is as wide as its content.
- A locked value is never sent. The save leaves the set's own rounds or time empty.

## API
> **Replaced by [decision 0006](../decisions/0006-activity-data-model-and-api.md).** The set and superset endpoints below became `GET` and `PUT /api/activities/:id/workout`. The behaviour is unchanged. This section keeps the original design for the record.

Approved. The sets and supersets are separate calls, and a single full-model activity endpoint was considered and left out of this use case.

- `GET /api/activities/:id/sets` stays as in UC-04 and UC-06. It returns set data only, including `supersetId`.
- `GET /api/activities/:id/supersets` is new. It returns the supersets of the activity, each with `id`, `rounds` and `durationSeconds`, each `null` when empty. It answers 404 for an unknown activity.
- The web page fetches both lists and joins them by `supersetId`. The sets response never carries superset data.
- `PATCH /api/activities/:id/supersets/:supersetId` takes `rounds` and `durationSeconds`, with `null` to clear. It answers 400 for a value out of range and 404 for an unknown superset. Entering rounds clears the rounds of its sets, and entering time clears their time, in one transaction.
- The create and replace calls of UC-06 clear the rounds or time of a joining set when its superset has that value.

## Schema
Approved.
One migration adds two columns to `activity_superset`. Both are nullable `smallint` with no default.

| Column | Constraint |
|---|---|
| `rounds` | nullable, check 1 to 20 |
| `duration_seconds` | nullable, check 1 to 600 |

- Existing supersets get `NULL` in both columns.
- There is no check between the two columns, because a superset may hold both.
- The clearing rules live in the service, not the database.

## Definition of done
- [x] I can add rounds to a superset.
- [x] I can add time to a superset.
- [x] Entering rounds on a superset clears the rounds on its sets.
- [x] Entering time on a superset clears the time on its sets.
- [x] The superset data is stored separately from its sets' data.
- [x] Full definition of done from `docs/development-rules.md` met.

## Changed in UC-10
The workout layout changed in UC-10. "Add a set" is a button at the top left of the workout panel and stays in view while the list scrolls. There is no empty panel at the end. A set reads "Set #N - name" and a superset reads "Superset #N", with no number column. A run of plain sets shares one panel, and a superset is one panel with a header band. The text sits on the bottom edge of the row buttons. `docs/design-brief.md` holds the styles. This overrides the older layout lines above.
