import type { ExerciseRow } from '../db/schema.ts';

export type ExerciseWithCountRow = ExerciseRow & { setCount: number };

// What the exercise service needs from storage. The repositories bind it in `exercise-db-store.ts`.
export interface ExerciseStore {
  list(): Promise<ExerciseWithCountRow[]>;
  find(id: string): Promise<ExerciseWithCountRow | null>;
  findByKey(nameKey: string): Promise<ExerciseRow | null>;
  // Null when the key is taken, so two requests with one name never fail with a database error.
  create(name: string, nameKey: string): Promise<ExerciseRow | null>;
  // Null for an unknown id. name_taken when another request took the key after the service checked.
  rename(id: string, name: string, nameKey: string): Promise<ExerciseRow | 'name_taken' | null>;
  // in_use when a set took the exercise after the service checked.
  remove(id: string): Promise<'removed' | 'in_use'>;
}
