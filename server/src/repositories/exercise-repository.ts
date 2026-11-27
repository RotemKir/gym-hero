import { asc, count, eq, getTableColumns } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { FOREIGN_KEY_VIOLATION, isViolationOf, UNIQUE_VIOLATION } from '../db/postgres-error.ts';
import { activitySet, exercise, type ExerciseRow } from '../db/schema.ts';
import type { ExerciseWithCountRow } from '../services/exercise-store.ts';

const withSetCount = (db: Database) =>
  db
    .select({ ...getTableColumns(exercise), setCount: count(activitySet.id) })
    .from(exercise)
    .leftJoin(activitySet, eq(activitySet.exerciseId, exercise.id))
    .groupBy(exercise.id);

export async function listExercises(db: Database): Promise<ExerciseWithCountRow[]> {
  return withSetCount(db).orderBy(asc(exercise.name), asc(exercise.id));
}

export async function findExercise(db: Database, id: string): Promise<ExerciseWithCountRow | null> {
  const [row] = await withSetCount(db).where(eq(exercise.id, id));
  return row ?? null;
}

export async function findExerciseByKey(
  db: Database,
  nameKey: string,
): Promise<ExerciseRow | null> {
  const [row] = await db.select().from(exercise).where(eq(exercise.nameKey, nameKey));
  return row ?? null;
}

// Inserting a key that exists does nothing and returns null, so two requests with the same name
// never fail with a database error.
export async function createExercise(
  db: Database,
  name: string,
  nameKey: string,
): Promise<ExerciseRow | null> {
  const [inserted] = await db
    .insert(exercise)
    .values({ name, nameKey })
    .onConflictDoNothing({ target: exercise.nameKey })
    .returning();
  return inserted ?? null;
}

// Null for an unknown id. The service checks the key first, but another request can take it before
// this update runs. The unique constraint then decides, and the answer is name_taken, not an error.
export async function renameExercise(
  db: Database,
  id: string,
  name: string,
  nameKey: string,
): Promise<ExerciseRow | 'name_taken' | null> {
  try {
    const [row] = await db
      .update(exercise)
      .set({ name, nameKey })
      .where(eq(exercise.id, id))
      .returning();
    return row ?? null;
  } catch (error) {
    if (isViolationOf(error, UNIQUE_VIOLATION, 'exercise_name_key_unique')) {
      return 'name_taken';
    }
    throw error;
  }
}

// The service checks the set count first, but a workout save can add a set before this delete runs.
// The foreign key then decides, and the answer is in_use, not an error.
export async function deleteExercise(db: Database, id: string): Promise<'removed' | 'in_use'> {
  try {
    await db.delete(exercise).where(eq(exercise.id, id));
    return 'removed';
  } catch (error) {
    if (isViolationOf(error, FOREIGN_KEY_VIOLATION, 'activity_set_exercise_id_exercise_id_fk')) {
      return 'in_use';
    }
    throw error;
  }
}
