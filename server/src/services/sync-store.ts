import type { GarminActivityRow, NewSyncRunRow, SyncRunRow } from '../db/schema.ts';

export interface UpsertResult {
  newCount: number;
  updatedCount: number;
}

// What the sync service needs from storage. The repositories bind it in `sync-db-store.ts`.
export interface SyncStore {
  // Null when the user does not exist. The key never leaves the sync service.
  findGarminKey(userId: string): Promise<string | null>;
  findLastSuccess(userId: string): Promise<SyncRunRow | null>;
  upsertActivities(userId: string, rows: GarminActivityRow[]): Promise<UpsertResult>;
  // The row carries its user id.
  saveRun(row: NewSyncRunRow): Promise<SyncRunRow>;
  listRuns(userId: string, limit: number): Promise<SyncRunRow[]>;
}
