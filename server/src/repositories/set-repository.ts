import { and, asc, eq } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { activitySet, exercise } from '../db/schema.ts';

export interface SetWithExercise {
  id: string;
  exerciseId: string;
  exerciseName: string;
}

const setColumns = {
  id: activitySet.id,
  exerciseId: activitySet.exerciseId,
  exerciseName: exercise.name,
};

// The oldest set first. The id keeps the order stable when two sets share a timestamp.
export async function listSets(db: Database, activityId: string): Promise<SetWithExercise[]> {
  return db
    .select(setColumns)
    .from(activitySet)
    .innerJoin(exercise, eq(exercise.id, activitySet.exerciseId))
    .where(eq(activitySet.activityId, activityId))
    .orderBy(asc(activitySet.createdAt), asc(activitySet.id));
}

export async function findSet(
  db: Database,
  activityId: string,
  setId: string,
): Promise<SetWithExercise | null> {
  const [row] = await db
    .select(setColumns)
    .from(activitySet)
    .innerJoin(exercise, eq(exercise.id, activitySet.exerciseId))
    .where(and(eq(activitySet.activityId, activityId), eq(activitySet.id, setId)));
  return row ?? null;
}

export async function insertSet(
  db: Database,
  activityId: string,
  exerciseId: string,
): Promise<string> {
  const [row] = await db
    .insert(activitySet)
    .values({ activityId, exerciseId })
    .returning({ id: activitySet.id });
  if (!row) {
    throw new Error('The set insert returned no row');
  }
  return row.id;
}

// Returns whether a set of that activity matched.
export async function updateSetExercise(
  db: Database,
  activityId: string,
  setId: string,
  exerciseId: string,
): Promise<boolean> {
  const rows = await db
    .update(activitySet)
    .set({ exerciseId })
    .where(and(eq(activitySet.activityId, activityId), eq(activitySet.id, setId)))
    .returning({ id: activitySet.id });
  return rows.length > 0;
}

// Returns whether a set of that activity matched.
export async function deleteSet(db: Database, activityId: string, setId: string): Promise<boolean> {
  const rows = await db
    .delete(activitySet)
    .where(and(eq(activitySet.activityId, activityId), eq(activitySet.id, setId)))
    .returning({ id: activitySet.id });
  return rows.length > 0;
}
