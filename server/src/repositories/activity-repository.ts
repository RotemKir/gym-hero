import { getTableColumns, sql } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { activity, type NewActivityRow } from '../db/schema.ts';

export interface UpsertResult {
  newCount: number;
  updatedCount: number;
}

const { id: _id, garminId: _garminId, ...updatableColumns } = getTableColumns(activity);

// Every column except the keys takes the incoming value on a conflict.
const updateFromIncoming = Object.fromEntries(
  Object.entries(updatableColumns).map(([key, column]) => [
    key,
    sql.raw(`excluded."${column.name}"`),
  ]),
);

// A row only counts as updated when its raw data changed, so the overlap re-fetch of a sync is not noise.
export async function upsertActivities(
  db: Database,
  rows: NewActivityRow[],
): Promise<UpsertResult> {
  // One statement cannot touch the same row twice, so a repeated Garmin id keeps its last version.
  const unique = [...new Map(rows.map((row) => [row.garminId, row])).values()];
  if (unique.length === 0) {
    return { newCount: 0, updatedCount: 0 };
  }
  const written = await db
    .insert(activity)
    .values(unique)
    .onConflictDoUpdate({
      target: activity.garminId,
      set: updateFromIncoming,
      setWhere: sql`${activity.rawJson} is distinct from excluded."raw_json"`,
    })
    // xmax is zero only on a row this statement inserted.
    .returning({ inserted: sql<boolean>`(xmax = 0)` });
  const newCount = written.filter((row) => row.inserted).length;
  return { newCount, updatedCount: written.length - newCount };
}
