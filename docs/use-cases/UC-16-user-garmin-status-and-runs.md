# UC-16: Garmin status and runs on the user page

Status: done
Depends on: UC-13 and UC-14

## Actor and goal
As the system owner, I want to see the Garmin sync status and the sync runs of one user on that user's page. The status and the runs belong to a user, so they live with the user and not on a page of their own.

## Trigger
The owner opens a user from the users page.

## Main flow
1. The owner opens a user from the list.
2. Under the name and key rows, the user page shows the sync status of that user: the status, the last sync time, the last result and the latest error.
3. Under the status, the user page shows the sync runs of that user in a table, newest first.
4. The Garmin entry is gone from the left navigation, and the Garmin page no longer exists.

## Decisions
- The status panel and the runs table of the Garmin page (UC-01) move to the user page with the same content. The status has a coloured dot and a text. The runs table has the columns Started, Duration, Status, New and Updated.
- Both show the data of the user whose page is open, not the user picked in the title panel (UC-14).
- The Garmin entry is removed from the left navigation and the `/garmin` route is removed. The document title rule for `Garmin` goes with it.
- A sync that is running shows on the user page of the user it runs for. Other users show their last stored result.
- Per user, the last sync time and the runs are those of UC-14. This use case adds no table.

## Settled in the design session
- **Sync button:** it stays in the title panel and syncs the picked user (UC-14). The user page has no Sync button. A sync started for a user other than the one whose page is open shows its progress on the page of the user it runs for.
- **Selector:** the selector in the title panel stays. It picks the current user for the activities, charts and Sync. The user page shows the Garmin data of its own user.
- **Layout:** three panels in the content column. Details (name and key rows), then the status bar, then the runs table, which fills the page height and scrolls.
- **Status block:** one line with Status, Last sync and Last result, as the Garmin page had. The latest error sits under it.
- **Empty runs text:** "No sync runs yet.", as in UC-01.
- **Users list:** a status dot per row in a narrow first column with no visible title, so the Name header lines up with the names. The dot has hidden text with the status, and the column header has the hidden text "Garmin status".
- **Busy Sync button:** the Sync button is disabled and shows "Syncing..." while any user syncs, because only one sync runs at a time (UC-14). The users list tells the button, and it polls while a sync runs. Confirmed in the build session.

## Edge cases
- A user with no sync runs shows the empty state and an empty status, as the Garmin page did before the first sync.
- A user page for a removed user redirects to the list, as in UC-13.
- A failed request shows the error toast, and the status line keeps the last known values, as the Garmin page does.

## UI
Approved sketch: `docs/use-cases/UC-16-sketch.html` (git-ignored, copied for the build session). The decisions are in the Garmin status and runs section of `docs/design-brief.md`. The choices were A, D, G and H of the sketch.
- **User page** (`/users/:id`): the first panel is unchanged from UC-13. Under it a panel without a title holds the status bar. Under that a panel titled "Sync runs" fills the page height and scrolls the runs table.
- **Users list:** a first column with no visible title and a status dot in each row, then Name and Garmin key. The dot colours are grey for running, green for synced, red for error and `--muted` for never synced.
- **Navigation:** the Garmin entry is removed. The document title rule for Garmin is removed.
- **Phone:** the status fields wrap, as on the Garmin page.

## Schema
No change.

## API
No new route for the runs. The user page calls `GET /api/users/:userId/sync-runs` of UC-14 with its own user id. Two changes, approved in the design session:
- `isRunning` in the sync-runs response becomes true only while that user is the one syncing. It is global today. The sync service gains `runningUserId()`.
- The shared `User` type gains a required `syncStatus`: `syncing` (the user is the one syncing), else `error` (the latest run failed), else `synced` (the latest run succeeded), else `never`. Every reply that returns a user carries it: the list, get, create and update. A new user is `never`. The users list shows it as the dot without extra requests per user. One query reads the latest run of every user (`distinct on (user_id)`, covered by the index of UC-14).
- The web client refreshes the users list when a sync ends.
- `server/src/openapi.ts`: the descriptions of `/api/users`, of the sync-runs `200` reply and of the sync operation are reworded. The generated `User` schema lists `syncStatus` as required, and `openapi.test.ts` asserts it.

## Definition of done
- [x] The user page shows the status, the last sync time, the last result and the latest error of that user.
- [x] The user page shows the runs of that user and no one else's.
- [x] A running sync shows on the page of its own user only.
- [x] The Garmin entry and the `/garmin` page are gone, and no link or title points to them.
- [x] The empty, loading and error states are shown, and a failed request shows the error toast.
- [x] The page works at phone width.
- [x] Tests cover the per-user runs and status data.
- [x] Full definition of done from `docs/development-rules.md` met.
