import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { describeError } from '../../test/helpers.ts';
import { activityRow } from '../../test/activity-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { createDatabase } from '../db/client.ts';
import { activity, type NewActivityRow } from '../db/schema.ts';
import { upsertActivities } from './activity-repository.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

beforeEach(() => resetDatabase(db));
afterAll(() => connection.close());

describe('upsertActivities (real Postgres)', () => {
  it('inserts new activities and counts them', async () => {
    const result = await upsertActivities(db, [
      activityRow(),
      activityRow({ garminId: 2, rawJson: { activityId: 2 } }),
    ]);
    expect(result).toEqual({ newCount: 2, updatedCount: 0 });
    expect(await db.select().from(activity)).toHaveLength(2);
  });

  it('stores every column of an activity', async () => {
    await upsertActivities(db, [activityRow()]);
    const [stored] = await db.select().from(activity);
    expect(stored).toEqual({ ...activityRow(), id: stored?.id });
    expect(z.uuid().safeParse(stored?.id).success).toBe(true);
  });

  it('stores an activity that has only the required values', async () => {
    const bare = activityRow({
      calories: null,
      activeCalories: null,
      avgHr: null,
      maxHr: null,
      hrZone1S: null,
      hrZone2S: null,
      hrZone3S: null,
      hrZone4S: null,
      hrZone5S: null,
      aerobicEffect: null,
      anaerobicEffect: null,
      sweatLossMl: null,
    });
    await expect(upsertActivities(db, [bare])).resolves.toEqual({ newCount: 1, updatedCount: 0 });
  });

  it('creates no duplicate when the same activity is synced twice', async () => {
    await upsertActivities(db, [activityRow()]);
    const second = await upsertActivities(db, [activityRow()]);
    expect(second).toEqual({ newCount: 0, updatedCount: 0 });
    expect(await db.select().from(activity)).toHaveLength(1);
  });

  it('updates a stored activity whose raw data changed and keeps its id', async () => {
    await upsertActivities(db, [activityRow()]);
    const [before] = await db.select().from(activity);
    const result = await upsertActivities(db, [
      activityRow({ name: 'Renamed', rawJson: { activityId: 24896201687, changed: true } }),
    ]);
    expect(result).toEqual({ newCount: 0, updatedCount: 1 });
    const [after] = await db.select().from(activity).where(eq(activity.garminId, 24896201687));
    expect(after).toMatchObject({ id: before?.id, name: 'Renamed' });
  });

  it('counts new and updated rows from one batch separately', async () => {
    await upsertActivities(db, [activityRow()]);
    const result = await upsertActivities(db, [
      activityRow({ rawJson: { changed: true } }),
      activityRow({ garminId: 3, rawJson: { activityId: 3 } }),
    ]);
    expect(result).toEqual({ newCount: 1, updatedCount: 1 });
  });

  it('keeps the last version when a batch repeats a Garmin id', async () => {
    const result = await upsertActivities(db, [
      activityRow({ name: 'First' }),
      activityRow({ name: 'Last' }),
    ]);
    expect(result).toEqual({ newCount: 1, updatedCount: 0 });
    expect((await db.select().from(activity))[0]?.name).toBe('Last');
  });

  it('does nothing for an empty batch', async () => {
    await expect(upsertActivities(db, [])).resolves.toEqual({ newCount: 0, updatedCount: 0 });
  });
});

describe('activity constraints (real Postgres)', () => {
  const rejected: [string, Partial<NewActivityRow>, string][] = [
    ['a raw_json that is not an object', { rawJson: [1, 2] }, 'activity_raw_json_is_object'],
    ['a negative duration', { durationS: -1 }, 'activity_duration_non_negative'],
    ['a negative heart rate zone', { hrZone3S: -5 }, 'activity_hr_zones_non_negative'],
    ['an aerobic effect above 5', { aerobicEffect: 5.1 }, 'activity_effects_in_range'],
    ['an anaerobic effect below 0', { anaerobicEffect: -0.1 }, 'activity_effects_in_range'],
    ['negative calories', { calories: -1 }, 'activity_non_negative_amounts'],
    ['negative sweat loss', { sweatLossMl: -1 }, 'activity_non_negative_amounts'],
  ];

  it.each(rejected)('rejects %s', async (_label, overrides, constraint) => {
    const error = await upsertActivities(db, [activityRow(overrides)]).catch((e: unknown) => e);
    expect(describeError(error)).toContain(constraint);
  });

  it('accepts the effect bounds 0 and 5', async () => {
    await expect(
      upsertActivities(db, [activityRow({ aerobicEffect: 0, anaerobicEffect: 5 })]),
    ).resolves.toEqual({ newCount: 1, updatedCount: 0 });
  });
});
