import type { SyncRun } from '@gym-hero/shared';
import type { GarminActivityRow, NewSyncRunRow, SyncRunRow } from '../db/schema.ts';
import type { ActivitySource } from '../garmin/garmin-client.ts';
import { GarminError } from '../garmin/garmin-error.ts';

export interface UpsertResult {
  newCount: number;
  updatedCount: number;
}

export interface SyncStore {
  // Null when the user does not exist. The key never leaves the sync service.
  findGarminKey(userId: string): Promise<string | null>;
  findLastSuccess(userId: string): Promise<SyncRunRow | null>;
  upsertActivities(userId: string, rows: GarminActivityRow[]): Promise<UpsertResult>;
  // The row carries its user id.
  saveRun(row: NewSyncRunRow): Promise<SyncRunRow>;
  listRuns(userId: string, limit: number): Promise<SyncRunRow[]>;
}

export interface SyncStatus {
  isRunning: boolean;
  lastSuccess: SyncRun | null;
  runs: SyncRun[];
}

export interface SyncService {
  // Syncs with the Garmin key of the user. Always resolves with the saved run, including a failed one.
  // Rejects when another sync runs, when the user does not exist or is removed during the run,
  // or when the run cannot be saved. A run of a removed user is not saved.
  run(userId: string): Promise<SyncRun>;
  // `isRunning` is true only while this user is the one syncing.
  status(userId: string, limit: number): Promise<SyncStatus>;
  // The user whose sync runs now, or null. Only one sync runs at a time.
  runningUserId(): string | null;
  // Aborts the running sync of the user, if there is one. Used when the user is removed.
  cancel(userId: string): void;
}

export interface SyncServiceDependencies {
  store: SyncStore;
  garmin: ActivitySource;
  clock: () => Date;
  log: { error(details: unknown, message: string): void };
}

export class SyncUserNotFoundError extends Error {
  constructor() {
    super('The user does not exist');
    this.name = 'SyncUserNotFoundError';
  }
}

export class SyncInProgressError extends Error {
  constructor() {
    super('A sync is already running');
    this.name = 'SyncInProgressError';
  }
}

// The activity list is sorted by start time, not upload time. A watch that syncs to Garmin days after
// the activity (travel, phone off) would fall behind a short cutoff and never be fetched. Re-fetching
// seven days before the last run covers that. The upsert makes the repeat safe.
const OVERLAP_MS = 7 * 24 * 60 * 60 * 1000;
const UNEXPECTED_ERROR_MESSAGE = 'Sync failed unexpectedly. Check the server log for details.';

export function createSyncService({
  store,
  garmin,
  clock,
  log,
}: SyncServiceDependencies): SyncService {
  // One process, one sync at a time for all users, so one slot is enough to stop two syncs from overlapping.
  let current: { userId: string; abort: AbortController } | null = null;

  async function sync(userId: string, key: string, signal: AbortSignal): Promise<UpsertResult> {
    const last = await store.findLastSuccess(userId);
    const since = last ? new Date(last.startedAt.getTime() - OVERLAP_MS) : null;
    const total: UpsertResult = { newCount: 0, updatedCount: 0 };
    // Each page is stored as it arrives, so activities stored before a failure stay stored.
    try {
      for await (const page of garmin.activityPages(key, since, signal)) {
        const result = await store.upsertActivities(userId, page);
        total.newCount += result.newCount;
        total.updatedCount += result.updatedCount;
        if (signal.aborted) {
          break;
        }
      }
    } catch (error) {
      throw new PartialSyncError(total, error);
    }
    return total;
  }

  async function run(userId: string): Promise<SyncRun> {
    if (current) {
      throw new SyncInProgressError();
    }
    const abort = new AbortController();
    current = { userId, abort };
    try {
      const key = await store.findGarminKey(userId);
      if (key === null) {
        throw new SyncUserNotFoundError();
      }
      const startedAt = clock();
      let counts: UpsertResult = { newCount: 0, updatedCount: 0 };
      let error: string | null = null;
      try {
        counts = await sync(userId, key, abort.signal);
      } catch (cause) {
        const failure =
          cause instanceof PartialSyncError ? cause : new PartialSyncError(counts, cause);
        counts = failure.counts;
        error = describeFailure(failure.cause, log);
      }
      // The abort is the signal. The lookup is the safety net, for a removal that came too late to abort.
      if (abort.signal.aborted || (await store.findGarminKey(userId)) === null) {
        throw new SyncUserNotFoundError();
      }
      const finished = clock();
      const saved = await store.saveRun({
        userId,
        startedAt,
        // A clock that moves backwards must not break the finished-after-started rule.
        finishedAt: finished < startedAt ? startedAt : finished,
        isSuccess: error === null,
        error,
        ...counts,
      });
      return toSyncRun(saved);
    } finally {
      current = null;
    }
  }

  return {
    run,
    cancel(userId) {
      if (current?.userId === userId) {
        current.abort.abort();
      }
    },
    runningUserId: () => current?.userId ?? null,
    async status(userId, limit) {
      const [lastSuccess, runs] = await Promise.all([
        store.findLastSuccess(userId),
        store.listRuns(userId, limit),
      ]);
      return {
        isRunning: current?.userId === userId,
        lastSuccess: lastSuccess ? toSyncRun(lastSuccess) : null,
        runs: runs.map(toSyncRun),
      };
    },
  };
}

function toSyncRun(row: SyncRunRow): SyncRun {
  return {
    id: row.id,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt.toISOString(),
    isSuccess: row.isSuccess,
    error: row.error,
    newCount: row.newCount,
    updatedCount: row.updatedCount,
  };
}

class PartialSyncError extends Error {
  readonly counts: UpsertResult;

  constructor(counts: UpsertResult, cause: unknown) {
    super('Sync stopped part way', { cause });
    this.counts = { ...counts };
  }
}

// Garmin errors have safe messages written for the user. Anything else may hold hosts or passwords.
function describeFailure(cause: unknown, log: SyncServiceDependencies['log']): string {
  if (cause instanceof GarminError) {
    return cause.message;
  }
  log.error(cause, 'sync failed unexpectedly');
  return UNEXPECTED_ERROR_MESSAGE;
}
