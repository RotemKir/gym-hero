import { asc, count, eq, getTableColumns } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { activitySet, exercise, type ExerciseRow } from '../db/schema.ts';

export type ExerciseWithCountRow = ExerciseRow & { setCount: number };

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

export async function renameExercise(
  db: Database,
  id: string,
  name: string,
  nameKey: string,
): Promise<ExerciseRow | null> {
  const [row] = await db
    .update(exercise)
    .set({ name, nameKey })
    .where(eq(exercise.id, id))
    .returning();
  return row ?? null;
}

export async function deleteExercise(db: Database, id: string): Promise<void> {
  await db.delete(exercise).where(eq(exercise.id, id));
}
