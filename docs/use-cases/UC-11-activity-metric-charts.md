# UC-11: Activity metric charts

Status: draft
Depends on: UC-02

## Actor and goal
As a user, I want a charts page with line charts of the values from the activity details over a timeframe. I can choose which metrics to show, and each metric has its own line colour.

## Trigger
The user opens the charts page from the navigation.

## Main flow
1. The user opens the charts page.
2. The page shows a line chart for a default timeframe and a default set of metrics.
3. The user selects a timeframe.
4. The user selects which metrics to show.
5. The chart shows one line per selected metric, each in its own colour.

## Metrics
The metrics are the numeric values on the activity details page (UC-02):
- Duration
- Calories
- Active calories
- Average heart rate
- Maximum heart rate
- Sweat loss
- Aerobic effect
- Anaerobic effect

The default metrics are 3 to 4 of these. Proposal: Duration, Calories, Average heart rate and Aerobic effect. To be confirmed with the user.

## Edge cases
To be defined with the user before development. Open questions:
- **Chart points.** One point per activity is the proposal. The x axis would be the activity date.
- **Activity type.** Whether the chart covers all types, or has a type filter like the activities grid. Metrics such as sweat loss or the effects may not exist for every type.
- **Different scales.** Duration, calories and heart rate have different units and ranges. Options are one axis per unit, two axes, or each line scaled to its own range.
- **Colour.** One fixed colour per metric, taken from the palette, so a metric keeps its colour. The palette must stay readable on the Sapphire background. Lines may also need a second cue, such as a marker shape.
- **Timeframe.** Presets such as 30 days, 90 days and 1 year, and a custom From and To like the activities filter. The default timeframe. Whether it lives in the URL like the activities filters.
- **Metric selection.** Whether the choice is remembered between visits, and where.
- **Missing values.** A missing metric leaves a gap in its line.
- **Empty state.** No activities in the timeframe, and no metric selected.
- **Hover or focus.** Whether a point shows its value and date, and how a keyboard user reads the values.

## UI
To be designed in the design session. A sketch is needed. Use the `dataviz` skill for the chart colours and axes.

## Schema
No schema change expected. The values are on the stored activity.

## API
To be defined. Likely one endpoint that returns the metric values by activity date for a timeframe, so the web app does not page through the whole list.

## Definition of done
- [ ] A charts page exists in the navigation and shows a line chart.
- [ ] The default timeframe and the 3 to 4 default metrics are shown on first open.
- [ ] I can change the timeframe.
- [ ] I can select which metrics to show, and every metric has its own fixed line colour.
- [ ] Missing values leave a gap and do not break the line.
- [ ] The empty, loading and no-metric states are shown, and a failed request shows the error toast.
- [ ] A chart value can be read with the keyboard, and the colours meet the contrast rules in the design brief.
- [ ] The page works at phone width.
- [ ] Tests cover the logic that prepares the chart data.
- [ ] `docs/design-brief.md` describes the chart style.
- [ ] Full definition of done from `docs/development-rules.md` met.
