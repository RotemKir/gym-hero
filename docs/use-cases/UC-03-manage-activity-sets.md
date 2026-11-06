# UC-03: Manage activity sets

Status: draft
Depends on: UC-01, UC-02

## Terms
- **Exercise:** a name from the dropdown, like "Squat".
- **Set:** one entry of an exercise in an activity, with its reps or time, rounds and weight. For example 3×10 squats at 20 kg is a single set.

## Actor and goal
As a user, I can manage the sets of an activity.

## Trigger
The user chooses a strength activity.

## Main flow
1. The user chooses a strength activity.
2. The user adds, removes or updates sets of that activity.
3. For now a set has only an exercise name, picked from a dropdown.
4. If the exercise does not exist yet, the user can add it as a new name.

## Edge cases
- Only strength activities can have sets for now. Other activity types show no set controls.
- To be defined, for example a duplicate exercise name and removing an exercise that is used by sets.

## Definition of done
- [ ] I can edit a strength activity by adding sets.
- [ ] I can remove and update sets.
- [ ] I can add a new exercise name when it does not exist.
- [ ] Activities of other types cannot get sets.
- [ ] Full definition of done from `docs/development-rules.md` met.
