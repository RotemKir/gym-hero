import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  activitySetSchema,
  activitySetsResponseSchema,
  exerciseSchema,
  exercisesResponseSchema,
} from '@gym-hero/shared';
import { activityRow } from '../../test/activity-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { buildApp } from '../app.ts';
import { createDatabase } from '../db/client.ts';
import { activity, activitySet } from '../db/schema.ts';
import { upsertActivities } from '../repositories/activity-repository.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

beforeEach(() => resetDatabase(db));
afterAll(() => connection.close());

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

async function call(method: Method, url: string, payload?: Record<string, unknown>) {
  const app = buildApp(db);
  const response = await app.inject(payload ? { method, url, payload } : { method, url });
  await app.close();
  return response;
}

async function seedActivity(overrides: Parameters<typeof activityRow>[0] = {}) {
  const values = activityRow(overrides);
  await upsertActivities(db, [values]);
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
  return exerciseSchema.parse((await call('POST', '/api/exercises', { name })).json()).id;
}

async function addSet(activityId: string, exerciseId: string) {
  const response = await call('POST', `/api/activities/${activityId}/sets`, { exerciseId });
  return activitySetSchema.parse(response.json());
}

async function setNames(activityId: string) {
  const response = await call('GET', `/api/activities/${activityId}/sets`);
  return activitySetsResponseSchema.parse(response.json()).items.map((s) => s.exerciseName);
}

const errorCode = (body: unknown) =>
  z.object({ error: z.object({ code: z.string() }) }).parse(body).error.code;

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

describe('exercises', () => {
  it('creates an exercise with 201 and lists it', async () => {
    const created = await call('POST', '/api/exercises', { name: 'Squat' });
    expect(created.statusCode).toBe(201);
    expect(exerciseSchema.parse(created.json()).name).toBe('Squat');
    const list = await call('GET', '/api/exercises');
    expect(exercisesResponseSchema.parse(list.json()).items.map((e) => e.name)).toEqual(['Squat']);
  });

  it('returns the existing exercise with 200 when the name differs by case and spacing', async () => {
    const first = await makeExercise('Bench press');
    const again = await call('POST', '/api/exercises', { name: '  BENCH   Press ' });
    expect(again.statusCode).toBe(200);
    expect(exerciseSchema.parse(again.json())).toEqual({ id: first, name: 'Bench press' });
    const list = await call('GET', '/api/exercises');
    expect(exercisesResponseSchema.parse(list.json()).items).toHaveLength(1);
  });

  it('stores the name trimmed with inner spaces collapsed', async () => {
    const created = await call('POST', '/api/exercises', { name: '  Overhead   press  ' });
    expect(exerciseSchema.parse(created.json()).name).toBe('Overhead press');
  });

  it('lists exercises sorted by name', async () => {
    await makeExercise('Squat');
    await makeExercise('Bench press');
    await makeExercise('Deadlift');
    const list = await call('GET', '/api/exercises');
    expect(exercisesResponseSchema.parse(list.json()).items.map((e) => e.name)).toEqual([
      'Bench press',
      'Deadlift',
      'Squat',
    ]);
  });

  it.each([{ name: '' }, { name: '   ' }, { name: 'a'.repeat(61) }, {}, { name: 3 }])(
    'rejects %j with 400',
    async (payload) => {
      expect((await call('POST', '/api/exercises', payload)).statusCode).toBe(400);
    },
  );

  it('accepts a name of 60 characters', async () => {
    const response = await call('POST', '/api/exercises', { name: 'a'.repeat(60) });
    expect(response.statusCode).toBe(201);
  });
});

describe('sets of an activity', () => {
  it('starts empty', async () => {
    const id = await seedActivity();
    const response = await call('GET', `/api/activities/${id}/sets`);
    expect(response.statusCode).toBe(200);
    expect(await setNames(id)).toEqual([]);
  });

  it('adds sets in order and allows the same exercise twice', async () => {
    const id = await seedActivity();
    const squat = await makeExercise('Squat');
    const bench = await makeExercise('Bench press');
    const created = await call('POST', `/api/activities/${id}/sets`, { exerciseId: squat });
    expect(created.statusCode).toBe(201);
    await addSet(id, bench);
    await addSet(id, squat);
    expect(await setNames(id)).toEqual(['Squat', 'Bench press', 'Squat']);
  });

  it('updates the exercise of a set and keeps its place', async () => {
    const id = await seedActivity();
    const squat = await makeExercise('Squat');
    const bench = await makeExercise('Bench press');
    const first = await addSet(id, squat);
    await addSet(id, squat);
    const patched = await call('PATCH', `/api/activities/${id}/sets/${first.id}`, {
      exerciseId: bench,
    });
    expect(patched.statusCode).toBe(200);
    expect(activitySetSchema.parse(patched.json())).toMatchObject({
      id: first.id,
      exerciseName: 'Bench press',
    });
    expect(await setNames(id)).toEqual(['Bench press', 'Squat']);
  });

  it('removes a set with 204 and then answers 404', async () => {
    const id = await seedActivity();
    const set = await addSet(id, await makeExercise('Squat'));
    expect((await call('DELETE', `/api/activities/${id}/sets/${set.id}`)).statusCode).toBe(204);
    expect(await setNames(id)).toEqual([]);
    expect((await call('DELETE', `/api/activities/${id}/sets/${set.id}`)).statusCode).toBe(404);
  });

  it('answers 404 for an unknown or malformed activity', async () => {
    const body = { exerciseId: await makeExercise('Squat') };
    expect((await call('GET', `/api/activities/${UNKNOWN_ID}/sets`)).statusCode).toBe(404);
    expect((await call('GET', '/api/activities/nope/sets')).statusCode).toBe(404);
    expect((await call('POST', `/api/activities/${UNKNOWN_ID}/sets`, body)).statusCode).toBe(404);
    expect((await call('POST', '/api/activities/nope/sets', body)).statusCode).toBe(404);
  });

  it('answers 404 for an unknown exercise', async () => {
    const id = await seedActivity();
    const set = await addSet(id, await makeExercise('Squat'));
    const body = { exerciseId: UNKNOWN_ID };
    expect((await call('POST', `/api/activities/${id}/sets`, body)).statusCode).toBe(404);
    expect((await call('PATCH', `/api/activities/${id}/sets/${set.id}`, body)).statusCode).toBe(
      404,
    );
  });

  it('answers 404 for an unknown or malformed set, or a set of another activity', async () => {
    const id = await seedActivity();
    const other = await seedActivity({ garminId: 2, rawJson: { n: 2 } });
    const squat = await makeExercise('Squat');
    const set = await addSet(id, squat);
    const body = { exerciseId: squat };
    const patch = (activityId: string, setId: string) =>
      call('PATCH', `/api/activities/${activityId}/sets/${setId}`, body);
    expect((await patch(id, UNKNOWN_ID)).statusCode).toBe(404);
    expect((await patch(id, 'nope')).statusCode).toBe(404);
    expect((await patch('nope', set.id)).statusCode).toBe(404);
    expect((await patch(other, set.id)).statusCode).toBe(404);
    expect((await call('DELETE', `/api/activities/${other}/sets/${set.id}`)).statusCode).toBe(404);
    expect((await call('DELETE', `/api/activities/${id}/sets/nope`)).statusCode).toBe(404);
    expect(await setNames(id)).toEqual(['Squat']);
  });

  it('answers 422 and stores nothing when the activity is not strength', async () => {
    const id = await seedActivity({ type: 'running' });
    const body = { exerciseId: await makeExercise('Squat') };
    expect((await call('POST', `/api/activities/${id}/sets`, body)).statusCode).toBe(422);
    expect(await setNames(id)).toEqual([]);
  });

  it('answers 400 for a body without a valid exercise id', async () => {
    const id = await seedActivity();
    expect((await call('POST', `/api/activities/${id}/sets`, {})).statusCode).toBe(400);
    const patch = await call('PATCH', `/api/activities/${id}/sets/${UNKNOWN_ID}`, {
      exerciseId: 'x',
    });
    expect(patch.statusCode).toBe(400);
  });

  it('starts a set with no repetitions, time or rounds', async () => {
    const id = await seedActivity();
    const set = await addSet(id, await makeExercise('Squat'));
    expect(set).toMatchObject({ repetitions: null, durationSeconds: null, rounds: null });
  });

  it('adds a set with repetitions and rounds', async () => {
    const id = await seedActivity();
    const body = { exerciseId: await makeExercise('Squat'), repetitions: 10, rounds: 3 };
    const created = await call('POST', `/api/activities/${id}/sets`, body);
    expect(created.statusCode).toBe(201);
    expect(activitySetSchema.parse(created.json())).toMatchObject({
      repetitions: 10,
      durationSeconds: null,
      rounds: 3,
    });
  });

  it('adds a set with time and rounds', async () => {
    const id = await seedActivity();
    const body = { exerciseId: await makeExercise('Plank'), durationSeconds: 45, rounds: 3 };
    const created = await call('POST', `/api/activities/${id}/sets`, body);
    expect(activitySetSchema.parse(created.json())).toMatchObject({
      repetitions: null,
      durationSeconds: 45,
      rounds: 3,
    });
  });

  it('lists the values of each set', async () => {
    const id = await seedActivity();
    const exerciseId = await makeExercise('Squat');
    await call('POST', `/api/activities/${id}/sets`, { exerciseId, repetitions: 8, rounds: 4 });
    const list = await call('GET', `/api/activities/${id}/sets`);
    expect(activitySetsResponseSchema.parse(list.json()).items[0]).toMatchObject({
      repetitions: 8,
      durationSeconds: null,
      rounds: 4,
    });
  });

  it('answers 400 and stores nothing for a value out of range or both amounts', async () => {
    const id = await seedActivity();
    const exerciseId = await makeExercise('Squat');
    const bad = [
      { repetitions: 0 },
      { repetitions: 101 },
      { durationSeconds: 601 },
      { rounds: 21 },
      { rounds: 2.5 },
      { rounds: '3' },
      { repetitions: 10, durationSeconds: 45 },
    ];
    for (const extra of bad) {
      const response = await call('POST', `/api/activities/${id}/sets`, { exerciseId, ...extra });
      expect(response.statusCode, JSON.stringify(extra)).toBe(400);
    }
    expect(await setNames(id)).toEqual([]);
  });

  it('changes only the fields in a PATCH body', async () => {
    const id = await seedActivity();
    const exerciseId = await makeExercise('Squat');
    const created = await call('POST', `/api/activities/${id}/sets`, {
      exerciseId,
      repetitions: 10,
      rounds: 3,
    });
    const set = activitySetSchema.parse(created.json());
    const patched = await call('PATCH', `/api/activities/${id}/sets/${set.id}`, { rounds: 5 });
    expect(activitySetSchema.parse(patched.json())).toMatchObject({
      exerciseName: 'Squat',
      repetitions: 10,
      durationSeconds: null,
      rounds: 5,
    });
  });

  it('clears a value with null', async () => {
    const id = await seedActivity();
    const exerciseId = await makeExercise('Squat');
    const created = await call('POST', `/api/activities/${id}/sets`, {
      exerciseId,
      repetitions: 10,
      rounds: 3,
    });
    const set = activitySetSchema.parse(created.json());
    const patched = await call('PATCH', `/api/activities/${id}/sets/${set.id}`, {
      repetitions: null,
      rounds: null,
    });
    expect(activitySetSchema.parse(patched.json())).toMatchObject({
      repetitions: null,
      durationSeconds: null,
      rounds: null,
    });
  });

  it('clears the other amount when one is entered alone', async () => {
    const id = await seedActivity();
    const exerciseId = await makeExercise('Squat');
    const created = await call('POST', `/api/activities/${id}/sets`, {
      exerciseId,
      repetitions: 10,
    });
    const set = activitySetSchema.parse(created.json());
    const url = `/api/activities/${id}/sets/${set.id}`;
    const toTime = await call('PATCH', url, { durationSeconds: 30 });
    expect(activitySetSchema.parse(toTime.json())).toMatchObject({
      repetitions: null,
      durationSeconds: 30,
    });
    const toReps = await call('PATCH', url, { repetitions: 12 });
    expect(activitySetSchema.parse(toReps.json())).toMatchObject({
      repetitions: 12,
      durationSeconds: null,
    });
  });

  it('saves all four fields sent by the popup in one PATCH', async () => {
    const id = await seedActivity();
    const squat = await makeExercise('Squat');
    const plank = await makeExercise('Plank');
    const set = await addSet(id, squat);
    const patched = await call('PATCH', `/api/activities/${id}/sets/${set.id}`, {
      exerciseId: plank,
      repetitions: null,
      durationSeconds: 45,
      rounds: 3,
    });
    expect(activitySetSchema.parse(patched.json())).toMatchObject({
      exerciseName: 'Plank',
      repetitions: null,
      durationSeconds: 45,
      rounds: 3,
    });
  });

  it('answers 400 to a PATCH that is empty, out of range or sets both amounts', async () => {
    const id = await seedActivity();
    const set = await addSet(id, await makeExercise('Squat'));
    const url = `/api/activities/${id}/sets/${set.id}`;
    const bad = [
      {},
      { repetitions: 101 },
      { durationSeconds: 0 },
      { rounds: 21 },
      { repetitions: 10, durationSeconds: 45 },
    ];
    for (const payload of bad) {
      expect((await call('PATCH', url, payload)).statusCode, JSON.stringify(payload)).toBe(400);
    }
  });

  it('answers 404 to a PATCH of values for an unknown set', async () => {
    const id = await seedActivity();
    const response = await call('PATCH', `/api/activities/${id}/sets/${UNKNOWN_ID}`, { rounds: 3 });
    expect(response.statusCode).toBe(404);
  });

  it('refuses a pair of amounts and a value out of range at the database', async () => {
    const id = await seedActivity();
    const exerciseId = await makeExercise('Squat');
    const insert = (values: Partial<typeof activitySet.$inferInsert>) =>
      db.insert(activitySet).values({ activityId: id, exerciseId, ...values });
    await expect(insert({ repetitions: 10, durationSeconds: 45 })).rejects.toThrow();
    await expect(insert({ repetitions: 101 })).rejects.toThrow();
    await expect(insert({ durationSeconds: 601 })).rejects.toThrow();
    await expect(insert({ rounds: 0 })).rejects.toThrow();
    await expect(insert({ rounds: 21 })).rejects.toThrow();
    await expect(insert({ repetitions: 10, rounds: 20 })).resolves.toBeDefined();
  });

  it('returns no weight for a new set', async () => {
    const id = await seedActivity();
    const set = await addSet(id, await makeExercise('Squat'));
    expect(set).toMatchObject({ weightKg: null, weightCount: null });
  });

  it('adds a weight with a default count of one and keeps a count of two', async () => {
    const id = await seedActivity();
    const exerciseId = await makeExercise('Curl');
    const url = `/api/activities/${id}/sets`;
    const one = await call('POST', url, { exerciseId, weightKg: 12.5 });
    expect(activitySetSchema.parse(one.json())).toMatchObject({ weightKg: 12.5, weightCount: 1 });
    const two = await call('POST', url, { exerciseId, weightKg: 10, weightCount: 2 });
    expect(activitySetSchema.parse(two.json())).toMatchObject({ weightKg: 10, weightCount: 2 });
  });

  it('sets, changes and clears the weight with PATCH', async () => {
    const id = await seedActivity();
    const set = await addSet(id, await makeExercise('Curl'));
    const url = `/api/activities/${id}/sets/${set.id}`;
    const added = await call('PATCH', url, { weightKg: 20 });
    expect(activitySetSchema.parse(added.json())).toMatchObject({ weightKg: 20, weightCount: 1 });
    const doubled = await call('PATCH', url, { weightCount: 2 });
    expect(activitySetSchema.parse(doubled.json())).toMatchObject({ weightKg: 20, weightCount: 2 });
    const changed = await call('PATCH', url, { weightKg: 22.5 });
    expect(activitySetSchema.parse(changed.json())).toMatchObject({
      weightKg: 22.5,
      weightCount: 2,
    });
    const cleared = await call('PATCH', url, { weightKg: null });
    expect(activitySetSchema.parse(cleared.json())).toMatchObject({
      weightKg: null,
      weightCount: null,
    });
  });

  it('answers 400 for a weight out of range or not a multiple of 0.5', async () => {
    const id = await seedActivity();
    const exerciseId = await makeExercise('Curl');
    const set = await addSet(id, exerciseId);
    for (const weightKg of [2.5, 100.5, 12.3, 0]) {
      const post = await call('POST', `/api/activities/${id}/sets`, { exerciseId, weightKg });
      const patch = await call('PATCH', `/api/activities/${id}/sets/${set.id}`, { weightKg });
      expect([post.statusCode, patch.statusCode]).toEqual([400, 400]);
    }
  });

  it('answers 400 for a count without a weight', async () => {
    const id = await seedActivity();
    const exerciseId = await makeExercise('Curl');
    const set = await addSet(id, exerciseId);
    const post = `/api/activities/${id}/sets`;
    const patch = `/api/activities/${id}/sets/${set.id}`;
    const responses = [
      await call('POST', post, { exerciseId, weightCount: 2 }),
      await call('POST', post, { exerciseId, weightKg: null, weightCount: 2 }),
      await call('PATCH', patch, { weightKg: null, weightCount: 2 }),
      await call('PATCH', patch, { weightCount: 2 }),
      await call('PATCH', patch, { weightKg: 10, weightCount: 3 }),
    ];
    expect(responses.map((response) => response.statusCode)).toEqual([400, 400, 400, 400, 400]);
    expect(errorCode(responses[3]?.json())).toBe('weight_count_without_weight');
  });

  it('refuses a bad weight at the database', async () => {
    const id = await seedActivity();
    const exerciseId = await makeExercise('Squat');
    const insert = (values: Partial<typeof activitySet.$inferInsert>) =>
      db.insert(activitySet).values({ activityId: id, exerciseId, ...values });
    await expect(insert({ weightKg: 12.5 })).rejects.toThrow();
    await expect(insert({ weightCount: 1 })).rejects.toThrow();
    await expect(insert({ weightKg: 2.5, weightCount: 1 })).rejects.toThrow();
    await expect(insert({ weightKg: 100.5, weightCount: 1 })).rejects.toThrow();
    await expect(insert({ weightKg: 12.3, weightCount: 1 })).rejects.toThrow();
    const count3 = sql`insert into activity_set (activity_id, exercise_id, weight_kg, weight_count) values (${id}, ${exerciseId}, 12.5, 3)`;
    await expect(db.execute(count3)).rejects.toThrow();
    await expect(insert({ weightKg: 12.5, weightCount: 2 })).resolves.toBeDefined();
  });

  it('removes the sets of a deleted activity but keeps the exercise', async () => {
    const id = await seedActivity();
    await addSet(id, await makeExercise('Squat'));
    await db.delete(activity);
    expect(await db.select().from(activitySet)).toEqual([]);
    const list = await call('GET', '/api/exercises');
    expect(exercisesResponseSchema.parse(list.json()).items).toHaveLength(1);
  });
});
