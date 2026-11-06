# UC-05: Set repetitions or time, and rounds

Status: draft
Depends on: UC-03

## Actor and goal
As a user, I can edit sets in an activity by adding either repetitions or set time, and a number of rounds.

## Trigger
The user chooses a set of an activity.

## Main flow
1. The user chooses a set.
2. The user adds either repetitions or set time in seconds to it. This is the amount per round.
3. The user adds the number of rounds. For 3×10 the repetitions are 10 and the rounds are 3.
4. When a superset has rounds, the rounds of the sets inside it are cleared (see UC-07).

## Edge cases
- To be defined, for example a set with both values, changing from one to the other, and a default of 1 round.

## Definition of done
- [ ] A set can have repetitions.
- [ ] A set can have set time in seconds.
- [ ] A set can have a number of rounds.
- [ ] Rounds on a set are cleared when its superset gets rounds.
- [ ] Full definition of done from `docs/development-rules.md` met.
