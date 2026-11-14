import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  gt,
  gte,
  inArray,
  lt,
  or,
  sql,
} from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { activity, type ActivityRow, type NewActivityRow } from '../db/schema.ts';
import type {
  ActivityFilter,
  ActivityMatch,
  ActivityPage,
  Neighbours,
} from '../services/activity-store.ts';
import type { UpsertResult } from '../services/sync-service.ts';

const {
  id: _id,
  garminId: _garminId,
  // Not Garmin data. Only a workout save changes it.
  workoutVersion: _workoutVersion,
  ...updatableColumns
} = getTableColumns(activity);

// Every Garmin column except the keys takes the incoming value on a conflict.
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

const matches = ({ types, from, to }: ActivityMatch) =>
  and(
    types.length > 0 ? inArray(activity.type, types) : undefined,
    from ? gte(activity.startLocal, sql`${from}::date`) : undefined,
    // The end day is inclusive, so the cut is the start of the next day.
    to ? lt(activity.startLocal, sql`(${to}::date + 1)`) : undefined,
  );

export async function listActivities(
  db: Database,
  { limit, offset, ...match }: ActivityFilter,
): Promise<ActivityPage> {
  const where = matches(match);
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

// A chart wants the whole range at once. For a single user this is a few hundred rows a year.
export function listActivityMetrics(db: Database, match: ActivityMatch): Promise<ActivityRow[]> {
  return db
    .select()
    .from(activity)
    .where(matches(match))
    .orderBy(asc(activity.startAt), asc(activity.id));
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

// The grid order is start time then id, both descending. The open activity need not match the filters itself.
export async function findNeighbours(
  db: Database,
  current: Pick<ActivityRow, 'startAt' | 'id'>,
  match: ActivityMatch,
): Promise<Neighbours> {
  const [newer, older] = await Promise.all([
    db
      .select({ id: activity.id })
      .from(activity)
      .where(
        and(
          matches(match),
          or(
            gt(activity.startAt, current.startAt),
            and(eq(activity.startAt, current.startAt), gt(activity.id, current.id)),
          ),
        ),
      )
      .orderBy(asc(activity.startAt), asc(activity.id))
      .limit(1),
    db
      .select({ id: activity.id })
      .from(activity)
      .where(
        and(
          matches(match),
          or(
            lt(activity.startAt, current.startAt),
            and(eq(activity.startAt, current.startAt), lt(activity.id, current.id)),
          ),
        ),
      )
      .orderBy(desc(activity.startAt), desc(activity.id))
      .limit(1),
  ]);
  return { previousId: newer[0]?.id ?? null, nextId: older[0]?.id ?? null };
}
