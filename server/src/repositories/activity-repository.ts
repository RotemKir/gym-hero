import { and, count, desc, eq, getTableColumns, gte, inArray, lt, sql } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { activity, type ActivityRow, type NewActivityRow } from '../db/schema.ts';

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

export interface ActivityFilter {
  types: string[];
  // Inclusive local dates as yyyy-mm-dd.
  from?: string | undefined;
  to?: string | undefined;
  limit: number;
  offset: number;
}

export interface ActivityPage {
  rows: ActivityRow[];
  total: number;
}

export async function listActivities(
  db: Database,
  { types, from, to, limit, offset }: ActivityFilter,
): Promise<ActivityPage> {
  const where = and(
    types.length > 0 ? inArray(activity.type, types) : undefined,
    from ? gte(activity.startLocal, sql`${from}::date`) : undefined,
    // The end day is inclusive, so the cut is the start of the next day.
    to ? lt(activity.startLocal, sql`(${to}::date + 1)`) : undefined,
  );
  const [rows, [totals]] = await Promise.all([
    db
      .select()
      .from(activity)
      .where(where)
      // The id keeps the order stable between pages when two activities start together.
      .orderBy(desc(activity.startAt), desc(activity.id))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(activity).where(where),
  ]);
  return { rows, total: totals?.total ?? 0 };
}

export async function listActivityTypes(db: Database): Promise<string[]> {
  const rows = await db
    .selectDistinct({ type: activity.type })
    .from(activity)
    .orderBy(activity.type);
  return rows.map((row) => row.type);
}

export async function findActivity(db: Database, id: string): Promise<ActivityRow | null> {
  const [row] = await db.select().from(activity).where(eq(activity.id, id));
  return row ?? null;
}
