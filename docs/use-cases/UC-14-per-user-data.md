# UC-14: Per-user data

Status: done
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
Settled with the user:
- **Garmin page until UC-16.** It stays and shows the status and runs of the picked user. UC-16 removes it.
- **Sync with no key.** Not possible. Sync runs only for a picked user and every user has a key.
- **`.env` key.** `GARMIN_API_KEY` is removed from `config.ts`, `.env.example` and the docs in this use case.
- **No user picked.** The activities, charts and Garmin views show "No user picked. Pick a user in the title panel." The exercises and users pages are not affected. The activity details URL shows the same text.
- **Activity of another user.** An activity id under another user's path returns 404.

## UI
Approved sketch: `docs/use-cases/UC-14-sketch.html` (git-ignored, copied for the build session). The decisions are in the User selector section of `docs/design-brief.md`.
- The selector is a dropdown field, with no label, as the last item of the title panel actions. It sits to the right of Sync.
- With no user picked it shows "Pick a user". The menu lists only the users, with no row to clear the choice.
- Sync is disabled, with no message, when no user is picked.

## Schema
Approved:
- `activity` and `sync_run` gain `user_id` uuid NOT NULL with a foreign key to `app_user(id)` and `ON DELETE CASCADE`.
- The unique key on `activity.garmin_id` becomes `(user_id, garmin_id)`.
- Index `(user_id, start_local)` on `activity` replaces the `start_local` index. Index `(user_id, started_at desc)` on `sync_run` replaces the `started_at` index. Every list and the last sync time are read per user.
- The migration first deletes all `activity` rows (sets and supersets follow through their cascade) and all `sync_run` rows, then adds the columns. It keeps `exercise` and `app_user`.
- Sets belong to an activity, so they follow the activity. Exercises get no `user_id`.

## API
The user is part of the path. Exercise routes stay as they are. An unknown user returns 404.
- `GET /api/users/:userId/activities`, `/activities/types`, `/activities/metrics` and `/activities/:id`
- `GET` and `PUT /api/users/:userId/activities/:id/workout`
- `POST /api/users/:userId/sync` and `GET /api/users/:userId/sync-runs`
- Only one sync runs at a time in the whole app. A second sync, for any user, gets the 409.

## Definition of done
- [x] A person can pick a user, and the choice survives a reload.
- [x] A user sees only their own activities, sets, sync runs and charts.
- [x] A sync fetches with the Garmin key of the picked user only, and stores the activities for that user.
- [x] The same Garmin activity can be stored for two users without a clash.
- [x] A second sync while one runs gets the 409, whichever user starts it.
- [x] Exercises are shared. An exercise added by one user is available to all users.
- [x] The migration deletes the existing activities, sets and sync runs and keeps the exercises, and the migration applies cleanly. The Docker database holds no data, so there is nothing to verify on a copy.
- [x] With no users, the app runs, the sync button is disabled, and the users page and exercises page still work.
- [x] Removing the picked user, or a remembered user that no longer exists, switches the selector to no user.
- [x] Removing a user removes their activities, sets and sync runs, and no one else's, and keeps all exercises.
- [x] A failed request shows the error toast.
- [x] The page works at phone width.
- [x] Tests cover the scoping of every route by user, the per-user last sync time and the cascade on removal.
- [ ] Full definition of done from `docs/development-rules.md` met.
