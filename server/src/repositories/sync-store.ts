import type { Database } from '../db/client.ts';
import type { SyncStore } from '../services/sync-service.ts';
import { upsertActivities } from './activity-repository.ts';
import { findUser } from './user-repository.ts';
import { findLastSuccessfulSyncRun, insertSyncRun, listSyncRuns } from './sync-run-repository.ts';

// Binds the repositories to one database, so the sync service never sees SQL or a connection.
export function createSyncStore(db: Database): SyncStore {
  return {
    findGarminKey: async (userId) => (await findUser(db, userId))?.garminKey ?? null,
    findLastSuccess: (userId) => findLastSuccessfulSyncRun(db, userId),
    upsertActivities: (userId, rows) => upsertActivities(db, userId, rows),
    saveRun: (row) => insertSyncRun(db, row),
    listRuns: (userId, limit) => listSyncRuns(db, userId, limit),
  };
}
