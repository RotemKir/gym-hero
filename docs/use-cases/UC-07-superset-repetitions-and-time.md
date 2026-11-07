# UC-07: Superset rounds and time

Status: draft
Depends on: UC-04, UC-06

## Actor and goal
As a user, I can edit supersets by adding the number of rounds and a time.

## Trigger
The user chooses a superset.

## Main flow
1. The user chooses a superset.
2. The user adds the number of rounds to it. When rounds are entered, the rounds on the sets inside are cleared.
3. The user adds time to it. The time is for the whole block. When it is entered, the time on the sets inside is cleared.
4. The reps or time per round stay on each set inside the superset, unless cleared by step 3.

## Edge cases
- To be defined, for example the unit of the superset time and what happens to a set's own rounds and time when it joins a superset that already has them.

## Definition of done
- [ ] I can add rounds to a superset.
- [ ] I can add time to a superset.
- [ ] Entering rounds on a superset clears the rounds on its sets.
- [ ] Entering time on a superset clears the time on its sets.
- [ ] The superset data is stored separately from its sets' data.
- [ ] Full definition of done from `docs/development-rules.md` met.
