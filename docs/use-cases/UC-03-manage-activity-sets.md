# UC-03: Manage activity sets

Status: done

> UC-08 replaced the remove button, the superset edit button and the name buttons with the item menu. See [UC-08](UC-08-reorder-sets-and-supersets.md) and the Item menu section of the design brief. The UI text below is the original design.
Depends on: UC-01, UC-02

## Terms
- **Exercise:** a name from the exercise list, like "Squat".
- **Set:** one entry of an exercise in an activity, with its reps or time, rounds and weight. For example 3×10 squats at 20 kg is a single set.

## Actor and goal
As a user, I can manage the sets of an activity.

## Trigger
The user chooses a strength activity.

## Main flow
1. The user chooses a strength activity.
2. The user adds, removes or updates sets of that activity.
3. For now a set has only an exercise name, picked from a popup list.
4. If the exercise does not exist yet, the user can add it as a new name.

## Edge cases
- Only strength activities can have sets for now. Other activity types show no set controls.
- An exercise name is unique without regard to case. The name is trimmed and inner runs of spaces collapse to one. Adding a name that already exists selects the existing exercise instead of failing.
- Exercises cannot be removed or renamed in this use case. The list only grows. A later use case can add that.
- The same exercise can appear in several sets of one activity.
- A set holds only its exercise for now. Sets keep the order in which they were added.
- Removing a set does not ask for confirmation.
- Each add, change or remove saves at once. There is no Save button.

## Decisions
- Sets are edited on the activity details page. That page gets two tabs: Details, with the general fields and the heart-rate zones, and Sets. The Sets tab shows only for strength activities.
- The exercise is chosen in a popup with a search field and the full scrolling list, because there can be dozens of exercises. An inline dropdown felt wrong, and a popup suits a phone better.
- A set is added by picking an exercise in an empty panel that is always last. There is no separate add row or Add set button. This saves a step per set.
- The tab is local to the page and is not in the URL. The page opens on Details, and Previous and Next return to Details.
- Exercises are created when the user presses Add next to the search field (changed in UC-10). The new exercise is saved at once, even if the user then does not add a set.
- There is no limit on the number of sets. An exercise name is at most 60 characters.

## UI
The approved sketch is `docs/use-cases/UC-03-sketch.html`. Git ignores it, and it is deleted in the cleanup step. The decisions below are the durable record.

### Activity details page
- The panel fills the page height. The title row stays in place, and only the content under it scrolls. This applies to both tabs.
- The title row holds the panel title, a vertical divider and the tabs, in that order. The divider and the tabs are hidden for activities that are not strength, and the page looks as it did in UC-02.
- The tabs are Details and Sets, with an underline under the current one. The Sets tab shows the number of sets, such as "Sets (4)", and no number when there are none. (Decision 0006 renamed the tab to "Workout" and removed the number.)
- The tabs follow the ARIA tab pattern. Left and Right move between them.
- The Details tab holds the fields and the heart-rate zones from UC-02, unchanged.

### Sets tab
- Sets stack vertically in the order added, each in its own panel. Only this list scrolls, and the title row stays in place.
- A panel holds its number as "#N", the exercise and a remove button.
- The exercise in a set looks like plain text in the data value colour. The frame and the caret appear on hover and on keyboard focus. On a device without hover they are always visible.
- The remove button is a square button with a red pixel minus. It has the accessible name "Remove set N". It removes at once.
- The last panel is always an empty one for the next set. It has the next number and a tinted face. Its exercise field always shows the frame and the caret, and reads "Add a set". It has no remove button.
- Picking an exercise in the empty panel adds the set at once. The empty panel then moves down, and the list scrolls to keep it in view. There is no Add set button.
- A short status message sits in the empty panel. It reads Saved, Removed, Exercise added or Exercise added, set saved, and fades after about two seconds. (Decision 0006 replaced these with the save status Saving..., Saved and "Not saved, retrying" in the tab row.)
- Loading shows "Loading..." and a failed request shows an error message in place of the list. A failed save shows its error under the list.

### Exercise picker
- In a set row the exercise name opens a popup. In the empty panel a normal "Add a set" button opens the popup in add mode.
- The popup is a modal dialog titled "Choose an exercise", with a Close button. The page behind it is inert. It has a search field and the list of all exercises, A to Z, which scrolls.
- The search field has focus when the popup opens. The list is already full, so no typing is needed.
- Typing filters the names that contain the text, without regard to case. An exact match comes first.
- When no name matches exactly, the Add button next to the search field is enabled. Pressing it creates the exercise (changed in UC-10).
- The current name has a `>` before it. The row under the mouse or the arrow keys is highlighted.
- Arrow keys move through the rows and wrap around. Enter picks the highlighted row. Escape, Close and a press on the backdrop close the popup without a change.
- When the popup closes, focus returns to the exercise field.
- In a set's row, picking a name changes that set at once. In the empty panel, picking a name adds a set.

## API
> **Replaced by [decision 0006](../decisions/0006-activity-data-model-and-api.md).** The set and superset endpoints below became `GET` and `PUT /api/activities/:id/workout`. The behaviour is unchanged. This section keeps the original design for the record. The exercise endpoints stay.

- `GET /api/exercises` returns all exercises sorted by name.
- `POST /api/exercises` takes a `name`. It returns the existing exercise when the name matches one without regard to case (status 200), and creates a new one otherwise (status 201). The name is trimmed and inner spaces collapse. An empty name or one over 60 characters is rejected with 400.
- `GET /api/activities/:id/sets` returns the sets in the order added, each with its id and its exercise id and name. It answers 404 for an unknown activity.
- `POST /api/activities/:id/sets` takes an `exerciseId` and returns the new set with 201. It answers 404 for an unknown activity or exercise, and 422 when the activity is not strength.
- `PATCH /api/activities/:id/sets/:setId` takes an `exerciseId` and returns the updated set. It answers 404 for an unknown set or exercise.
- `DELETE /api/activities/:id/sets/:setId` answers 204, and 404 for an unknown set.

## Schema
Approved. Two new tables, added by one migration. The table is `activity_set` because `set` is a reserved word in SQL. Everywhere else the term stays "set".

**`exercise`**

| Column | Type | Constraint |
|---|---|---|
| `id` | uuid | PK, `gen_random_uuid()` |
| `name` | text | not null. The display name after trimming and collapsing spaces. |
| `name_key` | text | not null, unique. The lower-cased name, which enforces the case-insensitive rule. |
| `created_at` | timestamptz | not null, default `now()` |

**`activity_set`**

| Column | Type | Constraint |
|---|---|---|
| `id` | uuid | PK, `gen_random_uuid()` |
| `activity_id` | uuid | not null, FK to `activity.id`, on delete cascade |
| `exercise_id` | uuid | not null, FK to `exercise.id`, on delete restrict |

There is an index on `exercise_id`.

- There is no order column. Sets are listed by `created_at`, then `id`. UC-08 designs the ordering of sets and supersets, so UC-03 stores none.
- Decision 0006 later added `activity_set.position` for the order. Migration 0009 then dropped `activity_set.created_at`.
- Only strength activities can have sets. The service checks that `activity.type` is `strength_training`. The database does not.
- Later use cases add the columns they need, such as reps, rounds and weight (UC-04, UC-05) and the superset link (UC-06).

## Definition of done
- [x] I can edit a strength activity by adding sets.
- [x] I can remove and update sets.
- [x] I can add a new exercise name when it does not exist.
- [x] Activities of other types cannot get sets.
- [x] Full definition of done from `docs/development-rules.md` met.

## Changed in UC-10
The workout layout changed in UC-10. "Add a set" is a button at the top left of the workout panel and stays in view while the list scrolls. There is no empty panel at the end. A set reads "Set #N - name" and a superset reads "Superset #N", with no number column. A run of plain sets shares one panel, and a superset is one panel with a header band. The text sits on the bottom edge of the row buttons. `docs/design-brief.md` holds the styles. This overrides the older layout lines above.
