import { and, desc, eq } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { syncRun, type NewSyncRunRow, type SyncRunRow } from '../db/schema.ts';

export async function insertSyncRun(db: Database, row: NewSyncRunRow): Promise<SyncRunRow> {
  const [saved] = await db.insert(syncRun).values(row).returning();
  if (!saved) {
    throw new Error('Inserting a sync run returned no row');
  }
  return saved;
}

// Newest first.
export function listSyncRuns(db: Database, userId: string, limit: number): Promise<SyncRunRow[]> {
  return db
    .select()
    .from(syncRun)
    .where(eq(syncRun.userId, userId))
    .orderBy(desc(syncRun.startedAt))
    .limit(limit);
}

export async function findLastSuccessfulSyncRun(
  db: Database,
  userId: string,
): Promise<SyncRunRow | null> {
  const [last] = await db
    .select()
    .from(syncRun)
    .where(and(eq(syncRun.userId, userId), eq(syncRun.isSuccess, true)))
    .orderBy(desc(syncRun.startedAt))
    .limit(1);
  return last ?? null;
}

// The result of the latest run of each user that has one, or of one user. Users with no run are absent.
export async function findLatestRunResults(
  db: Database,
  userId?: string,
): Promise<Map<string, boolean>> {
  const rows = await db
    .selectDistinctOn([syncRun.userId], { userId: syncRun.userId, isSuccess: syncRun.isSuccess })
    .from(syncRun)
    .where(userId === undefined ? undefined : eq(syncRun.userId, userId))
    .orderBy(syncRun.userId, desc(syncRun.startedAt));
  return new Map(rows.map((row) => [row.userId, row.isSuccess]));
}
