# Gym Hero - Terminology

The words below have one meaning each in the use cases, the code and the UI.

## Activity
One recorded workout, usually synced from Garmin. It has a type, such as strength, and general details such as date and duration. Only strength activities can have sets for now.

## Workout
The sets and supersets of one activity, in their order. It is read and saved as a whole, and the activity page shows it on the Workout tab. Only strength activities have a workout for now. See [decision 0006](decisions/0006-activity-data-model-and-api.md).

## Item
One entry in the order of a workout: a plain set or a whole superset with its sets.

## Exercise
A named movement from the exercise list, such as "Squat". The user picks it from a popup list and can add a new name when it does not exist. An exercise is only a name. It holds no reps, time or weight.

## Set
One entry of an exercise inside an activity. It holds:
- The exercise.
- Either repetitions or time in seconds. This is the amount per round.
- The number of rounds.
- The weight in kg, either one weight or two (for example one in each hand).

3×10 squats at 20 kg is a single set. The exercise is Squat, the repetitions are 10 and the rounds are 3.

## Round
One pass through the repetitions or time of a set. In 3×10 the 3 is the number of rounds. A superset can hold the rounds for the sets inside it.

## Superset
A group of two or more sets of one activity, done back to back as a block. It can hold:
- The number of rounds. Entering it clears the rounds on the sets inside.
- A time for the whole block. Entering it clears the time on the sets inside.

The sets of a superset must sit next to each other in the list. The user can reopen a superset to add or take out sets. A superset can be ungrouped, which returns its sets to plain sets.
