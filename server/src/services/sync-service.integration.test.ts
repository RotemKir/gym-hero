import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { insertUser } from '../../test/user-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { createDatabase } from '../db/client.ts';
import { activity, syncRun, type GarminActivityRow } from '../db/schema.ts';
import type { ActivitySource } from '../garmin/garmin-client.ts';
import { GarminError } from '../garmin/garmin-error.ts';
import { mapGarminActivity } from '../garmin/map-activity.ts';
import { createSyncStore } from '../repositories/sync-db-store.ts';
import { createSyncService } from './sync-service.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

let userId: string;

beforeEach(async () => {
  await resetDatabase(db);
  userId = await insertUser(db);
});
afterAll(() => connection.close());

const samplePath = fileURLToPath(
  new URL('../../../docs/samples/garmin/activity-list-sample.json', import.meta.url),
);
// The saved Garmin sample: 4 activities, so no test ever calls the real Garmin API.
const sampleActivities: GarminActivityRow[] = z
  .array(z.unknown())
  .parse(JSON.parse(readFileSync(samplePath, 'utf8')))
  .map(mapGarminActivity);

function garminServing(pages: (GarminActivityRow[] | Error)[]): ActivitySource {
  return {
    activityPages: () =>
      (async function* () {
        for (const page of pages) {
          if (page instanceof Error) {
            throw page;
          }
          yield page;
        }
      })(),
  };
}

let time = Date.parse('2026-11-06T16:00:00Z');
function syncWith(garmin: ActivitySource) {
  return createSyncService({
    store: createSyncStore(db),
    garmin,
    // Each call moves 5 seconds on, so runs get distinct start times.
    clock: () => new Date((time += 5000)),
    log: { error: () => undefined },
  });
}

describe('syncing the saved Garmin sample into a real database', () => {
  it('stores every activity with its id, type, details and raw data', async () => {
    const run = await syncWith(garminServing([sampleActivities])).run(userId);
    expect(run).toMatchObject({ isSuccess: true, newCount: 4, updatedCount: 0 });
    const rows = await db.select().from(activity);
    expect(rows).toHaveLength(4);
    expect(rows.map((row) => row.type).sort()).toEqual([
      'indoor_cardio',
      'running',
      'strength_training',
      'walking',
    ]);
    const strength = rows.find((row) => row.type === 'strength_training');
    expect(strength).toMatchObject({
      garminId: 24896201687,
      durationS: 3574,
      avgHr: 139,
      activeCalories: 414,
      aerobicEffect: 3.8,
    });
    expect(strength?.rawJson).toMatchObject({ activityId: 24896201687 });
  });

  it('creates no duplicate rows when it syncs twice', async () => {
    const garmin = garminServing([sampleActivities]);
    await syncWith(garmin).run(userId);
    const second = await syncWith(garmin).run(userId);
    expect(second).toMatchObject({ isSuccess: true, newCount: 0, updatedCount: 0 });
    expect(await db.select().from(activity)).toHaveLength(4);
  });

  it('records the sync time after a success and does not advance it after a failure', async () => {
    const first = await syncWith(garminServing([sampleActivities])).run(userId);
    const failed = await syncWith(
      garminServing([new GarminError('timeout', 'Garmin did not answer within 30 seconds')]),
    ).run(userId);
    expect(failed).toMatchObject({
      isSuccess: false,
      error: 'Garmin did not answer within 30 seconds',
    });

    const status = await syncWith(garminServing([])).status(userId, 10);
    expect(status.lastSuccess?.id).toBe(first.id);
    expect(status.runs[0]?.id).toBe(failed.id);
    expect(status.runs).toHaveLength(2);
  });

  it('keeps the activities stored before a failure and retries the same period', async () => {
    const [first, ...rest] = sampleActivities;
    if (!first) {
      throw new Error('The sample has no activities');
    }
    const failed = await syncWith(
      garminServing([[first], new GarminError('unreachable', 'Could not reach Garmin')]),
    ).run(userId);
    expect(failed).toMatchObject({ isSuccess: false, newCount: 1 });
    expect(await db.select().from(activity)).toHaveLength(1);

    // No successful run exists yet, so the retry asks Garmin for everything again.
    let requestedSince: Date | null | undefined;
    const retry = {
      activityPages(key: string, since: Date | null) {
        requestedSince = since;
        return garminServing([[first, ...rest]]).activityPages(key, since);
      },
    };
    const run = await syncWith(retry).run(userId);
    expect(requestedSince).toBeNull();
    expect(run).toMatchObject({ isSuccess: true, newCount: 3, updatedCount: 0 });
    expect(await db.select().from(activity)).toHaveLength(4);
  });

  it('saves a successful run with zero counts when there is nothing to sync', async () => {
    const run = await syncWith(garminServing([])).run(userId);
    expect(run).toMatchObject({ isSuccess: true, newCount: 0, updatedCount: 0, error: null });
    expect(await db.select().from(syncRun)).toHaveLength(1);
  });

  it('saves nothing for a run that never reaches its end', async () => {
    const crashing: ActivitySource = {
      activityPages: () => ({
        [Symbol.asyncIterator]: () => ({ next: () => new Promise<never>(() => undefined) }),
      }),
    };
    void syncWith(crashing).run(userId);
    // The run hangs, like a process that dies mid-sync, so nothing may have been saved.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await db.select().from(syncRun)).toHaveLength(0);
  });
});
