# Charts

The Charts page plots the numbers from the activity details over time. Use it to see how your training changes.

Open the page with **Charts** in the navigation.

![The charts page](images/charts-01-activity-metrics.png)

## Choose what to plot

- **From** and **To** set the date range. The default is the last 30 days. The calendar works as on the [activities list](activities.md#filter-the-list).
- **Choose types** limits the chart to some activity types. With none ticked, all types show.
- The checkboxes pick the metrics. Each metric has its own line colour and marker shape, so it keeps its look when you switch others on or off.
- **Reset filters** goes back to the defaults.

The metrics are duration, calories, active calories, average heart rate, maximum heart rate, sweat loss, aerobic effect and anaerobic effect. The defaults are duration, calories, average heart rate and maximum heart rate.

The choices live in the page address. Reload keeps them, and you can bookmark a view.

## Read the chart

The chart has one point per activity. The horizontal axis shows dates from the first to the last activity.

Each line is scaled from its lowest to its highest value in the range, so every metric fills the height. For that reason the vertical axis only says **High** and **Low**. Read the exact values in the tooltip.

To open the tooltip, point at the chart or tap it. A cursor snaps to the nearest activity. The tooltip shows:

- The date, the time and the type of the activity.
- The value of every chosen metric.
- An arrow next to each value. Up means higher than the previous activity of the same type, down means lower, and a minus means the same. The arrow shows direction only. A higher heart rate also shows up.

With the keyboard, focus the chart and use Left and Right to move between activities. Home and End jump to the first and last. Escape clears the cursor.

A missing value leaves a gap in the line. With no metric ticked, the chart shows only its axes. When no activity matches, the page says "No activities found."
