import {
  exerciseNameKey,
  normalizeExerciseName,
  type Exercise,
  type ExerciseWithCount,
} from '@gym-hero/shared';
import type { ExerciseRow } from '../db/schema.ts';
import type { ExerciseStore, ExerciseWithCountRow } from './exercise-store.ts';

export type ExerciseFailure = 'exercise_not_found' | 'exercise_name_taken' | 'exercise_in_use';

export type ExerciseResult<T> = { ok: true; value: T } | { ok: false; failure: ExerciseFailure };

export interface ExerciseService {
  list(): Promise<ExerciseWithCount[]>;
  find(id: string): Promise<ExerciseWithCount | null>;
  // Fails with exercise_name_taken when a name matches one without regard to case.
  create(name: string): Promise<ExerciseResult<Exercise>>;
  // Another exercise with the name fails. The same exercise may change only the case.
  rename(id: string, name: string): Promise<ExerciseResult<ExerciseWithCount>>;
  // An exercise that sets use fails with exercise_in_use.
  remove(id: string): Promise<ExerciseResult<null>>;
}

const toExercise = (row: ExerciseRow): Exercise => ({ id: row.id, name: row.name });
const toExerciseWithCount = (row: ExerciseWithCountRow): ExerciseWithCount => ({
  ...toExercise(row),
  setCount: row.setCount,
});

const fail = (failure: ExerciseFailure): { ok: false; failure: ExerciseFailure } => ({
  ok: false,
  failure,
});

export function createExerciseService(store: ExerciseStore): ExerciseService {
  return {
    list: async () => (await store.list()).map(toExerciseWithCount),
    find: async (id) => {
      const row = await store.find(id);
      return row ? toExerciseWithCount(row) : null;
    },
    create: async (name) => {
      const display = normalizeExerciseName(name);
      const row = await store.create(display, exerciseNameKey(display));
      return row ? { ok: true, value: toExercise(row) } : fail('exercise_name_taken');
    },
    rename: async (id, name) => {
      const current = await store.find(id);
      if (!current) {
        return fail('exercise_not_found');
      }
      const display = normalizeExerciseName(name);
      const key = exerciseNameKey(display);
      const owner = await store.findByKey(key);
      if (owner && owner.id !== id) {
        return fail('exercise_name_taken');
      }
      const renamed = await store.rename(id, display, key);
      if (renamed === 'name_taken') {
        return fail('exercise_name_taken');
      }
      return renamed
        ? { ok: true, value: toExerciseWithCount({ ...renamed, setCount: current.setCount }) }
        : fail('exercise_not_found');
    },
    remove: async (id) => {
      const current = await store.find(id);
      if (!current) {
        return fail('exercise_not_found');
      }
      if (current.setCount > 0) {
        return fail('exercise_in_use');
      }
      return (await store.remove(id)) === 'in_use'
        ? fail('exercise_in_use')
        : { ok: true, value: null };
    },
  };
}
