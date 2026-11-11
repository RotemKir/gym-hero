# UC-05: Set weights

Status: done
Depends on: UC-03

## Actor and goal
As a user, I can add weights to a set.

## Trigger
The user edits a set of an activity.

## Main flow
1. The user edits a set.
2. The user adds a weight in kg.
3. The user specifies whether it is one weight or two, for example one in each hand.

## Edge cases
- The kg value is per weight. With two weights, "10 kg" means 10 kg in each hand and 20 kg in total.
- A weight is optional. A set with no weight is valid, for example a bodyweight exercise.
- The weight is from 3 to 100 kg in steps of 0.5. Anything else, or a non-numeric value, blocks the save and shows "Weight must be from 3 to 100 kg in steps of 0.5." in the popup.
- The count (one or two weights) only exists together with a weight. Clearing the weight field removes the count. A new weight starts as one weight.
- The sets that already exist have no weight and no count.
- The summary on the Sets tab appends the weight after a comma, as in "3 rounds x 10 reps, 20 kg". Two weights read "3 rounds x 10 reps, 2 x 10 kg".
- Decimals use a point (12.5). The UI is in English.
- Saving, cancelling and the other popup rules are as in UC-04.

## UI
The approved sketch is `docs/use-cases/UC-05-sketch.html`. Git ignores it, and it is deleted in the cleanup step. The decisions below are the durable record, and `docs/design-brief.md` holds the styles.

### Set popup
- The popup is 50rem wide at most, up from 46rem. The right column is 17rem wide, up from 13.5rem, so the "Weight (kg)" label fits on one line.
- The right column holds five rows in this order: Rounds, Reps, Time (s), Weight (kg) and Weights.
- Weight (kg) is a text input of the same size as the other fields. It takes a decimal point.
- Weights is a pill toggle with "1" on the left and "2" on the right. It sits inside the three-ring input frame and is as wide as the other inputs. The knob slides between the two sides over 0.15s. The side that is selected has an `--accent` face and a white label.
- The pill is disabled while the weight field is empty. Entering a weight enables it, with "1" selected.
- The pill is a button with `role="switch"`, so Tab reaches it and Enter or Space flips it.
- The popup stays as tall as before and does not clip the five rows.

### Sets tab
- The summary appends the weight after a comma: "3 rounds x 10 reps, 20 kg", and "3 rounds x 10 reps, 2 x 10 kg" for two weights.
- A weight alone reads "20 kg" or "2 x 10 kg", and a weight after rounds only reads "3 rounds, 20 kg".

## Schema
Approved. One migration adds two columns to `activity_set`. Both are nullable and have no default.

| Column | Type | Constraint |
|---|---|---|
| `weight_kg` | `numeric(4,1)` | nullable, check 3 to 100 and a multiple of 0.5 |
| `weight_count` | `smallint` | nullable, check 1 or 2 |

- A check constraint requires `weight_kg` and `weight_count` to be both null or both set.
- Existing sets get `NULL` in both columns.
- Drizzle maps `weight_kg` to a number, as it does for `activity.aerobic_effect`.
- The rules are also validated in Zod and the service.

> **Replaced by [decision 0006](../decisions/0006-activity-data-model-and-api.md).** The set and superset endpoints below became `GET` and `PUT /api/activities/:id/workout`. The behaviour is unchanged. This section keeps the original design for the record.

- `GET` returns `weightKg` and `weightCount` on each set, each `null` when empty.
- `POST` and `PATCH` take `weightKg` and `weightCount`, with `null` to clear them. A weight without a count defaults to 1.
- `POST` and `PATCH` answer 400 for a weight out of range or not a multiple of 0.5, and for a count without a weight.

## Definition of done
- [x] I can edit a set by adding a weight in kg.
- [x] I can specify one weight or two weights.
- [x] Full definition of done from `docs/development-rules.md` met.
