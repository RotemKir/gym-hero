# UC-11: Activity metric charts

Status: done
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

The picker lists them in two rows of four: Duration, Calories, Average heart rate and Aerobic effect, then Sweat loss, Active calories, Maximum heart rate and Anaerobic effect. The tooltip rows follow the same order.

The default metrics are the first block of the list that the user chose: Duration, Calories, Average heart rate and Maximum heart rate.

## Decisions
Agreed with the user in the design session.
- **Chart points.** One point per activity. The x axis runs from the first to the last activity in the filtered set, with a small inset at each end. It does not start at the From date, so there is no empty gap. A single activity sits in the middle. The axis labels are evenly spaced dates (`dd/mm`).
- **Activity type.** The page has the same multi-select type filter as the activities grid. The default is all types.
- **Scales.** Each line is scaled from its lowest to its highest value in the range, so every metric fills the chart height. There is no numeric y axis. The axis only says High and Low. The exact values come from the readout. A metric with one value, or equal values, sits in the middle.
- **Timeframe.** The same From and To filters as the activities page, with the same calendar and the same range rule. There are no presets. The default is the last 30 days.
- **Default metrics.** Duration, Calories, Average heart rate and Maximum heart rate.
- **Metric selection.** The metrics, the types and the dates live in the URL, as the activities filters do. The Charts navigation entry opens the defaults.
- **Readout.** The chart can take focus. Pointing at it, tapping it or pressing Left and Right moves a cursor between activities, and Home and End jump to the first and last. The readout shows the date and time, the type and the value of every chosen metric. The effects show their text level, as on the details page. A missing value shows a dash.
- **Missing values.** A missing value leaves a gap in the line. A point with no neighbours still shows its marker.
- **Colour.** Each metric has one fixed colour and one fixed marker shape, so a metric never changes colour when others are switched on or off. The shape is a second cue next to the colour. The colours come from the validated categorical palette in the `dataviz` skill, checked against `--chartbg`. No set of four of the eight colours passes the all-pairs floor. This is why the shape is required and not optional.
- **Empty states.** "Loading..." while the data loads, and "No activities found." when the range and types match nothing. With no metric ticked the chart shows its axes and grid with no lines. A failed request shows the error toast.

- **URL.** `/charts?types=...&from=...&to=...&metrics=...`. `types` and `metrics` repeat. The metric ids are `duration`, `calories`, `activeCalories`, `avgHr`, `maxHr`, `sweatLoss`, `aerobicEffect` and `anaerobicEffect`. The defaults go into the URL on first open, as on the activities page. An empty `metrics=` stays empty and shows an empty chart.
- **Reset filters.** Restores the default types, dates and metrics.
- **Metric picker.** A row of keycap checkboxes (the select checkbox of the type menu), laid out in aligned columns of at least 20rem. Each option shows its line key (colour and marker shape) and its name. There is no "Metrics" label.
- **Tooltip.** A tooltip beside the cursor, with the three-ring panel border. It is the only readout, so there is no fixed strip. A visually hidden live region repeats its text for screen readers.
  - The header has the date and time and the type.
  - A table follows with one row per chosen metric. The columns are the line key, the name, the value (18px, right-aligned) and a change icon.
  - The change icon compares the value with the previous activity of the same type in the loaded range. A pixel triangle pointing up in `--confirm` means higher, a triangle pointing down in `--bad` means lower, and a minus in `--neutral` means the same. The effects compare by their text level. The first activity of a type shows the minus. There is no icon for a missing value, or when the previous activity of the type has none. The colours mean direction, not good or bad. A higher heart rate is also green.
  - The tooltip moves to the left of the cursor when the cursor is past 55% of the width.
- **Metric order, colour and marker.** Fixed per metric:

| Metric | Colour | Marker |
|---|---|---|
| Duration | blue `#2a78d6` | circle |
| Calories | orange `#eb6834` | square |
| Active calories | magenta `#e87ba4` | diamond |
| Average heart rate | aqua `#1baf7a` | triangle up |
| Maximum heart rate | yellow `#eda100` | triangle down |
| Sweat loss | green `#008300` | plus |
| Aerobic effect | violet `#6250d6` | cross |
| Anaerobic effect | red `#e34948` | hexagon |

- **Line.** 2px wide. Markers are 9px with a 2px `--chartbg` ring. The cursor marker is 13px.

## UI
The decisions above and in `docs/design-brief.md` are the durable record. The approved sketch was temporary and is deleted.
- A new navigation entry, Charts, between Activities and Exercises. The route is `/charts`, and the document title is `Charts - Gym Hero`.
- One panel titled Charts fills the page height. The title and the filters stay in place and the rest scrolls inside the panel.
- The filters take three lines. The first has Reset filters, the type dropdown and its chips. The second has From and To. The third has the metric checkboxes. The type and date filters are the ones from the activities page.
- Below the filters is the chart box on a `--chartbg` face with a 3px `--rule` border, at least 18rem tall. A note under it says each line is scaled from its lowest to its highest value in the range.
- Grid lines are 2px `--rule` at 25, 50, 75 and 100%. The baseline is `--muted`. The axis says High and Low in `--muted`. The x labels are `dd/mm`.
- The chart box takes keyboard focus with the 3px `--accent-d` outline. Left and Right move the cursor, Home and End jump to the first and last activity and Escape clears it. Pointing or tapping moves it too, and the cursor snaps to the nearest activity.
- Loading and empty states are the text lines of the activities page. The filters stay visible.
- On a phone the filters wrap, the metric columns reduce to one and the chart box keeps its minimum height.

## Schema
No schema change. The values are on the stored activity.

## API
`GET /api/activities/metrics` takes `types` (repeatable), `from` and `to`, with the same rules as `GET /api/activities`. A `to` before `from` answers 400. It answers `{ items }`, oldest first, with no paging and no limit. This is fine for a single user, because a year of activities is a few hundred rows.

Each item has `id`, `type`, `startLocal`, `durationS`, `calories`, `activeCalories`, `avgHr`, `maxHr`, `sweatLossMl`, `aerobicEffect` and `anaerobicEffect`. The metrics are null when missing. The route is registered before `/api/activities/:id`.

The pure chart logic lives in `shared/` with tests: the scale of each line from its lowest to its highest value, the gaps for missing values, the x position, the change against the previous activity of the same type, and the effect levels.

## Definition of done
- [x] A charts page exists in the navigation and shows a line chart.
- [x] The default timeframe and the 3 to 4 default metrics are shown on first open.
- [x] I can change the timeframe.
- [x] I can select which metrics to show, and every metric has its own fixed line colour.
- [x] Missing values leave a gap and do not break the line.
- [x] The empty, loading and no-metric states are shown, and a failed request shows the error toast.
- [x] A chart value can be read with the keyboard, and the colours meet the contrast rules in the design brief.
- [x] The page works at phone width.
- [x] Tests cover the logic that prepares the chart data.
- [x] `docs/design-brief.md` describes the chart style.
- [x] Full definition of done from `docs/development-rules.md` met.
