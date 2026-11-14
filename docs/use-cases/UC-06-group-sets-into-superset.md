# UC-06: Group sets into a superset

Status: done

> UC-08 replaced the remove button, the superset edit button and the name buttons with the item menu. See [UC-08](UC-08-reorder-sets-and-supersets.md) and the Item menu section of the design brief. The UI text below is the original design.
Depends on: UC-03

## Terms
- **Superset:** a group of two or more sets of one activity, done back to back as a block. See `docs/terminology.md`.
- **Edit mode:** the state of a superset panel while the user chooses which sets it holds. A new superset is made in edit mode, and an existing one is reopened in it.

## Actor and goal
As a user, I can group sets of an activity into a superset.

## Trigger
The user selects sets of an activity.

## Main flow
1. The user ticks the checkbox of a set on the Sets tab. A superset panel in edit mode opens around it.
2. The user ticks the checkboxes of the sets next to it, so the panel holds two or more sets.
3. The user presses the green confirm button. The sets become a superset.
4. Later the user can reopen the superset in edit mode with its edit button, to add sets or take sets out.
5. Later the user can ungroup a superset.

## Edge cases
- Confirming needs two or more sets in the panel. With fewer, the confirm button is disabled.
- Only sets that sit next to each other in the list can be in one superset, so no set moves when a superset is made. The end sets of the panel can be unticked, and the sets just above and below it can be ticked. Checkboxes in the middle and further away are disabled.
- A set belongs to at most one superset. A plain set has a checkbox. A set that is in a superset has none, and the user ungroups or edits that superset first.
- Cancelling edit mode of a new superset clears the selection. Cancelling edit mode of an existing superset puts it back as it was.
- Confirming edit mode of an existing superset saves the new set of sets. Sets that were taken out become plain sets.
- Removing a set that is in a superset leaves the superset in place while two or more sets remain. When only one set would remain, the superset is dissolved and that set becomes a plain set.
- Ungrouping acts at once with no confirmation, like removing a set. Its sets stay and become plain sets.
- Each confirm, ungroup and remove saves at once. There is no Save button. The selection itself is only on the page and is not saved.
- Sets of one activity only. Other activities are never mixed in.
- The superset has no name or number. Its header reads "Superset".
- Rounds and time of a superset are not part of this use case. UC-07 adds them.

## Decisions
- **Selection:** a checkbox on each plain set. There is no separate Group bar. The superset panel in edit mode is the group control, so the buttons sit where the sets will end up.
- **Edit mode panel:** the panel opens at the place of the first ticked set. It wraps the ticked sets, which stay in their order. It has the regular panel border and a `--panel-2` face.
- **Header buttons:** the header has two buttons on the left, then the text "Superset". In edit mode they are a red minus that cancels and a green check that confirms. On a finished superset they are a red minus that ungroups and a three-dot button that reopens edit mode.
- **Buttons on the left:** the remove button of a set moves to the left of the row. The ungroup button lines up with the remove buttons of the sets inside its superset.
- **Alignment:** a plain set's buttons sit where they will be inside a superset, so nothing jumps sideways when a set is ticked.
- **Same size:** the checkbox and the icon buttons are one size, 2.25rem.
- **Superset text:** the word "Superset" is plain text with an empty slot after it for a summary. UC-07 fills the slot, for example with "3 rounds x 360 s", and makes the text open the superset popup.
- **Icons:** the remove, cancel and ungroup buttons use the red pixel minus. The confirm button uses a green pixel check. The edit button uses three pixel dots. The sketch tried a pencil, a gear and sliders, and the dots read best at this size.
- **Green:** the check is `#2e9e5e`. The palette green `--good` looked almost black on the pale panel, so the check gets its own token.

## UI
The sketch was temporary and is deleted. The decisions below are the durable record.

### Sets tab
- The tab keeps the UC-03 layout. The title row stays in place and only the list scrolls.
- A plain set's row, from the left: the remove button, the checkbox, "#N", the exercise button.
- A ticked set has a `--line-light` face. It sits inside the edit mode panel.
- The empty panel at the end has no checkbox and no remove button. Its number lines up with the sets above.
- A set inside a superset has a remove button, a disabled checkbox, "#N" and the exercise button.
- The status message in the empty panel reads Saved, Grouped, Ungrouped, Removed or "Removed, superset dissolved". It fades after about two seconds. (Decision 0006 replaced these with the save status in the tab row. See UC-03.)

### Checkbox
- A small keycap, 2.25rem wide, styled like a button with a frame, a face and a lip. It has no tick.
- Hover turns the face `--panel-2`. Checked shows the green check of the confirm button.
- Keyboard focus turns the outer ring `--input-focus-ring-color`. A disabled box is 35% opaque with `cursor: not-allowed`.
- The accessible name is "Select set N".

### Superset panel
- The panel holds a header and the sets in a column, with 0.6rem between them.
- The header's buttons line up with the remove buttons of the sets inside. The header text sits after them.
- **Confirm button:** green check, accessible name and tooltip "Group the selected sets". On an existing superset the name is "Save superset". It is disabled until the panel holds two or more sets.
- **Cancel button:** red minus, name and tooltip "Cancel grouping". On an existing superset the name is "Cancel editing".
- **Ungroup button:** red minus, name and tooltip "Ungroup superset".
- **Edit button:** three dots, name and tooltip "Edit superset".
- On a phone the header wraps with the rest of the row.

### Keyboard
- Tab reaches each remove button, checkbox, header button and exercise button in reading order.
- Space ticks a checkbox. Enter or Space activates a button.
- After a tick, focus stays on that checkbox when it is still enabled.

## API
> **Replaced by [decision 0006](../decisions/0006-activity-data-model-and-api.md).** The set and superset endpoints below became `GET` and `PUT /api/activities/:id/workout`. The behaviour is unchanged. This section keeps the original design for the record.

- `GET /api/activities/:id/sets` also returns `supersetId` on each set, or null for a plain set.
- `POST /api/activities/:id/supersets` takes `setIds`, a list of two or more set ids. It returns the new superset with its id and set ids, with 201. It answers 404 for an unknown activity or set, and 422 when a set belongs to another activity, a set is already in a superset, the sets are not next to each other or fewer than two are given.
- `PUT /api/activities/:id/supersets/:supersetId` takes `setIds` and replaces the sets of the superset. It follows the same rules as the create call, and 404 for an unknown superset. It answers 422 when fewer than two sets are given. The client ungroups instead of sending fewer.
- `DELETE /api/activities/:id/supersets/:supersetId` ungroups. It answers 204, and 404 for an unknown superset.
- `DELETE /api/activities/:id/sets/:setId` (UC-03) also dissolves the superset of the set when only one set would remain.
- Adjacency is judged on the list order of UC-03, which is `created_at` and then `id`.

## Schema
Approved. One new table and one new column, added by one migration. The table is `activity_superset`, which matches `activity_set`.

**`activity_superset`**

| Column | Type | Constraint |
|---|---|---|
| `id` | uuid | PK, `gen_random_uuid()` |
| `activity_id` | uuid | not null, FK to `activity.id`, on delete cascade |

**`activity_set`** gets one column:

| Column | Type | Constraint |
|---|---|---|
| `superset_id` | uuid | nullable, FK to `activity_superset.id`, on delete set null, indexed |

- Ungrouping deletes the `activity_superset` row. The `set null` returns its sets to plain sets.
- UC-07 adds rounds and time to `activity_superset`. UC-06 adds none.
- The service checks the rules, not the database. All sets belong to the same activity, they are adjacent, none is in another superset, and a superset left with one set is dissolved. These steps run in one transaction.
- There is no order column. A superset shows at the place of its earliest set. UC-08 designs ordering.
- Decision 0006 later added `activity_set.position` for the order.

## Definition of done
- [x] I can group two or more sets into a superset.
- [x] I can reopen a superset in edit mode to add or take out sets.
- [x] I can ungroup a superset.
- [x] Removing a set from a two-set superset dissolves the superset.
- [x] Sets that are not next to each other cannot be grouped.
- [x] Full definition of done from `docs/development-rules.md` met.

## Changed in UC-10
The workout layout changed in UC-10. "Add a set" is a button at the top left of the workout panel and stays in view while the list scrolls. There is no empty panel at the end. A set reads "Set #N - name" and a superset reads "Superset #N", with no number column. A run of plain sets shares one panel, and a superset is one panel with a header band. The text sits on the bottom edge of the row buttons. `docs/design-brief.md` holds the styles. This overrides the older layout lines above.
