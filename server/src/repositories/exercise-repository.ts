import { asc, eq } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { exercise, type ExerciseRow } from '../db/schema.ts';

export async function listExercises(db: Database): Promise<ExerciseRow[]> {
  return db.select().from(exercise).orderBy(asc(exercise.name), asc(exercise.id));
}

export async function findExercise(db: Database, id: string): Promise<ExerciseRow | null> {
  const [row] = await db.select().from(exercise).where(eq(exercise.id, id));
  return row ?? null;
}

export interface CreatedExercise {
  row: ExerciseRow;
  isNew: boolean;
}

// Inserting a key that exists does nothing, so two requests with the same name never fail.
export async function createExercise(
  db: Database,
  name: string,
  nameKey: string,
): Promise<CreatedExercise> {
  const [inserted] = await db
    .insert(exercise)
    .values({ name, nameKey })
    .onConflictDoNothing({ target: exercise.nameKey })
    .returning();
  if (inserted) {
    return { row: inserted, isNew: true };
  }
  const [existing] = await db.select().from(exercise).where(eq(exercise.nameKey, nameKey));
  if (!existing) {
    throw new Error(`Exercise ${nameKey} vanished between the insert and the lookup`);
  }
  return { row: existing, isNew: false };
}
