import { and, eq, inArray, notInArray } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { activitySet, activitySuperset } from '../db/schema.ts';

export async function findSuperset(
  db: Database,
  activityId: string,
  supersetId: string,
): Promise<boolean> {
  const rows = await db
    .select({ id: activitySuperset.id })
    .from(activitySuperset)
    .where(and(eq(activitySuperset.activityId, activityId), eq(activitySuperset.id, supersetId)));
  return rows.length > 0;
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
