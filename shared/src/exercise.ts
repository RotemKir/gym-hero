import { z } from 'zod';

export const EXERCISE_NAME_MAX = 60;

// Garmin's type key. Only these activities can have sets for now.
export const STRENGTH_ACTIVITY_TYPE = 'strength_training';

// The display name: trimmed, with inner runs of whitespace collapsed to one space.
export function normalizeExerciseName(name: string): string {
  return name.trim().replaceAll(/\s+/g, ' ');
}

// The key that makes names unique without regard to case.
export function exerciseNameKey(name: string): string {
  return normalizeExerciseName(name).toLowerCase();
}

export const exerciseSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(EXERCISE_NAME_MAX),
});

export type Exercise = z.infer<typeof exerciseSchema>;

export const exercisesResponseSchema = z.object({ items: z.array(exerciseSchema) });

export type ExercisesResponse = z.infer<typeof exercisesResponseSchema>;

// Body of POST /api/exercises. The length limit applies after normalising.
export const createExerciseBodySchema = z.object({
  name: z.string().transform(normalizeExerciseName).pipe(z.string().min(1).max(EXERCISE_NAME_MAX)),
});

export const REPETITIONS_MAX = 100;
export const DURATION_SECONDS_MAX = 600;
export const ROUNDS_MAX = 20;

export const WEIGHT_KG_MIN = 3;
export const WEIGHT_KG_MAX = 100;
export const WEIGHT_KG_STEP = 0.5;

const wholeNumber = (max: number) => z.number().int().min(1).max(max);

const weightKg = z.number().min(WEIGHT_KG_MIN).max(WEIGHT_KG_MAX).multipleOf(WEIGHT_KG_STEP);

// One weight, or two such as one in each hand. The kg value is per weight.
const weightCount = z.union([z.literal(1), z.literal(2)]);

export const activitySetSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
  exerciseName: z.string().min(1),
  // The superset the set belongs to, or null for a plain set.
  supersetId: z.uuid().nullable(),
  // Each is null when empty. A set holds repetitions or time, never both.
  repetitions: wholeNumber(REPETITIONS_MAX).nullable(),
  durationSeconds: wholeNumber(DURATION_SECONDS_MAX).nullable(),
  rounds: wholeNumber(ROUNDS_MAX).nullable(),
  // Both are null when the set has no weight, and both are set otherwise.
  weightKg: weightKg.nullable(),
  weightCount: weightCount.nullable(),
});

export type ActivitySet = z.infer<typeof activitySetSchema>;

// Sets in the order they were added.
export const activitySetsResponseSchema = z.object({ items: z.array(activitySetSchema) });

export type ActivitySetsResponse = z.infer<typeof activitySetsResponseSchema>;

const hasNotBoth = (value: { repetitions?: number | null; durationSeconds?: number | null }) =>
  value.repetitions == null || value.durationSeconds == null;

const bothMessage = {
  message: 'A set holds repetitions or time, not both',
  path: ['durationSeconds'],
};

const countMessage = {
  message: 'A weight count needs a weight',
  path: ['weightCount'],
};

// Body of POST on the sets of an activity. A missing amount stays empty.
// A weight without a count means one weight.
export const createSetBodySchema = z
  .object({
    exerciseId: z.uuid(),
    repetitions: wholeNumber(REPETITIONS_MAX).nullish(),
    durationSeconds: wholeNumber(DURATION_SECONDS_MAX).nullish(),
    rounds: wholeNumber(ROUNDS_MAX).nullish(),
    weightKg: weightKg.nullish(),
    weightCount: weightCount.nullish(),
  })
  .refine(hasNotBoth, bothMessage)
  .refine((value) => value.weightCount == null || value.weightKg != null, countMessage);

export type CreateSetBody = z.infer<typeof createSetBodySchema>;

// Body of PATCH on a set. A missing field is kept and null clears it.
export const updateSetBodySchema = z
  .object({
    exerciseId: z.uuid(),
    repetitions: wholeNumber(REPETITIONS_MAX).nullable(),
    durationSeconds: wholeNumber(DURATION_SECONDS_MAX).nullable(),
    rounds: wholeNumber(ROUNDS_MAX).nullable(),
    weightKg: weightKg.nullable(),
    weightCount: weightCount.nullable(),
  })
  .partial()
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'The body needs at least one field',
  })
  .refine(hasNotBoth, bothMessage)
  // A count next to an explicit null weight is wrong. A count alone is checked against the stored set.
  .refine((value) => value.weightCount == null || value.weightKg !== null, countMessage);

export type UpdateSetBody = z.infer<typeof updateSetBodySchema>;
