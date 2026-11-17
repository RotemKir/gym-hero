# UC-16: Garmin status and runs on the user page

Status: draft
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

## Open questions
To settle in the design session:
- Where does the Sync button live? It can stay in the title panel and sync the picked user (UC-14), or it can move to the user page and sync that user.
- Does the title panel selector of UC-14 stay, now that the user page shows the Garmin data of its own user?
- Layout of the user page: the details and the status in one panel with the runs below, or the status and the runs as two more panels. The page must still fill the page height with the runs table scrolling.
- Does a user who never synced show the same empty text as UC-01 ("No sync runs yet.")?
- Should the users list show a status dot on each row, so the owner sees a failed sync without opening the user?

## Edge cases
- A user with no sync runs shows the empty state and an empty status, as the Garmin page did before the first sync.
- A user page for a removed user redirects to the list, as in UC-13.
- A failed request shows the error toast, and the status line keeps the last known values, as the Garmin page does.

## UI
To be designed in the design session. A sketch is needed.

## Schema
No change.

## API
To be defined. The runs route of UC-14 is scoped to one user, and the user page calls it with its own user id.

## Definition of done
- [ ] The user page shows the status, the last sync time, the last result and the latest error of that user.
- [ ] The user page shows the runs of that user and no one else's.
- [ ] A running sync shows on the page of its own user only.
- [ ] The Garmin entry and the `/garmin` page are gone, and no link or title points to them.
- [ ] The empty, loading and error states are shown, and a failed request shows the error toast.
- [ ] The page works at phone width.
- [ ] Tests cover the per-user runs and status data.
- [ ] Full definition of done from `docs/development-rules.md` met.
