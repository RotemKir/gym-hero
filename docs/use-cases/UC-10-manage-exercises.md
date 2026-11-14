# UC-10: Manage exercises

Status: done
Depends on: UC-03

## Actor and goal
As a user, I want an Exercises page where I can find an exercise, add one, rename one and remove one. Each exercise has its own page, which will later also hold its charts.

## Trigger
The user opens the Exercises page from the navigation.

## Main flow
1. The user opens the Exercises page. It lists all exercises, A to Z, with the number of sets that use each one.
2. The user types in the search field to narrow the list.
3. The user adds an exercise by typing its name in the search field and pressing Add. The new exercise's page opens.
4. The user opens an exercise by selecting its row.
5. On the exercise page the user renames the exercise and saves the new name.
6. On the exercise page the user removes the exercise after confirming.
7. The user returns to the list with Back.

## Edge cases
- **Rename to an existing name.** Blocked. The field shows "That name already exists." and Save stays disabled. Names are compared without regard to case, as in UC-03. A rename that only changes the case of the same exercise is allowed.
- **Remove an exercise that sets use.** Blocked. The Remove button is disabled and the page shows no note. If the server still receives the request, it answers 409 and the error toast from UC-09 shows its fixed 409 message.
- **Confirmation.** Removing an unused exercise asks first in a dialog: `Remove "<name>"? This cannot be undone.` with Cancel and Remove. This is the only confirmation in the app. The "no confirmation" rule applies to editing workouts.
- **Name rules.** The same as UC-03. The name is trimmed, inner spaces are collapsed, and it has at most 60 characters. An empty name cannot be saved.
- **Add button.** It is enabled only when the search field holds a name and no exercise has that name, ignoring case. Pressing Enter in the search field does the same.
- **Where the page lives.** A new navigation entry called Exercises. The list is at `/exercises` and an exercise page at `/exercises/:id`. There is no Settings page. Other settings, such as the Garmin configuration, are not part of this use case.
- **States.** The list shows "Loading..." while it loads. With no exercises it shows "No exercises yet. Add the first one." When the search matches nothing the table is empty and Add is enabled. A failed request shows the error toast.
- **Charts.** The exercise page has a Charts panel. For now it holds a placeholder text. UC-11 and UC-12 fill it. A rename shows the new name everywhere, because sets point at the exercise by id. A used exercise cannot be removed, so a chart never loses its exercise.
- **Open page of a missing exercise.** If `/exercises/:id` names an exercise that does not exist, the page shows the error toast and returns to the list.

## UI
`docs/design-brief.md` holds the styles and the decisions below are the durable record.

**List page**
- The page is one panel. The title is "Exercises".
- Below it is a search field with the Add button on its right. The field uses the input frame and the button is a normal button.
- Below that is a table with a sticky header and a themed scrollbar. The columns are Name and Sets. The Sets column is right-aligned and shows the number of sets that use the exercise, including 0.
- The whole row is the target. Hover gives a `--panel-2` face, and keyboard focus shows a 3px `--accent` bar at the top and bottom of the row. Enter or Space opens the exercise. Up and Down move between rows.

**Exercise page**
- The title bar shows Back, `<- Back`, to the left of Sync. It returns to the list.
- The first panel has a title row with the red minus icon button first, then the exercise name. The icon is the Remove button. It has the name "Remove exercise" and is disabled while sets use the exercise.
- Under the title row a `Name:` label, the name input and a green check icon button, named "Save name". The check is enabled only when the name is valid and differs from the saved name. Enter also saves and Escape restores the saved name.
- Under it a line `Used in:` with "No sets", "1 set" or "N sets".
- The second panel is titled "Charts" and holds a dashed placeholder, "Charts for this exercise will appear here (UC-11 and UC-12)."
- Under 700px the label sits above the field. The table and the panels fill the width.

**Set popup alignment.** The exercise picker in the set popup (UC-03, UC-04) follows the same design.
- The `Add "text"` row under the search is replaced by an Add button next to the search field. It is enabled only when the exercise is not found, which is the same rule as on the Exercises page. Pressing it adds the exercise and selects it in the popup.
- The field labels in the popup (Rounds:, Reps:, Time (s):, Weight (kg): and Weights:, each with a colon) use the same label font size as the `Name:` label on the exercise page. This is `--text-data` at 24px, in `--data-label-color`. The label slot is wide enough for the longest label. Each label is centred vertically on its input.
- The "Set by the superset" note to the right of a locked field (UC-07) is removed. A field that takes its value from the superset stays disabled and still shows that value, but nothing explains it. The `set-field-note` class is removed with it.
- `docs/design-brief.md` is updated for all of this, including the "Locked field" entry in the Supersets section.

**Workout page changes made during acceptance**
- "Add a set" moves to the top left of the workout panel and stays in view while the list scrolls. The empty panel at the end is removed.
- The `#N` column is removed. Rows read "Set #N - name" and "Superset #N". The text sits on the bottom edge of the row buttons.
- A run of plain sets shares one panel, and a superset is one panel with a header band. Rows are separated by a rule line.
- On the Activities page the type dropdown and its chips move to the row of Reset filters, without the Type label, and the date labels read `From:` and `To:`.
- The activity details title lines up with the Activities and Exercises titles.
- The popup labels in the superset popup also end with a colon.

## Schema
No change. `activity_set.exercise_id` already references `exercise.id` with `on delete restrict`, so the database also refuses to remove a used exercise.

## API
- `GET /api/exercises` returns each exercise with a `setCount`.
- `GET /api/exercises/:id` is new. It returns one exercise with its `setCount`, or 404.
- `POST /api/exercises` exists. It returns the created exercise with 201, so the page can open it. A name that already exists answers 409. It used to answer 200 with the existing exercise.
- `PATCH /api/exercises/:id` with `{ name }` is new. It applies the UC-03 name rules. A name used by another exercise answers 409 and an unknown id answers 404.
- `DELETE /api/exercises/:id` is new. It answers 409 when sets use the exercise and 404 for an unknown id.
- All of them are added to the OpenAPI document.

## Definition of done
- [x] I can open the Exercises page from the navigation. It lists all exercises, A to Z, with the set count of each.
- [x] I can search the list by name.
- [x] I can add an exercise from the search field. The button is disabled when the name is empty or exists, and the new exercise's page opens.
- [x] I can open an exercise from its row, with mouse or keyboard, and return with Back.
- [x] I can rename an exercise. A name that exists is refused, and sets that use it show the new name.
- [x] I can remove an unused exercise after confirming. Remove is disabled for an exercise that sets use, and the server refuses it with 409. Both are tested.
- [x] The loading, empty and no-match states are shown, and a failed request shows the error toast.
- [x] The exercise page has a Charts panel with the placeholder.
- [x] In the set popup the picker has an Add button, enabled only when the exercise is not found, the field labels use the new label size and end with a colon and are centred on their inputs, and the "Set by the superset" note is gone.
- [x] The page works at phone width and with the keyboard.
- [x] Full definition of done from `docs/development-rules.md` met.
