import { exerciseNameKey, normalizeExerciseName, type Exercise } from '@gym-hero/shared';
import type { Database } from '../db/client.ts';
import type { ExerciseRow } from '../db/schema.ts';
import { createExercise, listExercises } from '../repositories/exercise-repository.ts';

export interface ExerciseService {
  list(): Promise<Exercise[]>;
  // Returns the existing exercise when the name matches one without regard to case.
  create(name: string): Promise<{ exercise: Exercise; isNew: boolean }>;
}

const toExercise = (row: ExerciseRow): Exercise => ({ id: row.id, name: row.name });

export function createExerciseService(db: Database): ExerciseService {
  return {
    list: async () => (await listExercises(db)).map(toExercise),
    create: async (name) => {
      const display = normalizeExerciseName(name);
      const { row, isNew } = await createExercise(db, display, exerciseNameKey(display));
      return { exercise: toExercise(row), isNew };
    },
  };
}
