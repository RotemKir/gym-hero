import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  syncRunSchema,
  syncRunsResponseSchema,
  userSchema,
  usersResponseSchema,
} from '@gym-hero/shared';
import { activityRow } from '../../test/activity-fixtures.ts';
import { insertUser } from '../../test/user-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { buildApp } from '../app.ts';
import { createDatabase } from '../db/client.ts';
import { activity, exercise, syncRun, type GarminActivityRow } from '../db/schema.ts';
import type { GarminClient } from '../garmin/garmin-client.ts';
import { GarminError } from '../garmin/garmin-error.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

let userId: string;

beforeEach(async () => {
  await resetDatabase(db);
  userId = await insertUser(db);
});
afterAll(() => connection.close());

function garminServing(pages: (GarminActivityRow[] | Error)[], gate?: Promise<void>): GarminClient {
  return {
    testKey: () => Promise.resolve('accepted'),
    activityPages: () =>
      (async function* () {
        await gate;
        for (const page of pages) {
          if (page instanceof Error) {
            throw page;
          }
          yield page;
        }
      })(),
  };
}

describe('POST /api/users/:userId/sync', () => {
  it('syncs and answers the saved run in the shared schema', async () => {
    const app = buildApp(db, { garmin: garminServing([[activityRow()]]) });
    const response = await app.inject({ method: 'POST', url: `/api/users/${userId}/sync` });
    expect(response.statusCode).toBe(200);
    expect(syncRunSchema.parse(response.json())).toMatchObject({
      isSuccess: true,
      error: null,
      newCount: 1,
      updatedCount: 0,
    });
    await app.close();
  });

  it('answers 200 with a failed run when Garmin fails', async () => {
    const error = new GarminError('rejected_key', 'Garmin rejected the API key');
    const app = buildApp(db, { garmin: garminServing([error]) });
    const response = await app.inject({ method: 'POST', url: `/api/users/${userId}/sync` });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      isSuccess: false,
      error: 'Garmin rejected the API key',
    });
    await app.close();
  });

  it('fails as unreachable when no Garmin client is wired in', async () => {
    const app = buildApp(db);
    const response = await app.inject({ method: 'POST', url: `/api/users/${userId}/sync` });
    const run = syncRunSchema.parse(response.json());
    expect(run.isSuccess).toBe(false);
    expect(run.error).toContain('Could not reach Garmin');
    await app.close();
  });

  it('fetches with the key of the user and stores the activities for that user', async () => {
    const otherId = await insertUser(db, 'Blake', 'key-blake');
    const keys: string[] = [];
    const garmin: GarminClient = {
      testKey: () => Promise.resolve('accepted'),
      activityPages: (key) => {
        keys.push(key);
        return garminServing([[activityRow()]]).activityPages(key, null);
      },
    };
    const app = buildApp(db, { garmin });
    await app.inject({ method: 'POST', url: `/api/users/${otherId}/sync` });
    expect(keys).toEqual(['key-blake']);
    expect((await db.select().from(activity)).map((row) => row.userId)).toEqual([otherId]);
    await app.close();
  });

  it('answers 404 for an unknown or malformed user', async () => {
    const app = buildApp(db, { garmin: garminServing([]) });
    for (const id of [crypto.randomUUID(), 'not-an-id']) {
      const response = await app.inject({ method: 'POST', url: `/api/users/${id}/sync` });
      expect(response.statusCode).toBe(404);
      expect(response.json()).toMatchObject({ error: { code: 'user_not_found' } });
    }
    await app.close();
  });

  it('answers 409 in the error shape while a sync is running', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const app = buildApp(db, { garmin: garminServing([], gate) });
    const first = app.inject({ method: 'POST', url: `/api/users/${userId}/sync` });
    await new Promise((resolve) => setTimeout(resolve, 50));

    const second = await app.inject({ method: 'POST', url: `/api/users/${userId}/sync` });
    expect(second.statusCode).toBe(409);
    expect(second.json()).toEqual({
      error: { code: 'sync_in_progress', message: 'A sync is already running' },
    });
    const status = await app.inject(`/api/users/${userId}/sync-runs`);
    expect(status.json()).toMatchObject({ isRunning: true });
    // Another user cannot start a sync either.
    const otherId = await insertUser(db, 'Blake', 'key-blake');
    const third = await app.inject({ method: 'POST', url: `/api/users/${otherId}/sync` });
    expect(third.statusCode).toBe(409);
    // The sync shows on the user it runs for and on no one else.
    const other = await app.inject(`/api/users/${otherId}/sync-runs`);
    expect(other.json()).toMatchObject({ isRunning: false });
    const list = usersResponseSchema.parse((await app.inject('/api/users')).json());
    expect(list.items.map((user) => user.syncStatus)).toEqual(['syncing', 'never']);

    release();
    expect((await first).statusCode).toBe(200);
    await app.close();
  });
});

describe('removing a user during their sync (UC-15)', () => {
  // Stores one page, then waits until the request is aborted, as a slow Garmin does.
  function garminHangingAfterPage(): GarminClient {
    return {
      testKey: () => Promise.resolve('accepted'),
      activityPages: (_key, _since, signal) =>
        (async function* () {
          yield [activityRow()];
          await new Promise((_resolve, reject) => {
            signal?.addEventListener('abort', () => reject(new Error('aborted')));
          });
        })(),
    };
  }

  it('aborts the sync, saves no run, removes only that user and frees the lock', async () => {
    const otherId = await insertUser(db, 'Blake', 'key-blake');
    await db.insert(activity).values({ ...activityRow({ garminId: 999 }), userId: otherId });
    await db.insert(exercise).values({ name: 'Squat', nameKey: 'squat' });
    const app = buildApp(db, { garmin: garminHangingAfterPage() });

    const sync = app.inject({ method: 'POST', url: `/api/users/${userId}/sync` });
    await vi.waitFor(async () => {
      expect(await db.select().from(activity).where(eq(activity.userId, userId))).toHaveLength(1);
    });
    expect((await app.inject({ method: 'DELETE', url: `/api/users/${userId}` })).statusCode).toBe(
      204,
    );

    const response = await sync;
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'user_not_found' } });
    expect(await db.select().from(syncRun)).toEqual([]);
    expect((await db.select().from(activity)).map((row) => row.userId)).toEqual([otherId]);
    expect(await db.select().from(exercise)).toHaveLength(1);
    const status = await app.inject(`/api/users/${otherId}/sync-runs`);
    expect(status.json()).toMatchObject({ isRunning: false });
    await app.close();
  });
});

describe('GET /api/users/:userId/sync-runs', () => {
  it('answers an empty history before the first sync', async () => {
    const app = buildApp(db);
    const response = await app.inject(`/api/users/${userId}/sync-runs`);
    expect(response.statusCode).toBe(200);
    expect(syncRunsResponseSchema.parse(response.json())).toEqual({
      isRunning: false,
      lastSuccess: null,
      runs: [],
    });
    await app.close();
  });

  it('lists runs newest first and names the last success', async () => {
    let clock = Date.parse('2026-11-06T16:00:00Z');
    const pages: (GarminActivityRow[] | Error)[][] = [
      [[activityRow()]],
      [new GarminError('timeout', 'Garmin did not answer within 30 seconds')],
    ];
    for (const run of pages) {
      const app = buildApp(db, {
        garmin: garminServing(run),
        clock: () => new Date((clock += 10_000)),
      });
      await app.inject({ method: 'POST', url: `/api/users/${userId}/sync` });
      await app.close();
    }
    const app = buildApp(db);
    const body = syncRunsResponseSchema.parse(
      (await app.inject(`/api/users/${userId}/sync-runs`)).json(),
    );
    expect(body.runs.map((run) => run.isSuccess)).toEqual([false, true]);
    expect(body.lastSuccess?.id).toBe(body.runs[1]?.id);
    await app.close();
  });

  it('keeps the runs and the last sync time apart for each user', async () => {
    const otherId = await insertUser(db, 'Blake', 'key-blake');
    const app = buildApp(db, { garmin: garminServing([]) });
    await app.inject({ method: 'POST', url: `/api/users/${userId}/sync` });
    const mine = syncRunsResponseSchema.parse(
      (await app.inject(`/api/users/${userId}/sync-runs`)).json(),
    );
    const theirs = syncRunsResponseSchema.parse(
      (await app.inject(`/api/users/${otherId}/sync-runs`)).json(),
    );
    expect(mine.runs).toHaveLength(1);
    expect(mine.lastSuccess).not.toBeNull();
    expect(theirs).toEqual({ isRunning: false, lastSuccess: null, runs: [] });
    await app.close();
  });

  it('gives each user the sync status of their latest run', async () => {
    const failedId = await insertUser(db, 'Blake', 'key-blake');
    await insertUser(db, 'Casey', 'key-casey');
    const clock = Date.parse('2026-11-06T16:00:00Z');
    const runs = [
      { userId, isSuccess: false, error: 'Garmin did not answer', at: 0 },
      { userId, isSuccess: true, error: null, at: 1 },
      { userId: failedId, isSuccess: true, error: null, at: 0 },
      { userId: failedId, isSuccess: false, error: 'Garmin did not answer', at: 1 },
    ];
    await db.insert(syncRun).values(
      runs.map(({ at, ...run }) => ({
        ...run,
        startedAt: new Date(clock + at * 60_000),
        finishedAt: new Date(clock + at * 60_000 + 1000),
      })),
    );
    const app = buildApp(db);
    const list = usersResponseSchema.parse((await app.inject('/api/users')).json());
    expect(list.items.map(({ name, syncStatus }) => [name, syncStatus])).toEqual([
      ['Alex', 'synced'],
      ['Blake', 'error'],
      ['Casey', 'never'],
    ]);
    const one = await app.inject(`/api/users/${failedId}`);
    expect(userSchema.parse(one.json()).syncStatus).toBe('error');
    await app.close();
  });

  it('answers 404 for an unknown user', async () => {
    const app = buildApp(db);
    const response = await app.inject(`/api/users/${crypto.randomUUID()}/sync-runs`);
    expect(response.statusCode).toBe(404);
    await app.close();
  });

  it('honours the limit', async () => {
    const app = buildApp(db);
    await app.inject({ method: 'POST', url: `/api/users/${userId}/sync` });
    await app.inject({ method: 'POST', url: `/api/users/${userId}/sync` });
    const body = syncRunsResponseSchema.parse(
      (await app.inject(`/api/users/${userId}/sync-runs?limit=1`)).json(),
    );
    expect(body.runs).toHaveLength(1);
    await app.close();
  });

  const badLimits: string[] = ['0', '201', 'abc', '1.5'];

  it.each(badLimits)('rejects the limit %s with 400', async (limit) => {
    const app = buildApp(db);
    const response = await app.inject(`/api/users/${userId}/sync-runs?limit=${limit}`);
    expect(response.statusCode).toBe(400);
    const body = z
      .object({
        error: z.object({
          code: z.literal('invalid_request'),
          details: z.object({ limit: z.array(z.string()).min(1) }),
        }),
      })
      .safeParse(response.json());
    expect(body.success).toBe(true);
    await app.close();
  });
});
