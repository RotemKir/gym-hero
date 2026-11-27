import type { Database } from '../db/client.ts';
import type { ExerciseStore } from '../services/exercise-store.ts';
import {
  createExercise,
  deleteExercise,
  findExercise,
  findExerciseByKey,
  listExercises,
  renameExercise,
} from './exercise-repository.ts';

// Binds the repositories to one database, so the exercise service never sees SQL or a connection.
export function createExerciseStore(db: Database): ExerciseStore {
  return {
    list: () => listExercises(db),
    find: (id) => findExercise(db, id),
    findByKey: (nameKey) => findExerciseByKey(db, nameKey),
    create: (name, nameKey) => createExercise(db, name, nameKey),
    rename: (id, name, nameKey) => renameExercise(db, id, name, nameKey),
    remove: (id) => deleteExercise(db, id),
  };
}
