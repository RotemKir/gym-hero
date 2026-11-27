import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  activityDetailResponseSchema,
  activityListResponseSchema,
  activityMetricsResponseSchema,
  activityTypesResponseSchema,
} from '@gym-hero/shared';
import { activityRow } from '../../test/activity-fixtures.ts';
import { insertUser } from '../../test/user-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { buildApp } from '../app.ts';
import { createDatabase } from '../db/client.ts';
import { upsertActivities } from '../repositories/activity-repository.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

let userId: string;

beforeEach(async () => {
  await resetDatabase(db);
  userId = await insertUser(db);
});
afterAll(() => connection.close());

// Paths are written as /api/activities and are read under the test user.
async function get(url: string, user: string = userId) {
  const app = buildApp(db);
  const response = await app.inject({
    method: 'GET',
    url: url.replace('/api/', `/api/users/${user}/`),
  });
  await app.close();
  return response;
}

async function seedMany(count: number) {
  await upsertActivities(
    db,
    userId,
    Array.from({ length: count }, (_, i) =>
      activityRow({
        garminId: i + 1,
        startAt: new Date(Date.UTC(2026, 9, 1 + i, 10)),
        startLocal: `2026-10-${String(1 + i).padStart(2, '0')} 13:00:00`,
        rawJson: { n: i },
      }),
    ),
  );
}

describe('GET /api/activities', () => {
  it('answers the first 10 newest first with the total', async () => {
    await seedMany(12);
    const response = await get('/api/activities');
    expect(response.statusCode).toBe(200);
    const body = activityListResponseSchema.parse(response.json());
    expect(body.total).toBe(12);
    expect(body.items).toHaveLength(10);
    expect(body.items[0]?.startLocal).toBe('2026-10-12T13:00:00');
  });

  it('pages with limit and offset', async () => {
    await seedMany(12);
    const body = activityListResponseSchema.parse((await get('/api/activities?offset=10')).json());
    expect(body.items).toHaveLength(2);
    expect(body.total).toBe(12);
  });

  it('filters by repeated types and by dates', async () => {
    await upsertActivities(db, userId, [
      activityRow({ garminId: 1, type: 'running', startLocal: '2026-10-01 08:00:00' }),
      activityRow({
        garminId: 2,
        type: 'yoga',
        startLocal: '2026-10-02 08:00:00',
        rawJson: { a: 1 },
      }),
      activityRow({
        garminId: 3,
        type: 'cycling',
        startLocal: '2026-10-03 08:00:00',
        rawJson: { a: 2 },
      }),
    ]);
    const response = await get('/api/activities?types=running&types=yoga&from=2026-10-02');
    const body = activityListResponseSchema.parse(response.json());
    expect(body.items.map((item) => item.type)).toEqual(['yoga']);
  });

  it('answers an empty page when nothing matches', async () => {
    const body = activityListResponseSchema.parse((await get('/api/activities')).json());
    expect(body).toEqual({ items: [], total: 0 });
  });

  it('answers 400 when to is before from', async () => {
    const response = await get('/api/activities?from=2026-10-02&to=2026-10-01');
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'invalid_request' } });
  });

  it('answers 400 for a date that does not exist', async () => {
    const response = await get('/api/activities?from=2026-02-30');
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'invalid_request' } });
  });

  it('answers 400 for a bad limit', async () => {
    expect((await get('/api/activities?limit=0')).statusCode).toBe(400);
  });
});

describe('GET /api/activities/types', () => {
  it('lists the stored types', async () => {
    await upsertActivities(db, userId, [
      activityRow({ garminId: 1, type: 'yoga' }),
      activityRow({ garminId: 2, type: 'running', rawJson: { a: 1 } }),
    ]);
    const body = activityTypesResponseSchema.parse((await get('/api/activities/types')).json());
    expect(body.types).toEqual(['running', 'yoga']);
  });
});

describe('GET /api/activities/metrics', () => {
  it('answers the metric values oldest first and keeps missing values null', async () => {
    await upsertActivities(db, userId, [
      activityRow({
        garminId: 1,
        startAt: new Date('2026-10-02T10:00:00Z'),
        startLocal: '2026-10-02 13:00:00',
        sweatLossMl: null,
      }),
      activityRow({
        garminId: 2,
        startAt: new Date('2026-10-01T10:00:00Z'),
        startLocal: '2026-10-01 13:00:00',
        rawJson: { a: 1 },
      }),
    ]);
    const response = await get('/api/activities/metrics');
    expect(response.statusCode).toBe(200);
    const { items } = activityMetricsResponseSchema.parse(response.json());
    expect(items.map((item) => item.startLocal)).toEqual([
      '2026-10-01T13:00:00',
      '2026-10-02T13:00:00',
    ]);
    expect(items[0]).toMatchObject({ avgHr: 139, sweatLossMl: 917, aerobicEffect: 3.8 });
    expect(items[1]?.sweatLossMl).toBeNull();
  });

  it('is not read as an activity id', async () => {
    expect((await get('/api/activities/metrics')).statusCode).toBe(200);
  });

  it('filters by type and dates', async () => {
    await upsertActivities(db, userId, [
      activityRow({ garminId: 1, type: 'running', startLocal: '2026-10-01 08:00:00' }),
      activityRow({
        garminId: 2,
        type: 'yoga',
        startLocal: '2026-10-02 08:00:00',
        rawJson: { a: 1 },
      }),
    ]);
    const response = await get('/api/activities/metrics?types=yoga&from=2026-10-02&to=2026-10-02');
    const { items } = activityMetricsResponseSchema.parse(response.json());
    expect(items.map((item) => item.type)).toEqual(['yoga']);
  });

  it('answers an empty list when nothing matches', async () => {
    expect(
      activityMetricsResponseSchema.parse((await get('/api/activities/metrics')).json()),
    ).toEqual({
      items: [],
    });
  });

  it('answers 400 when to is before from', async () => {
    const response = await get('/api/activities/metrics?from=2026-10-02&to=2026-10-01');
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'invalid_request' } });
  });

  it('answers 400 for a month above 12', async () => {
    const response = await get('/api/activities/metrics?to=2026-13-45');
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'invalid_request' } });
  });
});

describe('GET /api/activities/:id', () => {
  async function storedId() {
    const list = activityListResponseSchema.parse((await get('/api/activities')).json());
    return list.items[0]?.id ?? '';
  }

  it('answers every detail of an activity', async () => {
    await upsertActivities(db, userId, [activityRow()]);
    const response = await get(`/api/activities/${await storedId()}`);
    expect(response.statusCode).toBe(200);
    expect(activityDetailResponseSchema.parse(response.json())).toMatchObject({
      type: 'strength_training',
      startLocal: '2026-10-29T19:00:59',
      durationS: 3574,
      calories: 497,
      avgHr: 139,
      aerobicEffect: 3.8,
      hrZonesS: [367, 443, 1053, 1363, 346],
    });
  });

  it('answers nulls for missing values and no zones', async () => {
    await upsertActivities(db, userId, [
      activityRow({ calories: null, aerobicEffect: null, hrZone3S: null }),
    ]);
    const response = await get(`/api/activities/${await storedId()}`);
    expect(activityDetailResponseSchema.parse(response.json())).toMatchObject({
      calories: null,
      aerobicEffect: null,
      hrZonesS: null,
    });
  });

  it('answers the neighbours in the grid order and honours the filters', async () => {
    await upsertActivities(
      db,
      userId,
      [
        [1, 'running'],
        [2, 'yoga'],
        [3, 'running'],
      ].map(([n, type]) =>
        activityRow({
          garminId: Number(n),
          type: String(type),
          startAt: new Date(Date.UTC(2026, 9, Number(n), 10)),
          startLocal: `2026-10-0${n} 13:00:00`,
          rawJson: { n },
        }),
      ),
    );
    const list = activityListResponseSchema.parse((await get('/api/activities')).json());
    const [newest, middle, oldest] = list.items;
    const detail = async (url: string) =>
      activityDetailResponseSchema.parse((await get(url)).json());
    expect(await detail(`/api/activities/${middle?.id}`)).toMatchObject({
      previousId: newest?.id,
      nextId: oldest?.id,
    });
    expect(await detail(`/api/activities/${middle?.id}?types=yoga`)).toMatchObject({
      previousId: null,
      nextId: null,
    });
    expect(await detail(`/api/activities/${newest?.id}`)).toMatchObject({ previousId: null });
  });

  it('answers 400 when to is before from', async () => {
    const response = await get(
      '/api/activities/00000000-0000-4000-8000-000000000000?from=2026-10-02&to=2026-10-01',
    );
    expect(response.statusCode).toBe(400);
  });

  it('answers 404 for an unknown id', async () => {
    const response = await get('/api/activities/00000000-0000-4000-8000-000000000000');
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'activity_not_found' } });
  });

  it('answers 404 for a malformed id', async () => {
    expect((await get('/api/activities/abc')).statusCode).toBe(404);
  });
});

describe('activities of two users', () => {
  let otherId: string;

  beforeEach(async () => {
    otherId = await insertUser(db, 'Blake', 'key-blake');
    await upsertActivities(db, userId, [activityRow({ garminId: 1, type: 'running' })]);
    await upsertActivities(db, otherId, [activityRow({ garminId: 2, type: 'yoga' })]);
  });

  it('lists, types and metrics show only the activities of the user in the path', async () => {
    const mine = activityListResponseSchema.parse((await get('/api/activities')).json());
    const theirs = activityListResponseSchema.parse((await get('/api/activities', otherId)).json());
    expect([mine.total, theirs.total]).toEqual([1, 1]);
    expect(mine.items[0]?.type).toBe('running');
    expect(theirs.items[0]?.type).toBe('yoga');
    expect(
      activityTypesResponseSchema.parse((await get('/api/activities/types')).json()).types,
    ).toEqual(['running']);
    expect(
      activityMetricsResponseSchema
        .parse((await get('/api/activities/metrics', otherId)).json())
        .items.map((item) => item.type),
    ).toEqual(['yoga']);
  });

  it('answers 404 for an activity of another user', async () => {
    const theirs = activityListResponseSchema.parse((await get('/api/activities', otherId)).json());
    const response = await get(`/api/activities/${theirs.items[0]?.id}`);
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'activity_not_found' } });
  });

  it('answers 404 user_not_found for an unknown or malformed user on every route', async () => {
    for (const user of [crypto.randomUUID(), 'not-an-id']) {
      for (const path of ['/api/activities', '/api/activities/types', '/api/activities/metrics']) {
        const response = await get(path, user);
        expect(response.statusCode).toBe(404);
        expect(response.json()).toMatchObject({ error: { code: 'user_not_found' } });
      }
      const detail = await get(`/api/activities/${crypto.randomUUID()}`, user);
      expect(detail.json()).toMatchObject({ error: { code: 'user_not_found' } });
    }
  });
});
