import { describe, expect, it, vi } from 'vitest';
import { activityRow } from '../../test/activity-fixtures.ts';
import type { GarminActivityRow, NewSyncRunRow, SyncRunRow } from '../db/schema.ts';
import type { ActivitySource } from '../garmin/garmin-client.ts';
import { GarminError } from '../garmin/garmin-error.ts';
import { createSyncService, SyncInProgressError, SyncUserNotFoundError } from './sync-service.ts';
import type { SyncStore, UpsertResult } from './sync-store.ts';

const USER = '00000000-0000-4000-8000-0000000000aa';
const OTHER = '00000000-0000-4000-8000-0000000000bb';

function savedRun(row: Omit<NewSyncRunRow, 'userId'> & { userId?: string }, index = 0): SyncRunRow {
  return {
    id: `00000000-0000-4000-8000-00000000000${index}`,
    userId: row.userId ?? USER,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    isSuccess: row.isSuccess,
    error: row.error ?? null,
    newCount: row.newCount ?? 0,
    updatedCount: row.updatedCount ?? 0,
  };
}

interface FakeStore extends SyncStore {
  saved: NewSyncRunRow[];
  upserts: GarminActivityRow[][];
  upsertUsers: string[];
  lastSuccessUsers: string[];
}

function fakeStore(
  options: {
    lastSuccess?: SyncRunRow | null;
    upsert?: (rows: GarminActivityRow[]) => UpsertResult;
    failSaving?: boolean;
    keys?: Record<string, string>;
  } = {},
): FakeStore {
  const saved: NewSyncRunRow[] = [];
  const upserts: GarminActivityRow[][] = [];
  const upsertUsers: string[] = [];
  const lastSuccessUsers: string[] = [];
  const keys = options.keys ?? { [USER]: 'key-a', [OTHER]: 'key-b' };
  return {
    saved,
    upserts,
    upsertUsers,
    lastSuccessUsers,
    findGarminKey: async (userId) => keys[userId] ?? null,
    findLastSuccess: async (userId) => {
      lastSuccessUsers.push(userId);
      return options.lastSuccess ?? null;
    },
    upsertActivities: async (userId, rows) => {
      upsertUsers.push(userId);
      upserts.push(rows);
      return options.upsert ? options.upsert(rows) : { newCount: rows.length, updatedCount: 0 };
    },
    saveRun: async (row) => {
      if (options.failSaving) {
        throw new Error('database is down');
      }
      saved.push(row);
      return savedRun(row, saved.length);
    },
    listRuns: async (userId) =>
      saved
        .filter((row) => row.userId === userId)
        .map((row) => savedRun(row))
        .reverse(),
  };
}

function garminWith(
  pages: (GarminActivityRow[] | Error)[],
): ActivitySource & { since: (Date | null)[]; keys: string[] } {
  const since: (Date | null)[] = [];
  const keys: string[] = [];
  return {
    since,
    keys,
    activityPages(key, requestedSince) {
      keys.push(key);
      since.push(requestedSince);
      return (async function* () {
        for (const page of pages) {
          if (page instanceof Error) {
            throw page;
          }
          yield page;
        }
      })();
    },
  };
}

const START = new Date('2026-11-06T16:42:00.000Z');
const OVERLAP_MS = 7 * 24 * 60 * 60 * 1000;

function service(store: SyncStore, garmin: ActivitySource, extra: { clock?: () => Date } = {}) {
  const log = { error: vi.fn() };
  return {
    sync: createSyncService({ store, garmin, clock: extra.clock ?? (() => START), log }),
    log,
  };
}

describe('sync service run', () => {
  it('saves a successful run when there are no activities', async () => {
    const store = fakeStore();
    const { sync } = service(store, garminWith([]));
    const run = await sync.run(USER);
    expect(run).toMatchObject({ isSuccess: true, error: null, newCount: 0, updatedCount: 0 });
    expect(store.saved).toHaveLength(1);
  });

  it('stores exactly one activity', async () => {
    const store = fakeStore();
    const { sync } = service(store, garminWith([[activityRow()]]));
    expect(await sync.run(USER)).toMatchObject({ isSuccess: true, newCount: 1, updatedCount: 0 });
    expect(store.upserts).toEqual([[activityRow()]]);
  });

  it('stores several pages and adds up the counts', async () => {
    const store = fakeStore({
      upsert: (rows) => ({ newCount: rows.length - 1, updatedCount: 1 }),
    });
    const pages = [
      [activityRow({ garminId: 1 }), activityRow({ garminId: 2 })],
      [activityRow({ garminId: 3 }), activityRow({ garminId: 4 }), activityRow({ garminId: 5 })],
    ];
    const { sync } = service(store, garminWith(pages));
    expect(await sync.run(USER)).toMatchObject({ newCount: 3, updatedCount: 2 });
    expect(store.upserts).toHaveLength(2);
  });

  it('asks for all activities when there was no previous sync', async () => {
    const garmin = garminWith([]);
    await service(fakeStore(), garmin).sync.run(USER);
    expect(garmin.since).toEqual([null]);
  });

  it('asks for activities since the last successful run, minus seven days of overlap', async () => {
    const lastStart = new Date('2026-11-03T19:10:00.000Z');
    const lastSuccess = savedRun({
      startedAt: lastStart,
      finishedAt: new Date(lastStart.getTime() + 3000),
      isSuccess: true,
    });
    const garmin = garminWith([]);
    await service(fakeStore({ lastSuccess }), garmin).sync.run(USER);
    expect(garmin.since).toEqual([new Date(lastStart.getTime() - OVERLAP_MS)]);
  });

  it('records the time the run started, not when it ended', async () => {
    const times = [new Date('2026-11-06T16:42:00.000Z'), new Date('2026-11-06T16:42:09.000Z')];
    const store = fakeStore();
    await service(store, garminWith([]), { clock: () => times.shift() ?? START }).sync.run(USER);
    expect(store.saved[0]?.startedAt).toEqual(new Date('2026-11-06T16:42:00.000Z'));
    expect(store.saved[0]?.finishedAt).toEqual(new Date('2026-11-06T16:42:09.000Z'));
  });

  it('never finishes before it started when the clock goes backwards', async () => {
    const times = [new Date('2026-11-06T16:42:00.000Z'), new Date('2026-11-06T16:41:00.000Z')];
    const store = fakeStore();
    await service(store, garminWith([]), { clock: () => times.shift() ?? START }).sync.run(USER);
    expect(store.saved[0]?.finishedAt).toEqual(store.saved[0]?.startedAt);
  });
});

describe('sync service failures', () => {
  it('saves a failed run with the Garmin message and keeps the activities stored before it', async () => {
    const store = fakeStore();
    const garmin = garminWith([
      [activityRow({ garminId: 1 }), activityRow({ garminId: 2 })],
      new GarminError('timeout', 'Garmin did not answer within 30 seconds'),
    ]);
    const { sync, log } = service(store, garmin);
    const run = await sync.run(USER);
    expect(run).toMatchObject({
      isSuccess: false,
      error: 'Garmin did not answer within 30 seconds',
      newCount: 2,
      updatedCount: 0,
    });
    expect(store.upserts).toHaveLength(1);
    expect(log.error).not.toHaveBeenCalled();
  });

  it.each([
    ['a rejected key', new GarminError('rejected_key', 'Garmin rejected the API key')],
    ['an unreachable Garmin', new GarminError('unreachable', 'Could not reach Garmin')],
  ])('saves a failed run for %s', async (_label, error) => {
    const store = fakeStore();
    const run = await service(store, garminWith([error])).sync.run(USER);
    expect(run).toMatchObject({ isSuccess: false, error: error.message, newCount: 0 });
  });

  it('hides the details of an unexpected error and logs them', async () => {
    const store = fakeStore({
      upsert: () => {
        throw new Error('connection to server at 10.0.0.5 failed, password=hunter2');
      },
    });
    const { sync, log } = service(store, garminWith([[activityRow()]]));
    const run = await sync.run(USER);
    expect(run.isSuccess).toBe(false);
    expect(run.error).toBe('Sync failed unexpectedly. Check the server log for details.');
    expect(run.error).not.toContain('hunter2');
    expect(log.error).toHaveBeenCalledOnce();
  });

  it('lets the error out when the failed run cannot be saved, and allows the next run', async () => {
    const failing = fakeStore({ failSaving: true });
    const { sync } = service(failing, garminWith([]));
    await expect(sync.run(USER)).rejects.toThrow('database is down');
    const next = service(fakeStore(), garminWith([])).sync;
    await expect(next.run(USER)).resolves.toMatchObject({ isSuccess: true });
    // Same service again: the lock was released.
    await expect(sync.run(USER)).rejects.toThrow('database is down');
  });
});

describe('sync service concurrency', () => {
  it('rejects a second run while one is in progress and reports it as running', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const garmin: ActivitySource = {
      activityPages: () =>
        (async function* () {
          await gate;
          yield [activityRow()];
        })(),
    };
    const { sync } = service(fakeStore(), garmin);
    const first = sync.run(USER);
    await expect(sync.run(USER)).rejects.toBeInstanceOf(SyncInProgressError);
    expect((await sync.status(USER, 10)).isRunning).toBe(true);
    release();
    await first;
    expect((await sync.status(USER, 10)).isRunning).toBe(false);
    await expect(sync.run(USER)).resolves.toMatchObject({ isSuccess: true });
  });

  it('allows a new run after a failed one', async () => {
    const { sync } = service(fakeStore(), garminWith([new GarminError('timeout', 'slow')]));
    await sync.run(USER);
    await expect(sync.run(USER)).resolves.toMatchObject({ isSuccess: false });
  });
});

describe('sync service status', () => {
  it('returns whether a run is going and the saved runs', async () => {
    const store = fakeStore();
    const { sync } = service(store, garminWith([]));
    await sync.run(USER);
    const status = await sync.status(USER, 10);
    expect(status.isRunning).toBe(false);
    expect(status.runs).toHaveLength(1);
  });
});

describe('sync service users', () => {
  it('fetches with the key of the user and stores for that user', async () => {
    const store = fakeStore();
    const garmin = garminWith([[activityRow()]]);
    const { sync } = service(store, garmin);
    await sync.run(OTHER);
    expect(garmin.keys).toEqual(['key-b']);
    expect(store.upsertUsers).toEqual([OTHER]);
    expect(store.saved[0]?.userId).toBe(OTHER);
    expect(store.lastSuccessUsers).toEqual([OTHER]);
  });

  it('rejects an unknown user without calling Garmin or saving a run', async () => {
    const store = fakeStore();
    const garmin = garminWith([]);
    const { sync } = service(store, garmin);
    await expect(sync.run('00000000-0000-4000-8000-0000000000cc')).rejects.toBeInstanceOf(
      SyncUserNotFoundError,
    );
    expect(garmin.keys).toEqual([]);
    expect(store.saved).toEqual([]);
    // The lock is released, so the next user can sync.
    await expect(sync.run(USER)).resolves.toMatchObject({ isSuccess: true });
  });

  it('rejects a second sync from another user while one runs', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const garmin: ActivitySource = {
      activityPages: () =>
        (async function* () {
          await gate;
          yield [activityRow()];
        })(),
    };
    const { sync } = service(fakeStore(), garmin);
    const first = sync.run(USER);
    await expect(sync.run(OTHER)).rejects.toBeInstanceOf(SyncInProgressError);
    expect((await sync.status(USER, 10)).isRunning).toBe(true);
    expect((await sync.status(OTHER, 10)).isRunning).toBe(false);
    expect(sync.runningUserId()).toBe(USER);
    release();
    await first;
  });

  it('lists only the runs of the user', async () => {
    const { sync } = service(fakeStore(), garminWith([]));
    await sync.run(USER);
    await sync.run(OTHER);
    expect((await sync.status(OTHER, 10)).runs).toHaveLength(1);
    expect((await sync.status(USER, 10)).runs).toHaveLength(1);
  });
});

describe('sync service cancel', () => {
  // A source that waits for the abort, as a real request does.
  function hangingGarmin(): ActivitySource {
    return {
      activityPages: (_key, _since, signal) =>
        (async function* () {
          yield [activityRow()];
          await new Promise((_resolve, reject) => {
            signal?.addEventListener('abort', () => reject(new Error('aborted')));
          });
        })(),
    };
  }

  it('aborts the sync of the removed user, saves no run and releases the lock', async () => {
    const keys: Record<string, string> = { [USER]: 'key-a' };
    const store = fakeStore({ keys });
    const { sync } = service(store, hangingGarmin());
    const running = sync.run(USER);
    await vi.waitFor(() => expect(store.upserts).toHaveLength(1));
    delete keys[USER];
    sync.cancel(USER);
    await expect(running).rejects.toBeInstanceOf(SyncUserNotFoundError);
    expect(store.saved).toEqual([]);
    expect((await sync.status(USER, 10)).isRunning).toBe(false);
  });

  it('does not abort the sync of another user', async () => {
    const store = fakeStore();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const garmin: ActivitySource = {
      activityPages: () =>
        (async function* () {
          await gate;
          yield [activityRow()];
        })(),
    };
    const { sync } = service(store, garmin);
    const running = sync.run(USER);
    sync.cancel(OTHER);
    release();
    await expect(running).resolves.toMatchObject({ isSuccess: true });
  });

  it('ignores a cancel while no sync runs', () => {
    const { sync } = service(fakeStore(), garminWith([]));
    expect(() => sync.cancel(USER)).not.toThrow();
  });

  it('saves no run when the user is gone at the end, even without an abort', async () => {
    const keys: Record<string, string> = { [USER]: 'key-a' };
    const store = fakeStore({
      keys,
      upsert: (rows) => {
        delete keys[USER];
        return { newCount: rows.length, updatedCount: 0 };
      },
    });
    const { sync } = service(store, garminWith([[activityRow()]]));
    await expect(sync.run(USER)).rejects.toBeInstanceOf(SyncUserNotFoundError);
    expect(store.saved).toEqual([]);
  });
});
