import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { syncRunSchema, syncRunsResponseSchema } from '@gym-hero/shared';
import { activityRow } from '../../test/activity-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { buildApp } from '../app.ts';
import { createDatabase } from '../db/client.ts';
import type { NewActivityRow } from '../db/schema.ts';
import type { GarminClient } from '../garmin/garmin-client.ts';
import { GarminError } from '../garmin/garmin-error.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

beforeEach(() => resetDatabase(db));
afterAll(() => connection.close());

function garminServing(pages: (NewActivityRow[] | Error)[], gate?: Promise<void>): GarminClient {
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

describe('POST /api/sync', () => {
  it('syncs and answers the saved run in the shared schema', async () => {
    const app = buildApp(db, { garmin: garminServing([[activityRow()]]) });
    const response = await app.inject({ method: 'POST', url: '/api/sync' });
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
    const response = await app.inject({ method: 'POST', url: '/api/sync' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      isSuccess: false,
      error: 'Garmin rejected the API key',
    });
    await app.close();
  });

  it('fails with the missing key message when no Garmin client is wired in', async () => {
    const app = buildApp(db);
    const response = await app.inject({ method: 'POST', url: '/api/sync' });
    const run = syncRunSchema.parse(response.json());
    expect(run.isSuccess).toBe(false);
    expect(run.error).toContain('GARMIN_API_KEY');
    await app.close();
  });

  it('answers 409 in the error shape while a sync is running', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const app = buildApp(db, { garmin: garminServing([], gate) });
    const first = app.inject({ method: 'POST', url: '/api/sync' });
    await new Promise((resolve) => setTimeout(resolve, 50));

    const second = await app.inject({ method: 'POST', url: '/api/sync' });
    expect(second.statusCode).toBe(409);
    expect(second.json()).toEqual({
      error: { code: 'sync_in_progress', message: 'A sync is already running' },
    });
    const status = await app.inject('/api/sync-runs');
    expect(status.json()).toMatchObject({ isRunning: true });

    release();
    expect((await first).statusCode).toBe(200);
    await app.close();
  });
});

describe('GET /api/sync-runs', () => {
  it('answers an empty history before the first sync', async () => {
    const app = buildApp(db);
    const response = await app.inject('/api/sync-runs');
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
    const pages: (NewActivityRow[] | Error)[][] = [
      [[activityRow()]],
      [new GarminError('timeout', 'Garmin did not answer within 30 seconds')],
    ];
    for (const run of pages) {
      const app = buildApp(db, {
        garmin: garminServing(run),
        clock: () => new Date((clock += 10_000)),
      });
      await app.inject({ method: 'POST', url: '/api/sync' });
      await app.close();
    }
    const app = buildApp(db);
    const body = syncRunsResponseSchema.parse((await app.inject('/api/sync-runs')).json());
    expect(body.runs.map((run) => run.isSuccess)).toEqual([false, true]);
    expect(body.lastSuccess?.id).toBe(body.runs[1]?.id);
    await app.close();
  });

  it('honours the limit', async () => {
    const app = buildApp(db);
    await app.inject({ method: 'POST', url: '/api/sync' });
    await app.inject({ method: 'POST', url: '/api/sync' });
    const body = syncRunsResponseSchema.parse((await app.inject('/api/sync-runs?limit=1')).json());
    expect(body.runs).toHaveLength(1);
    await app.close();
  });

  const badLimits: string[] = ['0', '201', 'abc', '1.5'];

  it.each(badLimits)('rejects the limit %s with 400', async (limit) => {
    const app = buildApp(db);
    const response = await app.inject(`/api/sync-runs?limit=${limit}`);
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
