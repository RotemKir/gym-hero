import { describe, expect, it, vi } from 'vitest';
import { activityRow } from '../../test/activity-fixtures.ts';
import type { NewActivityRow, NewSyncRunRow, SyncRunRow } from '../db/schema.ts';
import type { GarminClient } from '../garmin/garmin-client.ts';
import { GarminError } from '../garmin/garmin-error.ts';
import type { UpsertResult } from '../repositories/activity-repository.ts';
import { createSyncService, SyncInProgressError, type SyncStore } from './sync-service.ts';

function savedRun(row: NewSyncRunRow, index = 0): SyncRunRow {
  return {
    id: `00000000-0000-4000-8000-00000000000${index}`,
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
  upserts: NewActivityRow[][];
}

function fakeStore(
  options: {
    lastSuccess?: SyncRunRow | null;
    upsert?: (rows: NewActivityRow[]) => UpsertResult;
    failSaving?: boolean;
  } = {},
): FakeStore {
  const saved: NewSyncRunRow[] = [];
  const upserts: NewActivityRow[][] = [];
  return {
    saved,
    upserts,
    findLastSuccess: async () => options.lastSuccess ?? null,
    upsertActivities: async (rows) => {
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
    listRuns: async () => saved.map(savedRun).reverse(),
  };
}

function garminWith(
  pages: (NewActivityRow[] | Error)[],
): GarminClient & { since: (Date | null)[] } {
  const since: (Date | null)[] = [];
  return {
    since,
    activityPages(requestedSince) {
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
const DAY_MS = 24 * 60 * 60 * 1000;

function service(store: SyncStore, garmin: GarminClient, extra: { clock?: () => Date } = {}) {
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
    const run = await sync.run();
    expect(run).toMatchObject({ isSuccess: true, error: null, newCount: 0, updatedCount: 0 });
    expect(store.saved).toHaveLength(1);
  });

  it('stores exactly one activity', async () => {
    const store = fakeStore();
    const { sync } = service(store, garminWith([[activityRow()]]));
    expect(await sync.run()).toMatchObject({ isSuccess: true, newCount: 1, updatedCount: 0 });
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
    expect(await sync.run()).toMatchObject({ newCount: 3, updatedCount: 2 });
    expect(store.upserts).toHaveLength(2);
  });

  it('asks for all activities when there was no previous sync', async () => {
    const garmin = garminWith([]);
    await service(fakeStore(), garmin).sync.run();
    expect(garmin.since).toEqual([null]);
  });

  it('asks for activities since the last successful run, minus a day of overlap', async () => {
    const lastStart = new Date('2026-11-03T19:10:00.000Z');
    const lastSuccess = savedRun({
      startedAt: lastStart,
      finishedAt: new Date(lastStart.getTime() + 3000),
      isSuccess: true,
    });
    const garmin = garminWith([]);
    await service(fakeStore({ lastSuccess }), garmin).sync.run();
    expect(garmin.since).toEqual([new Date(lastStart.getTime() - DAY_MS)]);
  });

  it('records the time the run started, not when it ended', async () => {
    const times = [new Date('2026-11-06T16:42:00.000Z'), new Date('2026-11-06T16:42:09.000Z')];
    const store = fakeStore();
    await service(store, garminWith([]), { clock: () => times.shift() ?? START }).sync.run();
    expect(store.saved[0]?.startedAt).toEqual(new Date('2026-11-06T16:42:00.000Z'));
    expect(store.saved[0]?.finishedAt).toEqual(new Date('2026-11-06T16:42:09.000Z'));
  });

  it('never finishes before it started when the clock goes backwards', async () => {
    const times = [new Date('2026-11-06T16:42:00.000Z'), new Date('2026-11-06T16:41:00.000Z')];
    const store = fakeStore();
    await service(store, garminWith([]), { clock: () => times.shift() ?? START }).sync.run();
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
    const run = await sync.run();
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
    ['a missing key', new GarminError('missing_key', 'GARMIN_API_KEY is not set')],
    ['a rejected key', new GarminError('rejected_key', 'Garmin rejected the API key')],
    ['an unreachable Garmin', new GarminError('unreachable', 'Could not reach Garmin')],
  ])('saves a failed run for %s', async (_label, error) => {
    const store = fakeStore();
    const run = await service(store, garminWith([error])).sync.run();
    expect(run).toMatchObject({ isSuccess: false, error: error.message, newCount: 0 });
  });

  it('hides the details of an unexpected error and logs them', async () => {
    const store = fakeStore({
      upsert: () => {
        throw new Error('connection to server at 10.0.0.5 failed, password=hunter2');
      },
    });
    const { sync, log } = service(store, garminWith([[activityRow()]]));
    const run = await sync.run();
    expect(run.isSuccess).toBe(false);
    expect(run.error).toBe('Sync failed unexpectedly. Check the server log for details.');
    expect(run.error).not.toContain('hunter2');
    expect(log.error).toHaveBeenCalledOnce();
  });

  it('lets the error out when the failed run cannot be saved, and allows the next run', async () => {
    const failing = fakeStore({ failSaving: true });
    const { sync } = service(failing, garminWith([]));
    await expect(sync.run()).rejects.toThrow('database is down');
    const next = service(fakeStore(), garminWith([])).sync;
    await expect(next.run()).resolves.toMatchObject({ isSuccess: true });
    // Same service again: the lock was released.
    await expect(sync.run()).rejects.toThrow('database is down');
  });
});

describe('sync service concurrency', () => {
  it('rejects a second run while one is in progress and reports it as running', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const garmin: GarminClient = {
      activityPages: () =>
        (async function* () {
          await gate;
          yield [activityRow()];
        })(),
    };
    const { sync } = service(fakeStore(), garmin);
    const first = sync.run();
    await expect(sync.run()).rejects.toBeInstanceOf(SyncInProgressError);
    expect((await sync.status(10)).isRunning).toBe(true);
    release();
    await first;
    expect((await sync.status(10)).isRunning).toBe(false);
    await expect(sync.run()).resolves.toMatchObject({ isSuccess: true });
  });

  it('allows a new run after a failed one', async () => {
    const { sync } = service(fakeStore(), garminWith([new GarminError('timeout', 'slow')]));
    await sync.run();
    await expect(sync.run()).resolves.toMatchObject({ isSuccess: false });
  });
});

describe('sync service status', () => {
  it('returns whether a run is going and the saved runs', async () => {
    const store = fakeStore();
    const { sync } = service(store, garminWith([]));
    await sync.run();
    const status = await sync.status(10);
    expect(status.isRunning).toBe(false);
    expect(status.runs).toHaveLength(1);
  });
});
