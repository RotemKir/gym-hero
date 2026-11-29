# Workout

Garmin knows when you trained but not what you lifted. You log the sets by hand on the **Workout** tab of a strength activity.

Open an activity from the [activities list](activities.md) and select the **Workout** tab.

## Words used here

- **Set.** One exercise inside an activity. It has a number of rounds, an amount per round and a weight. Squats 3 x 10 at 80 kg is one set.
- **Round.** One pass through the reps or the time of a set. In 3 x 10 the rounds are the 3.
- **Superset.** Two or more sets done back to back as a block.

## Add a set

1. Press **Add a set**.
2. Pick an exercise from the list. Type in the search field to narrow it. If the exercise does not exist, type its name and press **Add** beside the field.
3. Fill in the numbers on the right.
4. Press **Add set**.

![The Add a set dialog](images/workout-01-add-set.png)

| Field | Meaning |
|---|---|
| Rounds | How many times you did it. A whole number from 1 to 20. The default is 3. |
| Reps | Repetitions per round, from 1 to 100. |
| Time (s) | Seconds per round, from 1 to 600. Use it for holds such as a plank. |
| Weight (kg) | From 3 to 100 kg in steps of 0.5. |
| Weights | Choose 1 for one weight, or 2 for one in each hand. |

A set has reps or time, never both. Typing in one clears the other. Every number is optional.

The workout saves by itself. There is no Save button. The top right of the panel says "Saving..." and then "Saved".

![The sets of a workout](images/workout-02-sets.png)

Each row reads "Set #N", the exercise and the numbers, such as "3 rounds x 10 reps, 80 kg". A weight with two weights reads "2 x 14 kg".

## Edit, move or remove a set

Press the arrow at the left of a row to open its menu.

![The set menu](images/workout-03-set-menu.png)

- **Edit set** opens the same dialog as when you added it.
- **Move up** and **Move down** change the order.
- **Remove set** deletes the set at once. There is no confirmation.

## Group sets into a superset

Only sets that sit next to each other can share a superset. Use **Move up** and **Move down** first if they are apart.

1. Tick the checkbox of the first set. A superset panel opens around it.
2. Tick the checkbox of a set next to it. Repeat to add more.
3. Press the green check in the superset header to confirm.

![Choosing the sets of a superset](images/workout-04-superset-select.png)

Only the sets just above and below the panel can be ticked. Tick an end set again to take it out. To cancel, press the red minus in the header.

## Edit a superset

A new superset shows "Enter superset data". Press the arrow in its header to open the superset menu.

![The superset menu](images/workout-05-superset-menu.png)

- **Edit superset** sets the rounds and the time of the whole block.
- **Change sets** goes back to choosing the sets.
- **Move up** and **Move down** move the whole superset.
- **Ungroup superset** returns its sets to plain sets at once.

![The Edit superset dialog](images/workout-06-superset-edit.png)

Rounds are a whole number from 1 to 20 and time is from 1 to 600 seconds. A superset can have both, one or neither.

Entering rounds on a superset clears the rounds on the sets inside it, because the block now holds them. Entering time does the same for the time of each set. The reps stay on each set.

![A finished superset](images/workout-07-superset-done.png)

In the example, Bench Press and Flies are one block. The block has 3 rounds and 240 seconds, and each set keeps its reps and weight.

Removing a set from a superset leaves the superset in place while two or more sets remain. When only one set would remain, the superset is dissolved.
