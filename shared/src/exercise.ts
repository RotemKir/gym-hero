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

// The exercise with the number of sets that use it, for the Exercises page.
export const exerciseWithCountSchema = exerciseSchema.extend({
  setCount: z.number().int().nonnegative(),
});

export type ExerciseWithCount = z.infer<typeof exerciseWithCountSchema>;

export const exercisesResponseSchema = z.object({ items: z.array(exerciseWithCountSchema) });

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

// Body of PATCH /api/exercises/:id. The name follows the same rules as a new exercise.
export const renameExerciseBodySchema = createExerciseBodySchema;
