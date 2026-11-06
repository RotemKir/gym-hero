# UC-01: Sync Garmin activities

Status: draft
Depends on: none

## Actor and goal
As a user, I want to press a button to sync activities from Garmin.

## Trigger
The user presses the sync button.

## Main flow
1. The user presses the sync button.
2. The app reads the time of the last sync run, which is the time of the last button press that completed.
3. The app fetches activities from Garmin since that time.
4. If there is no previous sync, the app fetches all activities.
5. The app stores the activities in the database.
6. The app records the new sync time.

## Garmin configuration
- The Garmin API key and tokens are stored locally in the git-ignored `.env` and never printed or committed.
- A settings screen with a connection test is part of this use case.

## Edge cases
- No activities to sync.
- Exactly one activity.
- Multiple activities.
- No previous sync time, so all activities are synced.
- The sync fails part way. The sync time is not advanced, so the next sync retries the same period.
- An activity that is already stored is not duplicated.

## Definition of done
- [ ] Activities are stored in the database.
- [ ] Each stored activity has its activity id, type, general details and the raw activity data.
- [ ] Verified by checking the database directly.
- [ ] Syncing twice creates no duplicate rows.
- [ ] The sync time is recorded after a successful sync and not after a failed one.
- [ ] The Garmin settings screen can test the connection without showing secrets.
- [ ] Tests use the saved Garmin samples and never call the real Garmin API.
- [ ] Full definition of done from `docs/development-rules.md` met.
