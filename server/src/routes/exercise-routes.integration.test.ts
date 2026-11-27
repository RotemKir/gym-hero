import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { exerciseSchema, exerciseWithCountSchema, exercisesResponseSchema } from '@gym-hero/shared';
import { insertUser } from '../../test/user-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { buildApp } from '../app.ts';
import { createDatabase } from '../db/client.ts';
import { activity, activitySet } from '../db/schema.ts';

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

async function makeExercise(name: string) {
  return exerciseSchema.parse((await call('POST', '/api/exercises', { name })).json()).id;
}

const errorCode = (body: unknown) =>
  z.object({ error: z.object({ code: z.string() }) }).parse(body).error.code;

const listNames = async () =>
  exercisesResponseSchema
    .parse((await call('GET', '/api/exercises')).json())
    .items.map((e) => e.name);

// A set that uses the exercise, so the exercise is in use.
async function useExercise(exerciseId: string, count = 1) {
  const userId = await insertUser(db);
  const [row] = await db
    .insert(activity)
    .values({
      userId,
      garminId: Math.floor(Math.random() * 1_000_000_000),
      type: 'strength_training',
      name: 'Strength',
      startAt: new Date('2026-01-01T10:00:00Z'),
      startLocal: '2026-01-01T10:00:00',
      durationS: 3600,
      rawJson: {},
    })
    .returning({ id: activity.id });
  if (!row) {
    throw new Error('The activity was not seeded');
  }
  await db.insert(activitySet).values(
    Array.from({ length: count }, (_, position) => ({
      activityId: row.id,
      exerciseId,
      position,
    })),
  );
}

describe('exercises', () => {
  it('creates an exercise with 201 and lists it with no sets', async () => {
    const created = await call('POST', '/api/exercises', { name: 'Squat' });
    expect(created.statusCode).toBe(201);
    expect(exerciseSchema.parse(created.json()).name).toBe('Squat');
    const list = await call('GET', '/api/exercises');
    expect(
      exercisesResponseSchema.parse(list.json()).items.map((e) => [e.name, e.setCount]),
    ).toEqual([['Squat', 0]]);
  });

  it('answers 409 when the name differs only by case and spacing', async () => {
    await makeExercise('Bench press');
    const again = await call('POST', '/api/exercises', { name: '  BENCH   Press ' });
    expect(again.statusCode).toBe(409);
    expect(errorCode(again.json())).toBe('exercise_name_taken');
    expect(await listNames()).toEqual(['Bench press']);
  });

  it('stores the name trimmed with inner spaces collapsed', async () => {
    const created = await call('POST', '/api/exercises', { name: '  Overhead   press  ' });
    expect(exerciseSchema.parse(created.json()).name).toBe('Overhead press');
  });

  it('lists exercises sorted by name', async () => {
    await makeExercise('Squat');
    await makeExercise('Bench press');
    await makeExercise('Deadlift');
    expect(await listNames()).toEqual(['Bench press', 'Deadlift', 'Squat']);
  });

  it('counts the sets that use each exercise', async () => {
    const used = await makeExercise('Squat');
    await makeExercise('Row');
    await useExercise(used, 3);
    const list = exercisesResponseSchema.parse((await call('GET', '/api/exercises')).json());
    expect(list.items.map((e) => [e.name, e.setCount])).toEqual([
      ['Row', 0],
      ['Squat', 3],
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

describe('GET /api/exercises/:id', () => {
  it('returns the exercise with its set count', async () => {
    const id = await makeExercise('Squat');
    await useExercise(id, 2);
    const response = await call('GET', `/api/exercises/${id}`);
    expect(response.statusCode).toBe(200);
    expect(exerciseWithCountSchema.parse(response.json())).toEqual({
      id,
      name: 'Squat',
      setCount: 2,
    });
  });

  it.each(['00000000-0000-4000-8000-000000000000', 'not-an-id'])(
    'answers 404 for %s',
    async (id) => {
      const response = await call('GET', `/api/exercises/${id}`);
      expect(response.statusCode).toBe(404);
      expect(errorCode(response.json())).toBe('exercise_not_found');
    },
  );
});

describe('PATCH /api/exercises/:id', () => {
  it('renames the exercise and normalises the name', async () => {
    const id = await makeExercise('Squat');
    const response = await call('PATCH', `/api/exercises/${id}`, { name: '  Back   squat ' });
    expect(response.statusCode).toBe(200);
    expect(exerciseWithCountSchema.parse(response.json())).toEqual({
      id,
      name: 'Back squat',
      setCount: 0,
    });
    expect(await listNames()).toEqual(['Back squat']);
  });

  it('shows the new name on the sets that use the exercise', async () => {
    const id = await makeExercise('Squat');
    await useExercise(id);
    await call('PATCH', `/api/exercises/${id}`, { name: 'Back squat' });
    const response = await call('GET', `/api/exercises/${id}`);
    expect(exerciseWithCountSchema.parse(response.json())).toMatchObject({
      name: 'Back squat',
      setCount: 1,
    });
  });

  it('allows a rename that only changes the case of the same exercise', async () => {
    const id = await makeExercise('squat');
    const response = await call('PATCH', `/api/exercises/${id}`, { name: 'Squat' });
    expect(response.statusCode).toBe(200);
    expect(await listNames()).toEqual(['Squat']);
  });

  it('answers 409 when another exercise has the name, ignoring case', async () => {
    await makeExercise('Row');
    const id = await makeExercise('Squat');
    const response = await call('PATCH', `/api/exercises/${id}`, { name: ' ROW ' });
    expect(response.statusCode).toBe(409);
    expect(errorCode(response.json())).toBe('exercise_name_taken');
    expect(await listNames()).toEqual(['Row', 'Squat']);
  });

  it('answers 404 for an unknown id', async () => {
    const response = await call('PATCH', '/api/exercises/00000000-0000-4000-8000-000000000000', {
      name: 'Squat',
    });
    expect(response.statusCode).toBe(404);
  });

  it.each([{ name: '' }, { name: 'a'.repeat(61) }, {}])('rejects %j with 400', async (payload) => {
    const id = await makeExercise('Squat');
    expect((await call('PATCH', `/api/exercises/${id}`, payload)).statusCode).toBe(400);
  });
});

describe('DELETE /api/exercises/:id', () => {
  it('removes an unused exercise with 204', async () => {
    const id = await makeExercise('Squat');
    const response = await call('DELETE', `/api/exercises/${id}`);
    expect(response.statusCode).toBe(204);
    expect(await listNames()).toEqual([]);
  });

  it('answers 409 and keeps an exercise that sets use', async () => {
    const id = await makeExercise('Squat');
    await useExercise(id);
    const response = await call('DELETE', `/api/exercises/${id}`);
    expect(response.statusCode).toBe(409);
    expect(errorCode(response.json())).toBe('exercise_in_use');
    expect(await listNames()).toEqual(['Squat']);
  });

  it.each(['00000000-0000-4000-8000-000000000000', 'not-an-id'])(
    'answers 404 for %s',
    async (id) => {
      expect((await call('DELETE', `/api/exercises/${id}`)).statusCode).toBe(404);
    },
  );
});

describe('PATCH /api/exercises/:id order of checks', () => {
  it('answers 404 for a malformed id before it reads the body', async () => {
    const response = await call('PATCH', '/api/exercises/not-an-id', { name: 3 });
    expect(response.statusCode).toBe(404);
    expect(errorCode(response.json())).toBe('exercise_not_found');
  });
});
