# UC-08: Reorder sets and supersets

Status: done
Depends on: UC-06 and the workout API refactor of [decision 0006](../decisions/0006-activity-data-model-and-api.md)

## Actor and goal
As a user, I can rearrange the order of sets and supersets.

## Trigger
The user views the Workout tab of an activity.

## Main flow
1. The user opens the menu of a set or a superset.
2. The user chooses Move up or Move down.

## Terms
- **Item:** a plain set or a whole superset. The list of an activity is a list of items.
- **Item menu:** the dropdown menu that every set and every superset header has. It replaces the remove button, the superset's edit button and the name buttons of UC-03 to UC-07.

## Edge cases
- Moving a plain set up or down swaps it with the neighbouring plain set. When that neighbour is a superset, the set joins it. Moving down it becomes the first set of that superset, and moving up it becomes the last. It gives up the values the superset holds (rounds or time), as in UC-06.
- Moving a superset up or down swaps it with the neighbouring item as a block. Its sets keep their order and stay together. A superset moves past a plain set or past a whole other superset.
- Every set inside a superset has its own menu. Moving it swaps it with the neighbouring set of that superset.
- Moving the first set of a superset up, or the last set down, takes it out of the superset. It becomes a plain set right above or below the superset. When another superset is right there, it joins that one in the same move. When only one set would remain, the superset is dissolved and that set becomes a plain set too, as in UC-06.
- A set that leaves a superset keeps its own values. Values the superset cleared in UC-07 stay empty.
- Move up is disabled on the first item. Move down is disabled on the last item. A set inside a superset is never disabled, because it can always leave the superset.
- The set numbers "#N" and the superset numbers follow the new order.
- Each move shows at once and saves in the background, as decision 0006 describes. There is no Save button.
- While sets are selected or a superset is in edit mode (UC-06), the menu buttons are disabled, so the selection cannot be reordered under the user.
- The order is stored. Reloading the page shows the same order.

## Decisions
- **One menu, fewer buttons:** each set and each superset header has one menu button. It replaces the remove button, the up and down buttons and the superset's edit button.
- **Edit actions in the menu:** the set name and the "Superset" title are plain text and no longer buttons. Edit set opens the set popup (UC-04). Edit superset opens the rounds and time popup (UC-07). Change sets opens superset edit mode (UC-06).
- **Placement:** the menu button sits on the left of the row, where the remove button was. The empty panel at the end keeps a blank slot there.
- **Arrow shape:** Move up and Move down use a chevron. The menu button itself uses a filled down-pointing triangle.
- **Immediate actions:** Remove set and Ungroup superset act at once with no confirmation, as before.

## UI
The approved sketch is `docs/use-cases/UC-08-sketch.html`. It is temporary. The decisions below and in `docs/design-brief.md` are the durable record.

### Menu button
- A square 2.25rem icon button with a filled down-pointing triangle in `--accent-d`.
- The accessible name and tooltip are "Actions for set N" and "Actions for superset N". It has `aria-haspopup="menu"` and `aria-expanded` while open.

### Menu
- A popup in the panel border style, at least 15rem wide, under the button. It opens upward when there is no room below.
- The popup is a sibling of the rows, because the clip-path of a row would cut it off.
- A set menu has Edit set, Move up, Move down and Remove set.
- A superset menu has Edit superset, Change sets, Move up, Move down and Ungroup superset.
- Each item has an icon in a 1.5rem slot, then the label in `--text-data`. Edit items use the pixel dots in `--accent-d`. Change sets uses a pixel plus in `--accent-d`. Move items use the chevron in `--accent-d`. Remove and Ungroup use the red minus.
- Hover and keyboard focus give an item a `--panel-2` face. Focus also shows a 3px `--accent` inset ring.
- A disabled item is 40% opaque with `cursor: not-allowed`.

### Edit mode of a superset
- The header shows the red cancel minus and the green confirm check where the menu button was, as in UC-06. The menu buttons of the sets are disabled, so nothing shifts.
- Every set shows its select checkbox. Ticked sets have a `--line-light` face.
- Only the first and last ticked sets can be unticked. Only a plain set next to the panel can be ticked. All other boxes are disabled.

### Keyboard
- Tab reaches each menu button. Enter or Space opens the menu and focuses the first enabled item.
- Up and Down arrows move between enabled items. Enter or Space activates an item.
- Escape or Tab closes the menu and puts focus back on the menu button.
- After a move, focus stays on the menu button of the moved item at its new place.
- After Remove or Ungroup, focus goes to the page as it does today.

## API and schema
Settled by [decision 0006](../decisions/0006-activity-data-model-and-api.md), so this use case adds no endpoint and no migration.
- The order is the order of the items in the workout document. A move is a change function in `shared/` (`moveItem` or `moveSet`), followed by the `PUT` of the whole workout.
- The order is stored in `activity_set.position`, added by the workout API refactor. A superset shows at the place of its first set.

## Definition of done
- [x] The order of sets and supersets can be rearranged with Move up and Move down in the item menu.
- [x] The new order is kept after reloading the page.
- [x] The item menu replaces the remove button, the superset edit button and the name buttons, and every action they had still works.
- [x] Full definition of done from `docs/development-rules.md` met.

## Changed in UC-10
The workout layout changed in UC-10. "Add a set" is a button at the top left of the workout panel and stays in view while the list scrolls. There is no empty panel at the end. A set reads "Set #N - name" and a superset reads "Superset #N", with no number column. A run of plain sets shares one panel, and a superset is one panel with a header band. The text sits on the bottom edge of the row buttons. `docs/design-brief.md` holds the styles. This overrides the older layout lines above.
