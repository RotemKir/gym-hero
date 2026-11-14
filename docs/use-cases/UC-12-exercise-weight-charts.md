# UC-12: Exercise weight charts

Status: deferred

Deferred by the user: the weight of one exercise changes too little between activities for a line chart to help. Revisit with a derived value such as estimated 1RM or volume.
Depends on: UC-05 and UC-11

## Actor and goal
As a user, I want a line chart on the charts page of the weight I used for one exercise over a selected timeframe. I can see how the weight progresses.

## Trigger
The user opens the charts page and chooses an exercise.

## Main flow
1. The user opens the charts page.
2. The user chooses an exercise from the exercise list.
3. The user selects a timeframe.
4. The chart shows a line of the weight used for that exercise over time.

## Edge cases
To be defined with the user before development. Open questions:
- **Value per point.** An exercise can have several sets in one activity, with different weights. Options are the heaviest weight, the average, or one line per set. Proposal: the heaviest weight of the activity.
- **Two weights.** UC-05 stores a weight per hand and a count of one or two. Whether the chart shows the weight per hand or the total.
- **Sets with no weight.** They add no point.
- **Exercise with no weighted sets in the timeframe.** Empty state with a message.
- **Timeframe.** Share the timeframe control with UC-11 or keep its own. The default timeframe.
- **Exercise picker.** Reuse the searchable popup from UC-03. Whether the last chosen exercise is remembered.
- **Layout.** A second chart below the metric chart on the same page, or a tab.
- **Renamed or removed exercises.** Follows the rules settled in UC-10.
- **Hover or focus.** A point shows its date and weight.

## UI
To be designed in the design session. A sketch is needed. It shares the chart style from UC-11.

## Schema
No schema change expected. The weights are on the stored sets.

## API
To be defined. Likely an endpoint that takes an exercise id and a timeframe and returns the weight by activity date.

## Definition of done
- [ ] The charts page has a weight chart with an exercise choice and a timeframe.
- [ ] The chart shows the weight of the chosen exercise by activity date, with the value rule settled and tested.
- [ ] Sets with no weight add no point.
- [ ] The empty, loading and no-data states are shown, and a failed request shows the error toast.
- [ ] A chart value can be read with the keyboard.
- [ ] The page works at phone width.
- [ ] Tests cover the logic that picks the weight value per activity.
- [ ] Full definition of done from `docs/development-rules.md` met.
