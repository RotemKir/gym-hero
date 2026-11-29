# Gym Hero user guide

Gym Hero is a local fitness tracker. It syncs your activities from Garmin and lets you log strength workouts by hand. This guide shows how to use each part of the app.

The screenshots use a demo user and made-up data.

## Pages

| Page | What it is for |
|---|---|
| [Users](users.md) | Add the people who use the app, store their Garmin key and see their sync history |
| [Activities](activities.md) | Browse, filter and open the activities synced from Garmin |
| [Workout](workout.md) | Log the sets of a strength activity and group them into supersets |
| [Charts](charts.md) | Compare activity metrics over time |
| [Exercises](exercises.md) | Manage the list of exercise names |

## First steps

1. [Add a user](users.md#add-a-user) with their Garmin key.
2. Pick that user in the selector at the top right.
3. Press **Sync** to fetch their activities from Garmin.
4. Open a strength activity and [log its sets](workout.md).

## The layout

Every page has the same frame.

- **Title panel** at the top. It holds the app name, the page buttons such as **Back**, the **Sync** button and the user selector.
- **Navigation** on the left. It opens Activities, Charts, Exercises and Users.
- **Content panel** on the right. It shows the page you opened.

The user selector picks whose data you see. The activities, the sets and the charts all show only the picked user. The choice is remembered in the browser. With no user picked, those pages ask you to pick one, and **Sync** is disabled.

Dates use the `dd/mm/yyyy` format with a 24-hour time. A missing value shows a dash.

## Errors

When something fails, a red message called a toast appears. It stays until you close it. Close it with its close button or with the Escape key. The workout editor shows "Not saved, retrying" instead for a failed autosave.
