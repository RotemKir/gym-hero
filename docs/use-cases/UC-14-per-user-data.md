# UC-14: Per-user data

Status: draft
Depends on: UC-13

## Actor and goal
As a person using the app, I want to pick my user and see only my own activities, sets and charts. Sync uses my Garmin key. The exercises are shared by all users.

This is not authentication. Any person can pick any user.

## Trigger
A person picks their user in the title panel.

## Main flow
1. A person picks their user in the selector in the title panel.
2. The activities list, the sets and the charts show only the data of the picked user.
3. The person presses sync. The app fetches from Garmin with the key of the picked user and stores the activities for that user.

## Decisions
- `user_id` is NOT NULL on `activity` and `sync_run`. The migration deletes all existing activities, their sets and all sync runs, instead of assigning them to a default user. Exercises are kept. A fresh sync restores the Garmin data, but manual sets, weights and groupings are lost.
- The app can run with no users. Only sync is disabled, because it needs a Garmin key. The sync button is disabled with no message. The users page, the exercises page and the empty activity views still work.
- The Garmin status and runs of a user move to the user page in UC-16.
- The selector is in the title panel. The choice is remembered in the browser.
- When the picked user is removed, or the browser remembers a user that no longer exists, the selector switches to no user. It does not pick another user.
- Sync reads the Garmin key of the picked user from the database. The `.env` Garmin key from UC-01 is no longer used.
- Only one sync runs at a time in the whole app, as in UC-01. A second sync, from any user, gets the 409. Runs and the last sync time are per user.
- The same Garmin activity can be stored for two users, because the unique key includes the user.
- Exercises are shared. Removing a user never removes an exercise. The UC-10 rule for removing an exercise that is in use counts the sets of all users.
- Removing a user deletes their activities, sets and sync runs through `ON DELETE CASCADE`. UC-15 adds the confirm step with the activity count and the abort of a running sync. Until then, the removal has no extra confirm step, and a sync running for the removed user fails on its next write.

## Edge cases
No open questions. The remaining details come with the design session.

## UI
To be designed in the design session. A sketch is needed.

## Schema
Draft, to be approved:
- `activity` and `sync_run` gain `user_id` uuid NOT NULL with a foreign key to `app_user` and `ON DELETE CASCADE`.
- `activity.garmin_id` stays unique per user, so the unique key becomes `(user_id, garmin_id)`.
- The last sync time is read per user.
- Sets belong to an activity, so they follow the activity. Exercises get no `user_id`.

## API
To be defined. Every activity, set, chart and sync route is scoped to one user.

## Definition of done
- [ ] A person can pick a user, and the choice survives a reload.
- [ ] A user sees only their own activities, sets, sync runs and charts.
- [ ] A sync fetches with the Garmin key of the picked user only, and stores the activities for that user.
- [ ] The same Garmin activity can be stored for two users without a clash.
- [ ] A second sync while one runs gets the 409, whichever user starts it.
- [ ] Exercises are shared. An exercise added by one user is available to all users.
- [ ] The migration deletes the existing activities, sets and sync runs and keeps the exercises, and it is verified on a copy of the data.
- [ ] With no users, the app runs, the sync button is disabled, and the users page and exercises page still work.
- [ ] Removing the picked user, or a remembered user that no longer exists, switches the selector to no user.
- [ ] Removing a user removes their activities, sets and sync runs, and no one else's, and keeps all exercises.
- [ ] A failed request shows the error toast.
- [ ] The page works at phone width.
- [ ] Tests cover the scoping of every route by user, the per-user last sync time and the cascade on removal.
- [ ] Full definition of done from `docs/development-rules.md` met.
