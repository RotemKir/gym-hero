# UC-04: Set repetitions or time, and rounds

Status: done

> UC-08 replaced the remove button, the superset edit button and the name buttons with the item menu. See [UC-08](UC-08-reorder-sets-and-supersets.md) and the Item menu section of the design brief. The UI text below is the original design.
Depends on: UC-03

## Actor and goal
As a user, I can edit sets in an activity by adding either repetitions or set time, and a number of rounds.

## Trigger
The user chooses a set of an activity.

## Main flow
1. The user chooses a set.
2. The user adds either repetitions or set time in seconds to it. This is the amount per round.
3. The user adds the number of rounds. For 3×10 the repetitions are 10 and the rounds are 3.

## Edge cases
- A set holds repetitions or time, never both. Entering one clears the other.
- A set may have neither. Clearing the amount field removes it. Clearing the rounds field removes the rounds.
- Repetitions and time are whole numbers of at least 1. Repetitions go up to 100 and time up to 600 seconds.
- Rounds are a whole number from 1 to 20. The default of 3 is UI logic and the database has no default. The sets that already exist have no rounds.
- A set is saved when the user presses Save or Add set in the set popup. There is no save on each change inside the popup. Removing a set still happens at once.
- An exercise needs to be chosen before a set can be added. Add set without one shows "Choose an exercise." in the popup.
- A value outside its range, or a non-numeric one, blocks the save and shows "Repetitions must be a whole number from 1 to 100." (or the matching text for time or rounds) in the popup.
- Creating a new exercise with `Add "name"` in the popup list still saves the exercise at once, as in UC-03, even if the user then cancels.
- Escape, Cancel and a press on the backdrop close the popup and discard the changes.

## Changes to UC-03
- Picking an exercise no longer adds or changes a set at once. The exercise is chosen in the set popup together with the amounts, then saved.
- The exercise field no longer has a caret. It opens the set popup.
- The popup has no Close button, because Cancel does the same.
- The status messages Saved and Removed stay as in UC-03.

## UI
The sketch was temporary and is deleted. The decisions below are the durable record, and `docs/design-brief.md` holds the styles.

### Sets tab
- A set panel holds its number as "#N", the exercise button and the remove button. The number column fits "#99" and the gap to the button is small.
- The exercise button is as wide as its text. It shows the exercise name in the data value colour, then the summary in a smaller muted font on the same baseline. The colours do not change on hover.
- The summary reads "3 rounds x 10 reps" for rounds and repetitions, and "3 rounds x 45 s" for rounds and time. It reads "10 reps" or "45 s" without rounds, and "3 rounds" with rounds only. It is empty when the set has no values.
- The button shows its frame on hover and on keyboard focus, as in UC-03. It has no caret. On a device without hover the frame is always visible.
- Pressing the button opens the set popup for that set. The empty panel at the end has the button "Add a set", which opens the popup in add mode.

### Set popup
- A modal dialog in the panel border style. The title is "Edit set", or "Add a set" in add mode.
- The body has two columns. The left column holds the exercise search field and the scrolling list from UC-03, with the current exercise marked by `>` and `Add "text"` at the end for a new name. Choosing a row only selects it. The popup stays open.
- The right column is 13.5rem wide with a vertical rule on its left. It holds three fields in this order: Rounds, Reps and Time (s). Each label sits on the left of its input. There is no hint text.
- Typing a value in Reps clears Time, and typing a value in Time clears Reps.
- The bottom row holds Cancel and Save, in that order and with the same button style. In add mode Save reads "Add set".
- In add mode Rounds starts at 3 and the other fields are empty.
- An error message sits above the buttons, in the error colour.
- On a phone the columns stack and the fields wrap in a row.
- Keyboard: the search field has focus when the popup opens. Escape closes it. Tab moves through the search, the list, the three fields, Cancel and Save.

## Schema
Approved. One migration adds three columns to `activity_set`. All are nullable `smallint` and none has a default.

| Column | Constraint |
|---|---|
| `repetitions` | nullable, check 1 to 100 |
| `duration_seconds` | nullable, check 1 to 600 |
| `rounds` | nullable, check 1 to 20 |

- A check constraint allows at most one of `repetitions` and `duration_seconds`.
- Existing sets get `NULL` in all three columns.
- `rounds` is nullable because UC-07 clears the rounds of a set when its superset gets rounds.
- The ranges are also validated in Zod and the service.

> **Replaced by [decision 0006](../decisions/0006-activity-data-model-and-api.md).** The set and superset endpoints below became `GET` and `PUT /api/activities/:id/workout`. The behaviour is unchanged. This section keeps the original design for the record.

- `GET` returns `repetitions`, `durationSeconds` and `rounds` on each set, each `null` when empty.
- `POST` takes `exerciseId` and the optional `repetitions`, `durationSeconds` and `rounds`. The popup prefills rounds with 3 and sends whatever the fields hold.
- `PATCH` takes any of `exerciseId`, `repetitions`, `durationSeconds` and `rounds`, with `null` to clear a value. The popup sends all four.
- `POST` and `PATCH` answer 400 for a value out of range or for a body that sets both `repetitions` and `durationSeconds`.

## Definition of done
- [x] A set can have repetitions.
- [x] A set can have set time in seconds.
- [x] A set can have a number of rounds.
- [x] Full definition of done from `docs/development-rules.md` met.

## Changed in UC-10
The workout layout changed in UC-10. "Add a set" is a button at the top left of the workout panel and stays in view while the list scrolls. There is no empty panel at the end. A set reads "Set #N - name" and a superset reads "Superset #N", with no number column. A run of plain sets shares one panel, and a superset is one panel with a header band. The text sits on the bottom edge of the row buttons. `docs/design-brief.md` holds the styles. This overrides the older layout lines above.
