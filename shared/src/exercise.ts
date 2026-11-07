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

export const activitySetSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
  exerciseName: z.string().min(1),
});

export type ActivitySet = z.infer<typeof activitySetSchema>;

// Sets in the order they were added.
export const activitySetsResponseSchema = z.object({ items: z.array(activitySetSchema) });

export type ActivitySetsResponse = z.infer<typeof activitySetsResponseSchema>;

// Body of POST and PATCH on a set.
export const setBodySchema = z.object({ exerciseId: z.uuid() });
