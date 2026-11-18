# UC-15: Remove a user with their data

Status: done
Depends on: UC-13 and UC-14

## Actor and goal
As the system owner, I want to remove a user together with their activities, sets and sync runs. I know what I will lose before I confirm.

## Trigger
The owner presses remove on a user on the users page.

## Main flow
1. The owner presses remove on a user.
2. A confirm step names the user and says that their activities, sets and sync runs are removed too.
3. The owner confirms.
4. The app removes the user, their activities, their sets and their sync runs.

## Decisions
- Removing a user deletes their data for good.
- Removing a user never removes an exercise.
- A user can be removed while their sync runs. The removal aborts the sync. The aborted run is not saved, because its user is gone. The activities it stored are removed with the user. The sync lock is released.
- The running sync learns that its user was removed through an abort signal that the removal triggers. The sync also checks that the user still exists before it saves the run, as a safety net.
- The confirm step shows no count. It has one fixed text for every user, so a user with no data gets the same step. This needs no new API.
- The sync request of the removed user answers 404 `user_not_found`, as for any user that does not exist.
- The cascade itself already exists from UC-14. This use case adds the confirm step and the abort.

## Edge cases
- The removed user is the picked user. The selector switches to no user, as in UC-14.
- The removed user is not the picked user. The picked user and their data are untouched.
- The removal fails part way. Nothing is removed, because it runs in one transaction.
- Two removals of the same user. The second gets a 404.

## UI
The confirm step is the shared `RemoveDialog`, opened from the remove button on the user detail page. It gets an optional extra text for the data that goes with the entity. The sketch `UC-15-sketch.html` shows it. The text is two paragraphs. The first is `Remove "<name>"? This cannot be undone.` The second is in the error colour (`--message-error-color`): `All their activities, sets and sync runs are removed too. Exercises stay.` The extra paragraph shows only for a user, not for an exercise.

## Schema
No schema change. The cascade from UC-14 removes the activities, their sets and the sync runs.

## API
No new endpoint. `DELETE /api/users/:id` from UC-13 and UC-14 stays. The removal aborts a running sync of that user.

## Definition of done
- [x] The confirm step names the user and says that their activities, sets and sync runs are removed too.
- [x] Removing a user removes their activities, sets and sync runs, and no one else's, and keeps all exercises.
- [x] Removing a user during their sync aborts the sync, saves no run, leaves no rows of that user, and releases the sync lock.
- [x] Removing the picked user switches the selector to no user.
- [x] A failed removal removes nothing.
- [x] A failed request shows the error toast.
- [x] The page works at phone width.
- [x] Tests cover the cascade, the abort during a sync and that other users' data is untouched.
- [x] Full definition of done from `docs/development-rules.md` met.
