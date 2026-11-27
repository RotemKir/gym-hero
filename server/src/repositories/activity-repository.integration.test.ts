import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { describeError } from '../../test/helpers.ts';
import { activityRow } from '../../test/activity-fixtures.ts';
import { insertUser } from '../../test/user-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { createDatabase } from '../db/client.ts';
import { activity, appUser, type GarminActivityRow } from '../db/schema.ts';
import {
  findActivity,
  findNeighbours,
  listActivities,
  listActivityMetrics,
  listActivityTypes,
  upsertActivities,
} from './activity-repository.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

let userId: string;

beforeEach(async () => {
  await resetDatabase(db);
  userId = await insertUser(db);
});
afterAll(() => connection.close());

// The queries return only the columns the API needs, so the Garmin id is looked up by the row id.
async function garminIdsOf(rows: { id: string }[]): Promise<number[]> {
  const stored = await db.select({ id: activity.id, garminId: activity.garminId }).from(activity);
  return rows.map((row) => stored.find((candidate) => candidate.id === row.id)?.garminId ?? -1);
}

describe('upsertActivities (real Postgres)', () => {
  it('inserts new activities and counts them', async () => {
    const result = await upsertActivities(db, userId, [
      activityRow(),
      activityRow({ garminId: 2, rawJson: { activityId: 2 } }),
    ]);
    expect(result).toEqual({ newCount: 2, updatedCount: 0 });
    expect(await db.select().from(activity)).toHaveLength(2);
  });

  it('stores every column of an activity', async () => {
    await upsertActivities(db, userId, [activityRow()]);
    const [stored] = await db.select().from(activity);
    expect(stored).toEqual({ ...activityRow(), id: stored?.id, userId, workoutVersion: 0 });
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
    await expect(upsertActivities(db, userId, [bare])).resolves.toEqual({
      newCount: 1,
      updatedCount: 0,
    });
  });

  it('creates no duplicate when the same activity is synced twice', async () => {
    await upsertActivities(db, userId, [activityRow()]);
    const second = await upsertActivities(db, userId, [activityRow()]);
    expect(second).toEqual({ newCount: 0, updatedCount: 0 });
    expect(await db.select().from(activity)).toHaveLength(1);
  });

  it('updates a stored activity whose raw data changed and keeps its id', async () => {
    await upsertActivities(db, userId, [activityRow()]);
    const [before] = await db.select().from(activity);
    const result = await upsertActivities(db, userId, [
      activityRow({ name: 'Renamed', rawJson: { activityId: 24896201687, changed: true } }),
    ]);
    expect(result).toEqual({ newCount: 0, updatedCount: 1 });
    const [after] = await db.select().from(activity).where(eq(activity.garminId, 24896201687));
    expect(after).toMatchObject({ id: before?.id, name: 'Renamed' });
  });

  it('updates a stored activity whose mapped values changed under the same raw data', async () => {
    await upsertActivities(db, userId, [activityRow({ calories: 100 })]);
    const result = await upsertActivities(db, userId, [activityRow({ calories: 250 })]);
    expect(result).toEqual({ newCount: 0, updatedCount: 1 });
    const [after] = await db.select().from(activity);
    expect(after?.calories).toBe(250);
  });

  it('counts new and updated rows from one batch separately', async () => {
    await upsertActivities(db, userId, [activityRow()]);
    const result = await upsertActivities(db, userId, [
      activityRow({ rawJson: { changed: true } }),
      activityRow({ garminId: 3, rawJson: { activityId: 3 } }),
    ]);
    expect(result).toEqual({ newCount: 1, updatedCount: 1 });
  });

  it('keeps the last version when a batch repeats a Garmin id', async () => {
    const result = await upsertActivities(db, userId, [
      activityRow({ name: 'First' }),
      activityRow({ name: 'Last' }),
    ]);
    expect(result).toEqual({ newCount: 1, updatedCount: 0 });
    expect((await db.select().from(activity))[0]?.name).toBe('Last');
  });

  it('does nothing for an empty batch', async () => {
    await expect(upsertActivities(db, userId, [])).resolves.toEqual({
      newCount: 0,
      updatedCount: 0,
    });
  });
});

describe('activity constraints (real Postgres)', () => {
  const rejected: [string, Partial<GarminActivityRow>, string][] = [
    ['a raw_json that is not an object', { rawJson: [1, 2] }, 'activity_raw_json_is_object'],
    ['a negative duration', { durationS: -1 }, 'activity_duration_non_negative'],
    ['a negative heart rate zone', { hrZone3S: -5 }, 'activity_hr_zones_non_negative'],
    ['an aerobic effect above 5', { aerobicEffect: 5.1 }, 'activity_effects_in_range'],
    ['an anaerobic effect below 0', { anaerobicEffect: -0.1 }, 'activity_effects_in_range'],
    ['negative calories', { calories: -1 }, 'activity_non_negative_amounts'],
    ['negative sweat loss', { sweatLossMl: -1 }, 'activity_non_negative_amounts'],
  ];

  it.each(rejected)('rejects %s', async (_label, overrides, constraint) => {
    const error = await upsertActivities(db, userId, [activityRow(overrides)]).catch(
      (e: unknown) => e,
    );
    expect(describeError(error)).toContain(constraint);
  });

  it('accepts the effect bounds 0 and 5', async () => {
    await expect(
      upsertActivities(db, userId, [activityRow({ aerobicEffect: 0, anaerobicEffect: 5 })]),
    ).resolves.toEqual({ newCount: 1, updatedCount: 0 });
  });
});

describe('listActivities (real Postgres)', () => {
  // Local start decides the date filter, so the UTC instant is set a day off on purpose.
  async function seed() {
    await upsertActivities(db, userId, [
      activityRow({
        garminId: 1,
        type: 'running',
        startAt: new Date('2026-10-01T05:00:00Z'),
        startLocal: '2026-10-01 08:00:00',
        rawJson: { n: 1 },
      }),
      activityRow({
        garminId: 2,
        type: 'strength_training',
        startAt: new Date('2026-10-01T21:30:00Z'),
        startLocal: '2026-10-02 00:30:00',
        rawJson: { n: 2 },
      }),
      activityRow({
        garminId: 3,
        type: 'yoga',
        startAt: new Date('2026-10-05T10:00:00Z'),
        startLocal: '2026-10-05 13:00:00',
        rawJson: { n: 3 },
      }),
      activityRow({
        garminId: 4,
        type: 'running',
        startAt: new Date('2026-10-09T10:00:00Z'),
        startLocal: '2026-10-09 13:00:00',
        rawJson: { n: 4 },
      }),
    ]);
  }
  const ids = async (query: Parameters<typeof listActivities>[2]) =>
    garminIdsOf((await listActivities(db, userId, query)).rows);
  const all = { types: [], limit: 10, offset: 0 };

  it('lists newest first with the total', async () => {
    await seed();
    const result = await listActivities(db, userId, all);
    expect(await garminIdsOf(result.rows)).toEqual([4, 3, 2, 1]);
    expect(result.total).toBe(4);
  });

  it('leaves the raw Garmin JSON out of the rows', async () => {
    await seed();
    const { rows } = await listActivities(db, userId, all);
    expect(rows.every((row) => !('rawJson' in row))).toBe(true);
  });

  it('returns one page and still counts all matches', async () => {
    await seed();
    const result = await listActivities(db, userId, { ...all, limit: 2, offset: 2 });
    expect(await garminIdsOf(result.rows)).toEqual([2, 1]);
    expect(result.total).toBe(4);
  });

  it('returns no rows beyond the last page but keeps the total', async () => {
    await seed();
    const result = await listActivities(db, userId, { ...all, offset: 40 });
    expect(result).toMatchObject({ rows: [], total: 4 });
  });

  it('filters by any of several types', async () => {
    await seed();
    expect(await ids({ ...all, types: ['yoga', 'strength_training'] })).toEqual([3, 2]);
  });

  it('treats no type as all types', async () => {
    await seed();
    expect(await ids(all)).toHaveLength(4);
  });

  it('includes both ends of the date range by local start date', async () => {
    await seed();
    expect(await ids({ ...all, from: '2026-10-02', to: '2026-10-05' })).toEqual([3, 2]);
  });

  it('uses the local date, not the UTC date', async () => {
    await seed();
    expect(await ids({ ...all, from: '2026-10-01', to: '2026-10-01' })).toEqual([1]);
  });

  it('accepts an open end on either side', async () => {
    await seed();
    expect(await ids({ ...all, from: '2026-10-05' })).toEqual([4, 3]);
    expect(await ids({ ...all, to: '2026-10-02' })).toEqual([2, 1]);
  });

  it('combines the type and date filters', async () => {
    await seed();
    expect(await ids({ ...all, types: ['running'], from: '2026-10-02' })).toEqual([4]);
  });

  it('keeps a stable order for activities that start at the same time', async () => {
    await upsertActivities(db, userId, [
      activityRow({ garminId: 10, rawJson: { n: 10 } }),
      activityRow({ garminId: 11, rawJson: { n: 11 } }),
    ]);
    const first = await ids(all);
    expect(await ids(all)).toEqual(first);
  });
});

describe('listActivityMetrics (real Postgres)', () => {
  async function seed() {
    await upsertActivities(db, userId, [
      activityRow({
        garminId: 1,
        type: 'running',
        startAt: new Date('2026-10-09T10:00:00Z'),
        startLocal: '2026-10-09 13:00:00',
        rawJson: { n: 1 },
      }),
      activityRow({
        garminId: 2,
        type: 'yoga',
        startAt: new Date('2026-10-01T05:00:00Z'),
        startLocal: '2026-10-01 08:00:00',
        rawJson: { n: 2 },
      }),
      activityRow({
        garminId: 3,
        type: 'running',
        startAt: new Date('2026-10-05T10:00:00Z'),
        startLocal: '2026-10-05 13:00:00',
        rawJson: { n: 3 },
      }),
    ]);
  }
  const ids = async (match: Parameters<typeof listActivityMetrics>[2]) =>
    garminIdsOf(await listActivityMetrics(db, userId, match));

  it('lists every match oldest first with no paging', async () => {
    await seed();
    expect(await ids({ types: [] })).toEqual([2, 3, 1]);
  });

  it('leaves the raw Garmin JSON out of the rows', async () => {
    await seed();
    const rows = await listActivityMetrics(db, userId, { types: [] });
    expect(rows.every((row) => !('rawJson' in row))).toBe(true);
  });

  it('filters by type and by inclusive local dates', async () => {
    await seed();
    expect(await ids({ types: ['running'] })).toEqual([3, 1]);
    expect(await ids({ types: [], from: '2026-10-05', to: '2026-10-09' })).toEqual([3, 1]);
    expect(await ids({ types: [], to: '2026-10-01' })).toEqual([2]);
  });

  it('is empty without activities', async () => {
    expect(await ids({ types: [] })).toEqual([]);
  });
});

describe('listActivityTypes (real Postgres)', () => {
  it('lists each stored type once, sorted', async () => {
    await upsertActivities(db, userId, [
      activityRow({ garminId: 1, type: 'yoga', rawJson: { n: 1 } }),
      activityRow({ garminId: 2, type: 'running', rawJson: { n: 2 } }),
      activityRow({ garminId: 3, type: 'yoga', rawJson: { n: 3 } }),
    ]);
    expect(await listActivityTypes(db, userId)).toEqual(['running', 'yoga']);
  });

  it('is empty without activities', async () => {
    expect(await listActivityTypes(db, userId)).toEqual([]);
  });
});

describe('findActivity (real Postgres)', () => {
  it('finds an activity by id', async () => {
    await upsertActivities(db, userId, [activityRow()]);
    const [stored] = await db.select().from(activity);
    const found = await findActivity(db, userId, stored?.id ?? '');
    expect(found).toMatchObject({ id: stored?.id, type: stored?.type, startAt: stored?.startAt });
    expect(found).not.toHaveProperty('rawJson');
  });

  it('returns null for an unknown id', async () => {
    expect(await findActivity(db, userId, '00000000-0000-4000-8000-000000000000')).toBeNull();
  });
});

describe('findNeighbours (real Postgres)', () => {
  // Garmin ids 1 to 4 are oldest first. Odd ones are running and even ones are yoga.
  async function seed() {
    await upsertActivities(
      db,
      userId,
      [1, 2, 3, 4].map((n) =>
        activityRow({
          garminId: n,
          type: n % 2 === 1 ? 'running' : 'yoga',
          startAt: new Date(Date.UTC(2026, 9, n, 10)),
          startLocal: `2026-10-0${n} 13:00:00`,
          rawJson: { n },
        }),
      ),
    );
    const rows = await db.select().from(activity);
    const row = (n: number) => {
      const found = rows.find((candidate) => candidate.garminId === n);
      if (!found) {
        throw new Error(`activity ${n} was not seeded`);
      }
      return found;
    };
    return { row, id: (n: number) => row(n).id };
  }

  it('finds the nearest newer and older activity', async () => {
    const { row, id } = await seed();
    expect(await findNeighbours(db, userId, row(2), { types: [] })).toEqual({
      previousId: id(3),
      nextId: id(1),
    });
  });

  it('answers null at the ends', async () => {
    const { row, id } = await seed();
    expect(await findNeighbours(db, userId, row(4), { types: [] })).toEqual({
      previousId: null,
      nextId: id(3),
    });
    expect(await findNeighbours(db, userId, row(1), { types: [] })).toEqual({
      previousId: id(2),
      nextId: null,
    });
  });

  it('skips activities that do not match the type filter', async () => {
    const { row, id } = await seed();
    expect(await findNeighbours(db, userId, row(2), { types: ['running'] })).toEqual({
      previousId: id(3),
      nextId: id(1),
    });
    expect(await findNeighbours(db, userId, row(3), { types: ['yoga'] })).toEqual({
      previousId: id(4),
      nextId: id(2),
    });
  });

  it('applies the date range to the neighbours', async () => {
    const { row, id } = await seed();
    const range = { types: [], from: '2026-10-02', to: '2026-10-03' };
    expect(await findNeighbours(db, userId, row(2), range)).toEqual({
      previousId: id(3),
      nextId: null,
    });
  });

  it('works when the open activity does not match the filters', async () => {
    const { row, id } = await seed();
    expect(await findNeighbours(db, userId, row(1), { types: ['yoga'] })).toEqual({
      previousId: id(2),
      nextId: null,
    });
  });

  it('has no neighbours when the filtered set holds only the open activity', async () => {
    const { row } = await seed();
    const only = { types: ['yoga'], from: '2026-10-02', to: '2026-10-02' };
    expect(await findNeighbours(db, userId, row(2), only)).toEqual({
      previousId: null,
      nextId: null,
    });
  });

  it('breaks a tie on the start time by id', async () => {
    await upsertActivities(db, userId, [
      activityRow({ garminId: 10, rawJson: { n: 10 } }),
      activityRow({ garminId: 11, rawJson: { n: 11 } }),
    ]);
    const rows = (await db.select().from(activity)).sort((a, b) => a.id.localeCompare(b.id));
    const [low, high] = rows;
    if (!low || !high) {
      throw new Error('two activities were not seeded');
    }
    expect(await findNeighbours(db, userId, low, { types: [] })).toEqual({
      previousId: high.id,
      nextId: null,
    });
    expect(await findNeighbours(db, userId, high, { types: [] })).toEqual({
      previousId: null,
      nextId: low.id,
    });
  });
});

describe('activities of two users (real Postgres)', () => {
  let otherId: string;

  beforeEach(async () => {
    otherId = await insertUser(db, 'Blake', 'key-blake');
  });

  it('stores the same Garmin activity for two users without a clash', async () => {
    await upsertActivities(db, userId, [activityRow()]);
    await expect(upsertActivities(db, otherId, [activityRow()])).resolves.toEqual({
      newCount: 1,
      updatedCount: 0,
    });
    expect(await db.select().from(activity)).toHaveLength(2);
  });

  it('updates only the row of the syncing user', async () => {
    await upsertActivities(db, userId, [activityRow()]);
    await upsertActivities(db, otherId, [activityRow()]);
    await upsertActivities(db, userId, [activityRow({ name: 'Renamed', rawJson: { n: 2 } })]);
    const names = await db.select({ userId: activity.userId, name: activity.name }).from(activity);
    expect(names).toEqual(
      expect.arrayContaining([
        { userId, name: 'Renamed' },
        { userId: otherId, name: 'Strength' },
      ]),
    );
  });

  it('lists, counts, filters and reads types for one user only', async () => {
    await upsertActivities(db, userId, [activityRow({ garminId: 1, type: 'running' })]);
    await upsertActivities(db, otherId, [activityRow({ garminId: 2, type: 'yoga' })]);
    const page = await listActivities(db, userId, { types: [], limit: 10, offset: 0 });
    expect(await garminIdsOf(page.rows)).toEqual([1]);
    expect(page.total).toBe(1);
    expect(await listActivityTypes(db, userId)).toEqual(['running']);
    expect(await garminIdsOf(await listActivityMetrics(db, otherId, { types: [] }))).toEqual([2]);
  });

  it('does not find the activity of another user', async () => {
    await upsertActivities(db, otherId, [activityRow()]);
    const [stored] = await db.select().from(activity);
    expect(await findActivity(db, userId, stored?.id ?? '')).toBeNull();
    expect((await findActivity(db, otherId, stored?.id ?? ''))?.id).toBe(stored?.id);
  });

  it('finds neighbours among the activities of one user', async () => {
    await upsertActivities(db, userId, [
      activityRow({ garminId: 1, startAt: new Date('2026-10-01T10:00:00Z') }),
      activityRow({ garminId: 3, startAt: new Date('2026-10-03T10:00:00Z') }),
    ]);
    await upsertActivities(db, otherId, [
      activityRow({ garminId: 2, startAt: new Date('2026-10-02T10:00:00Z') }),
    ]);
    const mine = await db.select().from(activity).where(eq(activity.userId, userId));
    const first = mine.find((row) => row.garminId === 1);
    const last = mine.find((row) => row.garminId === 3);
    if (!first) {
      throw new Error('The first activity was not seeded');
    }
    expect(await findNeighbours(db, userId, first, { types: [] })).toEqual({
      previousId: last?.id,
      nextId: null,
    });
  });

  it('removes the activities of a removed user and no one else', async () => {
    await upsertActivities(db, userId, [activityRow()]);
    await upsertActivities(db, otherId, [activityRow({ garminId: 2 })]);
    await db.delete(appUser).where(eq(appUser.id, userId));
    const left = await db.select().from(activity);
    expect(left.map((row) => row.userId)).toEqual([otherId]);
  });
});
