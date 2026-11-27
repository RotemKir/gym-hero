import { randomUUID } from 'node:crypto';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  exerciseSchema,
  workoutSchema,
  type WorkoutBody,
  type WorkoutItemBody,
  type WorkoutSetBody,
} from '@gym-hero/shared';
import { activityRow } from '../../test/activity-fixtures.ts';
import { insertUser } from '../../test/user-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { buildApp } from '../app.ts';
import { createDatabase } from '../db/client.ts';
import { activity, activitySet } from '../db/schema.ts';
import { upsertActivities } from '../repositories/activity-repository.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

let userId: string;

beforeEach(async () => {
  await resetDatabase(db);
  userId = await insertUser(db);
});
afterAll(() => connection.close());

async function call(
  method: 'GET' | 'POST' | 'PUT',
  url: string,
  options: { payload?: unknown; headers?: Record<string, string> } = {},
) {
  const app = buildApp(db);
  const hasBody = options.payload !== undefined;
  const response = await app.inject({
    method,
    url,
    headers: { ...(hasBody ? { 'content-type': 'application/json' } : {}), ...options.headers },
    ...(hasBody ? { payload: JSON.stringify(options.payload) } : {}),
  });
  await app.close();
  return response;
}

async function seedActivity(overrides: Parameters<typeof activityRow>[0] = {}) {
  const values = activityRow(overrides);
  await upsertActivities(db, userId, [values]);
  const [row] = await db
    .select({ id: activity.id })
    .from(activity)
    .where(eq(activity.garminId, values.garminId));
  if (!row) {
    throw new Error('The activity was not seeded');
  }
  return row.id;
}

async function makeExercise(name: string) {
  const response = await call('POST', '/api/exercises', { payload: { name } });
  return exerciseSchema.parse(response.json()).id;
}

const errorCode = (body: unknown) =>
  z.object({ error: z.object({ code: z.string() }) }).parse(body).error.code;

const put = (activityId: string, body: unknown, version: number | string = 0) =>
  call('PUT', `/api/users/${userId}/activities/${activityId}/workout`, {
    payload: body,
    headers: { 'if-match': typeof version === 'number' ? `"${version}"` : version },
  });

const get = (activityId: string) =>
  call('GET', `/api/users/${userId}/activities/${activityId}/workout`);

const workoutOf = (response: { json: () => unknown }) => workoutSchema.parse(response.json());

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

function setBody(exerciseId: string, extra: Partial<WorkoutSetBody> = {}): WorkoutSetBody {
  return {
    id: randomUUID(),
    exerciseId,
    repetitions: null,
    durationSeconds: null,
    rounds: null,
    weightKg: null,
    weightCount: null,
    ...extra,
  };
}

const plain = (exerciseId: string, extra: Partial<WorkoutSetBody> = {}): WorkoutItemBody => ({
  type: 'set',
  set: setBody(exerciseId, extra),
});

function superset(
  exerciseId: string,
  count: number,
  values: { rounds?: number | null; durationSeconds?: number | null } = {},
  setExtra: Partial<WorkoutSetBody> = {},
): WorkoutItemBody {
  return {
    type: 'superset',
    id: randomUUID(),
    rounds: values.rounds ?? null,
    durationSeconds: values.durationSeconds ?? null,
    sets: Array.from({ length: count }, () => setBody(exerciseId, setExtra)),
  };
}

const body = (...items: WorkoutItemBody[]): WorkoutBody => ({ items });

async function strengthActivity() {
  return { id: await seedActivity(), exerciseId: await makeExercise('Squat') };
}

describe('GET workout', () => {
  it('answers empty items and ETag "0" for an activity with no sets', async () => {
    const { id } = await strengthActivity();
    const response = await get(id);
    expect(response.statusCode).toBe(200);
    expect(response.headers.etag).toBe('"0"');
    expect(workoutOf(response)).toEqual({ activityId: id, items: [] });
  });

  it('answers 404 for an unknown or malformed activity', async () => {
    expect((await get(UNKNOWN_ID)).statusCode).toBe(404);
    const malformed = await get('not-an-id');
    expect(malformed.statusCode).toBe(404);
    expect(errorCode(malformed.json())).toBe('activity_not_found');
  });

  it('answers an activity that is not strength with empty items', async () => {
    const id = await seedActivity({ type: 'running', garminId: 5 });
    expect(workoutOf(await get(id)).items).toEqual([]);
  });
});

describe('PUT workout', () => {
  it('saves the items in order, answers the workout and the new ETag, and a GET matches', async () => {
    const { id, exerciseId } = await strengthActivity();
    const bench = await makeExercise('Bench press');
    const items = [
      plain(exerciseId, { repetitions: 10, rounds: 3, weightKg: 20, weightCount: 2 }),
      superset(bench, 2, { rounds: 3 }, { durationSeconds: 40 }),
      plain(bench, { durationSeconds: 30 }),
    ];
    const saved = await put(id, body(...items), 0);
    expect(saved.statusCode).toBe(200);
    expect(saved.headers.etag).toBe('"1"');
    const workout = workoutOf(saved);
    expect(workout.items.map((item) => item.type)).toEqual(['set', 'superset', 'set']);
    const [first, block, last] = workout.items;
    expect(first?.type === 'set' && first.set).toMatchObject({
      exerciseName: 'Squat',
      repetitions: 10,
      rounds: 3,
      weightKg: 20,
      weightCount: 2,
    });
    expect(block).toMatchObject({ type: 'superset', rounds: 3, durationSeconds: null });
    expect(block?.type === 'superset' && block.sets.map((set) => set.durationSeconds)).toEqual([
      40, 40,
    ]);
    expect(last?.type === 'set' && last.set.exerciseName).toBe('Bench press');
    const reread = await get(id);
    expect(reread.headers.etag).toBe('"1"');
    expect(workoutOf(reread)).toEqual(workout);
  });

  it('keeps the ids the client chose', async () => {
    const { id, exerciseId } = await strengthActivity();
    const item = plain(exerciseId);
    await put(id, body(item), 0);
    const [stored] = workoutOf(await get(id)).items;
    expect(stored?.type === 'set' && stored.set.id).toBe(item.type === 'set' && item.set.id);
  });

  it('stores positions 0 to n-1 across plain sets and supersets', async () => {
    const { id, exerciseId } = await strengthActivity();
    await put(id, body(plain(exerciseId), superset(exerciseId, 3), plain(exerciseId)), 0);
    const rows = await db
      .select({ position: activitySet.position })
      .from(activitySet)
      .orderBy(asc(activitySet.position));
    expect(rows.map((row) => row.position)).toEqual([0, 1, 2, 3, 4]);
  });

  it('replaces the previous workout and applies a new order', async () => {
    const { id, exerciseId } = await strengthActivity();
    const first = plain(exerciseId, { repetitions: 1 });
    const second = plain(exerciseId, { repetitions: 2 });
    await put(id, body(first, second), 0);
    await put(id, body(second), 1);
    const [only] = workoutOf(await get(id)).items;
    expect(only?.type === 'set' && only.set.repetitions).toBe(2);
    await put(id, body(), 2);
    expect(workoutOf(await get(id)).items).toEqual([]);
    expect(await db.select().from(activitySet)).toEqual([]);
  });

  it('turns a superset back into plain sets when the next save drops its group', async () => {
    const { id, exerciseId } = await strengthActivity();
    const block = superset(exerciseId, 2, { rounds: 3 });
    await put(id, body(block), 0);
    const sets = block.type === 'superset' ? block.sets : [];
    await put(id, body(...sets.map((set): WorkoutItemBody => ({ type: 'set', set }))), 1);
    expect(workoutOf(await get(id)).items.map((item) => item.type)).toEqual(['set', 'set']);
  });

  it('bumps the version by one on every save, also an identical one', async () => {
    const { id, exerciseId } = await strengthActivity();
    const items = body(plain(exerciseId));
    expect((await put(id, items, 0)).headers.etag).toBe('"1"');
    expect((await put(id, items, 1)).headers.etag).toBe('"2"');
    expect((await get(id)).headers.etag).toBe('"2"');
  });

  it('accepts an If-Match with a weak prefix', async () => {
    const { id } = await strengthActivity();
    expect((await put(id, body(), 'W/"0"')).statusCode).toBe(200);
  });

  it('does not change the workout version when a Garmin sync updates the activity', async () => {
    const { id, exerciseId } = await strengthActivity();
    await put(id, body(plain(exerciseId)), 0);
    await upsertActivities(db, userId, [
      activityRow({ name: 'Renamed', rawJson: { changed: true } }),
    ]);
    const [row] = await db.select().from(activity).where(eq(activity.id, id));
    expect(row?.name).toBe('Renamed');
    expect(row?.workoutVersion).toBe(1);
    expect((await get(id)).headers.etag).toBe('"1"');
  });

  describe('errors', () => {
    it('answers 428 without If-Match', async () => {
      const { id } = await strengthActivity();
      const response = await call('PUT', `/api/users/${userId}/activities/${id}/workout`, {
        payload: body(),
      });
      expect(response.statusCode).toBe(428);
      expect(errorCode(response.json())).toBe('precondition_required');
    });

    it('answers 412 for a stale or malformed If-Match and keeps the workout and version', async () => {
      const { id, exerciseId } = await strengthActivity();
      await put(id, body(plain(exerciseId)), 0);
      for (const stale of [0, 5, 'abc', '*', '', 2147483648, '"99999999999999999999999"']) {
        const response = await put(id, body(), stale);
        expect(response.statusCode).toBe(412);
        expect(errorCode(response.json())).toBe('version_mismatch');
      }
      const after = await get(id);
      expect(after.headers.etag).toBe('"1"');
      expect(workoutOf(after).items).toHaveLength(1);
    });

    it('lets only one of two saves with the same version win', async () => {
      const { id, exerciseId } = await strengthActivity();
      const results = await Promise.all([
        put(id, body(plain(exerciseId)), 0),
        put(id, body(plain(exerciseId), plain(exerciseId)), 0),
      ]);
      expect(results.map((response) => response.statusCode).sort((a, b) => a - b)).toEqual([
        200, 412,
      ]);
    });

    it('answers 404 for an unknown or malformed activity', async () => {
      expect((await put(UNKNOWN_ID, body())).statusCode).toBe(404);
      expect((await put('not-an-id', body())).statusCode).toBe(404);
    });

    it.each([
      ['no items', {}],
      ['items that are not a list', { items: 3 }],
      ['an unknown item type', { items: [{ type: 'other' }] }],
      ['a set with both amounts', { items: [{ type: 'set', set: {} }] }],
    ])('answers 400 for %s', async (_name, payload) => {
      const { id } = await strengthActivity();
      const response = await put(id, payload);
      expect(response.statusCode).toBe(400);
      expect(errorCode(response.json())).toBe('invalid_request');
    });

    it('answers 400 for a set with repetitions and time, or a weight with no count', async () => {
      const { id, exerciseId } = await strengthActivity();
      const both = plain(exerciseId, { repetitions: 5, durationSeconds: 30 });
      const half = plain(exerciseId, { weightKg: 10 });
      const outOfRange = plain(exerciseId, { rounds: 21 });
      for (const item of [both, half, outOfRange]) {
        expect((await put(id, body(item))).statusCode).toBe(400);
      }
      expect(workoutOf(await get(id)).items).toEqual([]);
    });

    it('answers 422 not_strength and stores nothing', async () => {
      const id = await seedActivity({ type: 'running', garminId: 5 });
      const exerciseId = await makeExercise('Squat');
      const response = await put(id, body(plain(exerciseId)));
      expect(response.statusCode).toBe(422);
      expect(errorCode(response.json())).toBe('not_strength');
      expect(await db.select().from(activitySet)).toEqual([]);
    });

    it('answers 422 exercise_not_found and keeps the old workout and version', async () => {
      const { id, exerciseId } = await strengthActivity();
      await put(id, body(plain(exerciseId)), 0);
      const response = await put(id, body(plain(exerciseId), plain(UNKNOWN_ID)), 1);
      expect(response.statusCode).toBe(422);
      expect(errorCode(response.json())).toBe('exercise_not_found');
      const after = await get(id);
      expect(after.headers.etag).toBe('"1"');
      expect(workoutOf(after).items).toHaveLength(1);
    });

    it('answers 422 superset_too_small for a superset of one set or none', async () => {
      const { id, exerciseId } = await strengthActivity();
      for (const count of [0, 1]) {
        const response = await put(id, body(superset(exerciseId, count)));
        expect(response.statusCode).toBe(422);
        expect(errorCode(response.json())).toBe('superset_too_small');
      }
    });

    // This is the gap of the old set update: a set could keep the rounds that its superset holds.
    it.each([
      ['rounds', { rounds: 3 }, { rounds: 2 }],
      ['time', { durationSeconds: 60 }, { durationSeconds: 30 }],
    ])(
      'answers 422 superset_value_on_set when a set holds the %s of its superset',
      async (_name, held, own) => {
        const { id, exerciseId } = await strengthActivity();
        const response = await put(id, body(superset(exerciseId, 2, held, own)));
        expect(response.statusCode).toBe(422);
        expect(errorCode(response.json())).toBe('superset_value_on_set');
        expect(await db.select().from(activitySet)).toEqual([]);
      },
    );

    it('answers 422 duplicate_id for a repeated id', async () => {
      const { id, exerciseId } = await strengthActivity();
      const item = plain(exerciseId);
      const response = await put(id, body(item, item));
      expect(response.statusCode).toBe(422);
      expect(errorCode(response.json())).toBe('duplicate_id');
    });

    it('answers 422 id_in_other_activity and leaves the other activity alone', async () => {
      const { id, exerciseId } = await strengthActivity();
      const other = await seedActivity({ garminId: 6 });
      const mine = plain(exerciseId, { repetitions: 7 });
      await put(other, body(mine), 0);
      const setResponse = await put(id, body(mine), 0);
      expect(setResponse.statusCode).toBe(422);
      expect(errorCode(setResponse.json())).toBe('id_in_other_activity');
      const block = superset(exerciseId, 2);
      await put(other, body(block), 1);
      const supersetResponse = await put(id, body(block), 0);
      expect(errorCode(supersetResponse.json())).toBe('id_in_other_activity');
      expect(workoutOf(await get(other)).items.map((item) => item.type)).toEqual(['superset']);
      expect((await get(id)).headers.etag).toBe('"0"');
    });

    it('lets an activity save the ids it already holds', async () => {
      const { id, exerciseId } = await strengthActivity();
      const item = plain(exerciseId);
      await put(id, body(item), 0);
      expect((await put(id, body(item), 1)).statusCode).toBe(200);
    });
  });

  describe('database rules', () => {
    it('refuses two sets at one position of an activity', async () => {
      const { id, exerciseId } = await strengthActivity();
      const insert = (position: number) =>
        db.insert(activitySet).values({ activityId: id, exerciseId, position });
      await insert(0);
      await expect(insert(0)).rejects.toThrow();
      await expect(insert(1)).resolves.toBeDefined();
    });

    it('removes the workout of a deleted activity but keeps the exercise', async () => {
      const { id, exerciseId } = await strengthActivity();
      await put(id, body(plain(exerciseId)), 0);
      await db.delete(activity);
      expect(await db.select().from(activitySet)).toEqual([]);
      const list = await call('GET', '/api/exercises');
      expect(z.object({ items: z.array(z.unknown()) }).parse(list.json()).items).toHaveLength(1);
    });
  });
});

describe('workouts of two users', () => {
  it('answers 404 for the workout of an activity of another user, on read and on save', async () => {
    const { id, exerciseId } = await strengthActivity();
    const otherId = await insertUser(db, 'Blake', 'key-blake');
    const path = `/api/users/${otherId}/activities/${id}/workout`;
    const read = await call('GET', path);
    expect(read.statusCode).toBe(404);
    expect(errorCode(read.json())).toBe('activity_not_found');
    const save = await call('PUT', path, {
      payload: body(plain(exerciseId)),
      headers: { 'if-match': '"0"' },
    });
    expect(save.statusCode).toBe(404);
    // The refused save did not bump the version of the owner.
    expect((await get(id)).headers.etag).toBe('"0"');
  });

  it('answers 404 user_not_found for an unknown user', async () => {
    const { id } = await strengthActivity();
    const path = `/api/users/${randomUUID()}/activities/${id}/workout`;
    const read = await call('GET', path);
    expect(read.statusCode).toBe(404);
    expect(errorCode(read.json())).toBe('user_not_found');
    const save = await call('PUT', path, { payload: body(), headers: { 'if-match': '"0"' } });
    expect(errorCode(save.json())).toBe('user_not_found');
  });

  it('answers 404 user_not_found before it checks the header or the body', async () => {
    const path = `/api/users/${randomUUID()}/activities/${randomUUID()}/workout`;
    const badBody = await call('PUT', path, {
      payload: { items: 3 },
      headers: { 'if-match': '"0"' },
    });
    expect(badBody.statusCode).toBe(404);
    expect(errorCode(badBody.json())).toBe('user_not_found');
    const noHeader = await call('PUT', path, { payload: body() });
    expect(noHeader.statusCode).toBe(404);
    expect(errorCode(noHeader.json())).toBe('user_not_found');
  });
});
