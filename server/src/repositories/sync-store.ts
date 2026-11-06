import type { Database } from '../db/client.ts';
import type { SyncStore } from '../services/sync-service.ts';
import { upsertActivities } from './activity-repository.ts';
import { findLastSuccessfulSyncRun, insertSyncRun, listSyncRuns } from './sync-run-repository.ts';

// Binds the repositories to one database, so the sync service never sees SQL or a connection.
export function createSyncStore(db: Database): SyncStore {
  return {
    findLastSuccess: () => findLastSuccessfulSyncRun(db),
    upsertActivities: (rows) => upsertActivities(db, rows),
    saveRun: (row) => insertSyncRun(db, row),
    listRuns: (limit) => listSyncRuns(db, limit),
  };
}
