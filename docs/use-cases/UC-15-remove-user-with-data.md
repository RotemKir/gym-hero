# UC-15: Remove a user with their data

Status: draft
Depends on: UC-13 and UC-14

## Actor and goal
As the system owner, I want to remove a user together with their activities, sets and sync runs. I know what I will lose before I confirm.

## Trigger
The owner presses remove on a user on the users page.

## Main flow
1. The owner presses remove on a user.
2. A confirm step names the user and the number of their activities.
3. The owner confirms.
4. The app removes the user, their activities, their sets and their sync runs.

## Decisions
- Removing a user deletes their data for good.
- Removing a user never removes an exercise.
- A user can be removed while their sync runs. The removal aborts the sync. The aborted run is not saved, because its user is gone. The activities it stored are removed with the user. The sync lock is released.
- The running sync learns that its user was removed through an abort signal that the removal triggers. The sync also checks that the user still exists before it saves the run, as a safety net.
- A user with no data gets the same confirm step, which shows 0 activities.
- The cascade itself already exists from UC-14. This use case adds the confirm step and the abort.

## Edge cases
- The removed user is the picked user. The selector switches to no user, as in UC-14.
- The removed user is not the picked user. The picked user and their data are untouched.
- The removal fails part way. Nothing is removed, because it runs in one transaction.
- Two removals of the same user. The second gets a 404.

## UI
To be designed in the design session. A sketch is needed. The confirm step reuses the confirm style of the existing delete flows if there is one.

## Schema
No schema change. The cascade from UC-14 removes the activities, their sets and the sync runs.

## API
To be defined. `DELETE /api/users/:id` from UC-13 and UC-14 stays. A count of the user's activities is added for the confirm step.

## Definition of done
- [ ] The confirm step names the user and the number of their activities.
- [ ] Removing a user removes their activities, sets and sync runs, and no one else's, and keeps all exercises.
- [ ] Removing a user during their sync aborts the sync, saves no run, leaves no rows of that user, and releases the sync lock.
- [ ] Removing the picked user switches the selector to no user.
- [ ] A failed removal removes nothing.
- [ ] A failed request shows the error toast.
- [ ] The page works at phone width.
- [ ] Tests cover the cascade, the abort during a sync and that other users' data is untouched.
- [ ] Full definition of done from `docs/development-rules.md` met.
