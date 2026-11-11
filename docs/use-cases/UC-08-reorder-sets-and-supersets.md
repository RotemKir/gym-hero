# UC-08: Reorder sets and supersets

Status: in progress
Depends on: UC-06 and the workout API refactor of [decision 0006](../decisions/0006-activity-data-model-and-api.md)

## Actor and goal
As a user, I can rearrange the order of sets and supersets.

## Trigger
The user views the Workout tab of an activity.

## Main flow
1. The user chooses a set or a superset.
2. The user moves it up or down with arrow buttons.

## Terms
- **Item:** a plain set or a whole superset. The list of an activity is a list of items.

## Edge cases
- Every plain set and every superset header has an up and a down button. Up on the first item and down on the last item are disabled.
- Moving a plain set up or down swaps it with the neighbouring item. When that neighbour is a superset, the set jumps over the whole superset and never lands inside it.
- Moving a superset up or down swaps it with the neighbouring item as a block. Its sets keep their order and stay together. A superset moves past a plain set or past a whole other superset.
- Every set inside a superset has its own up and down buttons. Moving it swaps it with the neighbouring set of that superset.
- Moving the first set of a superset up, or the last set down, takes it out of the superset. It becomes a plain set right above or below the superset. When only one set would remain, the superset is dissolved and that set becomes a plain set too, as in UC-06.
- A set that leaves a superset keeps its own values. Values the superset cleared in UC-07 stay empty.
- The set numbers "#N" and the superset numbers follow the new order.
- Each move shows at once and saves in the background, as decision 0006 describes. There is no Save button, and the arrows stay enabled while a save runs.
- Keyboard focus stays on the arrow that was pressed, now at the item's new place. When that arrow becomes disabled, focus moves to the other arrow of the item.
- While a superset is in edit mode (UC-06), the arrows are disabled so the selection cannot be reordered under the user.
- The order is stored. Reloading the page shows the same order.

## API and schema
Settled by [decision 0006](../decisions/0006-activity-data-model-and-api.md), so this use case adds no endpoint and no migration.
- The order is the order of the items in the workout document. A move is a change function in `shared/` (`moveItem` or `moveSet`), followed by the `PUT` of the whole workout.
- The order is stored in `activity_set.position`, added by the workout API refactor. A superset shows at the place of its first set.

## Definition of done
- [ ] The order of sets and supersets can be rearranged with up and down arrows.
- [ ] The new order is kept after reloading the page.
- [ ] Full definition of done from `docs/development-rules.md` met.
