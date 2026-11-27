import { and, asc, count, desc, eq, getTableColumns, gte, inArray, lt, sql } from 'drizzle-orm';
import type { Database, Queryable } from '../db/client.ts';
import { activity, type ActivityRow, type GarminActivityRow } from '../db/schema.ts';
import type {
  ActivityFilter,
  ActivityDetailRow,
  ActivityMatch,
  ActivityMetricRow,
  ActivityPage,
  Neighbours,
} from '../services/activity-store.ts';
import type { UpsertResult } from '../services/sync-store.ts';

const {
  id: _id,
  userId: _userId,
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

// True when any Garmin column differs from the incoming row. The raw JSON is one of them, so a
// change of the mapping also updates rows that Garmin did not change.
const differsFromIncoming = sql`(${sql.join(
  Object.values(updatableColumns).map((column) => sql`${column}`),
  sql`, `,
)}) is distinct from (${sql.join(
  Object.values(updatableColumns).map((column) => sql.raw(`excluded."${column.name}"`)),
  sql`, `,
)})`;

// The raw Garmin JSON is about 3 KB a row and no response reads it, so the reads select columns.
const listColumns = {
  id: activity.id,
  type: activity.type,
  startLocal: activity.startLocal,
  durationS: activity.durationS,
};
const metricColumns = {
  ...listColumns,
  calories: activity.calories,
  activeCalories: activity.activeCalories,
  avgHr: activity.avgHr,
  maxHr: activity.maxHr,
  sweatLossMl: activity.sweatLossMl,
  aerobicEffect: activity.aerobicEffect,
  anaerobicEffect: activity.anaerobicEffect,
};
const detailColumns = {
  ...metricColumns,
  startAt: activity.startAt,
  hrZone1S: activity.hrZone1S,
  hrZone2S: activity.hrZone2S,
  hrZone3S: activity.hrZone3S,
  hrZone4S: activity.hrZone4S,
  hrZone5S: activity.hrZone5S,
};

// A row only counts as updated when a Garmin column changed, so the overlap re-fetch of a sync is not noise.
export async function upsertActivities(
  db: Database,
  userId: string,
  rows: GarminActivityRow[],
): Promise<UpsertResult> {
  // One statement cannot touch the same row twice, so a repeated Garmin id keeps its last version.
  const unique = [...new Map(rows.map((row) => [row.garminId, row])).values()];
  if (unique.length === 0) {
    return { newCount: 0, updatedCount: 0 };
  }
  const written = await db
    .insert(activity)
    .values(unique.map((row) => ({ ...row, userId })))
    .onConflictDoUpdate({
      target: [activity.userId, activity.garminId],
      set: updateFromIncoming,
      setWhere: differsFromIncoming,
    })
    // xmax is zero only on a row this statement inserted.
    .returning({ inserted: sql<boolean>`(xmax = 0)` });
  const newCount = written.filter((row) => row.inserted).length;
  return { newCount, updatedCount: written.length - newCount };
}

const matches = (userId: string, { types, from, to }: ActivityMatch) =>
  and(
    eq(activity.userId, userId),
    types.length > 0 ? inArray(activity.type, types) : undefined,
    from ? gte(activity.startLocal, sql`${from}::date`) : undefined,
    // The end day is inclusive, so the cut is the start of the next day.
    to ? lt(activity.startLocal, sql`(${to}::date + 1)`) : undefined,
  );

export async function listActivities(
  db: Database,
  userId: string,
  { limit, offset, ...match }: ActivityFilter,
): Promise<ActivityPage> {
  const where = matches(userId, match);
  const [rows, [totals]] = await Promise.all([
    db
      .select(listColumns)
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
export function listActivityMetrics(
  db: Database,
  userId: string,
  match: ActivityMatch,
): Promise<ActivityMetricRow[]> {
  return db
    .select(metricColumns)
    .from(activity)
    .where(matches(userId, match))
    .orderBy(asc(activity.startAt), asc(activity.id));
}

export async function listActivityTypes(db: Database, userId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ type: activity.type })
    .from(activity)
    .where(eq(activity.userId, userId))
    .orderBy(activity.type);
  return rows.map((row) => row.type);
}

// An activity of another user is not found, so the path of one user never reaches the data of another.
export async function findActivity(
  db: Queryable,
  userId: string,
  id: string,
): Promise<ActivityDetailRow | null> {
  const [row] = await db
    .select(detailColumns)
    .from(activity)
    .where(and(eq(activity.userId, userId), eq(activity.id, id)));
  return row ?? null;
}

// The grid order is start time then id, both descending. The open activity need not match the filters itself.
export async function findNeighbours(
  db: Database,
  userId: string,
  current: Pick<ActivityRow, 'startAt' | 'id'>,
  match: ActivityMatch,
): Promise<Neighbours> {
  const [newer, older] = await Promise.all([
    db
      .select({ id: activity.id })
      .from(activity)
      .where(
        and(
          matches(userId, match),
          // A row comparison, so the index on (user_id, start_at, id) serves it as a range.
          sql`(${activity.startAt}, ${activity.id}) > (${current.startAt}, ${current.id})`,
        ),
      )
      .orderBy(asc(activity.startAt), asc(activity.id))
      .limit(1),
    db
      .select({ id: activity.id })
      .from(activity)
      .where(
        and(
          matches(userId, match),
          sql`(${activity.startAt}, ${activity.id}) < (${current.startAt}, ${current.id})`,
        ),
      )
      .orderBy(desc(activity.startAt), desc(activity.id))
      .limit(1),
  ]);
  return { previousId: newer[0]?.id ?? null, nextId: older[0]?.id ?? null };
}
