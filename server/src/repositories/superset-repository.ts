import { and, asc, eq, inArray, notInArray } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { activitySet, activitySuperset } from '../db/schema.ts';

export interface SupersetValues {
  rounds: number | null;
  durationSeconds: number | null;
}

export interface SupersetWithValues extends SupersetValues {
  id: string;
}

const supersetColumns = {
  id: activitySuperset.id,
  rounds: activitySuperset.rounds,
  durationSeconds: activitySuperset.durationSeconds,
};

export async function findSuperset(
  db: Database,
  activityId: string,
  supersetId: string,
): Promise<SupersetWithValues | null> {
  const [row] = await db
    .select(supersetColumns)
    .from(activitySuperset)
    .where(and(eq(activitySuperset.activityId, activityId), eq(activitySuperset.id, supersetId)));
  return row ?? null;
}

export async function insertSuperset(db: Database, activityId: string): Promise<string> {
  const [row] = await db
    .insert(activitySuperset)
    .values({ activityId })
    .returning({ id: activitySuperset.id });
  if (!row) {
    throw new Error('The superset insert returned no row');
  }
  return row.id;
}

// Returns whether a superset of that activity matched. Its sets become plain sets.
export async function deleteSuperset(
  db: Database,
  activityId: string,
  supersetId: string,
): Promise<boolean> {
  const rows = await db
    .delete(activitySuperset)
    .where(and(eq(activitySuperset.activityId, activityId), eq(activitySuperset.id, supersetId)))
    .returning({ id: activitySuperset.id });
  return rows.length > 0;
}

// Makes exactly these sets the members of the superset. Members that are not listed become plain.
export async function replaceSupersetSets(
  db: Database,
  supersetId: string,
  setIds: string[],
): Promise<void> {
  await db
    .update(activitySet)
    .set({ supersetId: null })
    .where(and(eq(activitySet.supersetId, supersetId), notInArray(activitySet.id, setIds)));
  await db.update(activitySet).set({ supersetId }).where(inArray(activitySet.id, setIds));
}

export async function countSupersetSets(db: Database, supersetId: string): Promise<number> {
  const rows = await db
    .select({ id: activitySet.id })
    .from(activitySet)
    .where(eq(activitySet.supersetId, supersetId));
  return rows.length;
}

// The activity of each set that exists, so a set of another activity can be told from an unknown one.
export async function findSetActivities(
  db: Database,
  setIds: string[],
): Promise<Map<string, string>> {
  const rows = await db
    .select({ id: activitySet.id, activityId: activitySet.activityId })
    .from(activitySet)
    .where(inArray(activitySet.id, setIds));
  return new Map(rows.map((row) => [row.id, row.activityId]));
}

// The oldest superset first. The id keeps the order stable when two share a timestamp.
export async function listSupersets(
  db: Database,
  activityId: string,
): Promise<SupersetWithValues[]> {
  return db
    .select(supersetColumns)
    .from(activitySuperset)
    .where(eq(activitySuperset.activityId, activityId))
    .orderBy(asc(activitySuperset.createdAt), asc(activitySuperset.id));
}

// A missing key keeps the stored value and null clears it. Returns null when no superset matched.
export async function updateSuperset(
  db: Database,
  activityId: string,
  supersetId: string,
  values: Partial<SupersetValues>,
): Promise<SupersetWithValues | null> {
  const [row] = await db
    .update(activitySuperset)
    .set(values)
    .where(and(eq(activitySuperset.activityId, activityId), eq(activitySuperset.id, supersetId)))
    .returning(supersetColumns);
  return row ?? null;
}

// Clears the rounds or the time of every set in the superset, because the superset now holds that value.
export async function clearSupersetSetValues(
  db: Database,
  supersetId: string,
  held: { rounds: boolean; durationSeconds: boolean },
): Promise<void> {
  const cleared = {
    ...(held.rounds ? { rounds: null } : {}),
    ...(held.durationSeconds ? { durationSeconds: null } : {}),
  };
  if (Object.keys(cleared).length === 0) {
    return;
  }
  await db.update(activitySet).set(cleared).where(eq(activitySet.supersetId, supersetId));
}
