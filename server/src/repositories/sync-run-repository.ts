import { desc, eq } from 'drizzle-orm';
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
export function listSyncRuns(db: Database, limit: number): Promise<SyncRunRow[]> {
  return db.select().from(syncRun).orderBy(desc(syncRun.startedAt)).limit(limit);
}

export async function findLastSuccessfulSyncRun(db: Database): Promise<SyncRunRow | null> {
  const [last] = await db
    .select()
    .from(syncRun)
    .where(eq(syncRun.isSuccess, true))
    .orderBy(desc(syncRun.startedAt))
    .limit(1);
  return last ?? null;
}
