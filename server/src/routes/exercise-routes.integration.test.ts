import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { exerciseSchema, exercisesResponseSchema } from '@gym-hero/shared';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { buildApp } from '../app.ts';
import { createDatabase } from '../db/client.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

beforeEach(() => resetDatabase(db));
afterAll(() => connection.close());

async function call(method: 'GET' | 'POST', url: string, payload?: Record<string, unknown>) {
  const app = buildApp(db);
  const response = await app.inject(payload ? { method, url, payload } : { method, url });
  await app.close();
  return response;
}

async function makeExercise(name: string) {
  return exerciseSchema.parse((await call('POST', '/api/exercises', { name })).json()).id;
}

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
