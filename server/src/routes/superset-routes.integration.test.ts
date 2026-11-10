import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  activitySetSchema,
  activitySetsResponseSchema,
  exerciseSchema,
  supersetDetailSchema,
  supersetSchema,
  supersetsResponseSchema,
} from '@gym-hero/shared';
import { z } from 'zod';
import { activityRow } from '../../test/activity-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { buildApp } from '../app.ts';
import { createDatabase } from '../db/client.ts';
import { activity, activitySuperset } from '../db/schema.ts';
import { upsertActivities } from '../repositories/activity-repository.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

beforeEach(() => resetDatabase(db));
afterAll(() => connection.close());

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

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

type SetIds = [string, string, string, string];

// Only the first `count` ids exist and the others are empty. The tuple lets a test name them directly.
async function makeSets(activityId: string, count: number): Promise<SetIds> {
  const created = await call('POST', '/api/exercises', { name: 'Squat' });
  const exerciseId = exerciseSchema.parse(created.json()).id;
  const ids: string[] = [];
  for (let n = 0; n < count; n += 1) {
    const response = await call('POST', `/api/activities/${activityId}/sets`, { exerciseId });
    ids.push(activitySetSchema.parse(response.json()).id);
  }
  const [a = '', b = '', c = '', d = ''] = ids;
  return [a, b, c, d];
}

async function groups(activityId: string) {
  const response = await call('GET', `/api/activities/${activityId}/sets`);
  return activitySetsResponseSchema.parse(response.json()).items.map((s) => s.supersetId);
}

const group = (activityId: string, setIds: string[]) =>
  call('POST', `/api/activities/${activityId}/supersets`, { setIds });

const errorCode = (body: unknown) =>
  z.object({ error: z.object({ code: z.string() }) }).parse(body).error.code;

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

describe('grouping sets', () => {
  it('groups two adjacent sets and returns 201 with the superset', async () => {
    const id = await seedActivity();
    const [a, b, c] = await makeSets(id, 3);
    const response = await group(id, [a, b]);
    expect(response.statusCode).toBe(201);
    const superset = supersetSchema.parse(response.json());
    expect(superset.setIds).toEqual([a, b]);
    expect(await groups(id)).toEqual([superset.id, superset.id, null]);
    expect(c).toBeDefined();
  });

  it('accepts the sets in any order', async () => {
    const id = await seedActivity();
    const [a, b] = await makeSets(id, 2);
    expect((await group(id, [b, a])).statusCode).toBe(201);
  });

  it('answers 422 and groups nothing when the sets are not next to each other', async () => {
    const id = await seedActivity();
    const [a, , c] = await makeSets(id, 3);
    const response = await group(id, [a, c]);
    expect(response.statusCode).toBe(422);
    expect(errorCode(response.json())).toBe('sets_not_adjacent');
    expect(await groups(id)).toEqual([null, null, null]);
  });

  it.each([[0], [1]])('answers 422 for %i sets', async (count) => {
    const id = await seedActivity();
    const sets = await makeSets(id, 2);
    const response = await group(id, sets.slice(0, count));
    expect(response.statusCode).toBe(422);
    expect(errorCode(response.json())).toBe('too_few_sets');
  });

  it('answers 422 for a repeated set', async () => {
    const id = await seedActivity();
    const [a] = await makeSets(id, 2);
    expect((await group(id, [a, a])).statusCode).toBe(422);
  });

  it('answers 422 when a set is already in a superset', async () => {
    const id = await seedActivity();
    const [a, b, c] = await makeSets(id, 3);
    await group(id, [a, b]);
    const response = await group(id, [b, c]);
    expect(response.statusCode).toBe(422);
    expect(errorCode(response.json())).toBe('set_in_superset');
  });

  it('answers 422 for a set of another activity', async () => {
    const id = await seedActivity();
    const other = await seedActivity({ garminId: 2, rawJson: { n: 2 } });
    const [a] = await makeSets(id, 1);
    const [b] = await makeSets(other, 1);
    const response = await group(id, [a, b]);
    expect(response.statusCode).toBe(422);
    expect(errorCode(response.json())).toBe('set_other_activity');
  });

  it('answers 404 for an unknown set or activity, and 400 for a bad body', async () => {
    const id = await seedActivity();
    const [a] = await makeSets(id, 1);
    expect((await group(id, [a, UNKNOWN_ID])).statusCode).toBe(404);
    expect((await group(UNKNOWN_ID, [a, a])).statusCode).toBe(404);
    expect((await group('nope', [a, a])).statusCode).toBe(404);
    expect((await call('POST', `/api/activities/${id}/supersets`, {})).statusCode).toBe(400);
  });
});

describe('editing a superset', () => {
  it('adds a set next to it', async () => {
    const id = await seedActivity();
    const [a, b, c] = await makeSets(id, 3);
    const superset = supersetSchema.parse((await group(id, [a, b])).json());
    const response = await call('PUT', `/api/activities/${id}/supersets/${superset.id}`, {
      setIds: [a, b, c],
    });
    expect(response.statusCode).toBe(200);
    expect(await groups(id)).toEqual([superset.id, superset.id, superset.id]);
  });

  it('takes sets out and makes them plain', async () => {
    const id = await seedActivity();
    const [a, b, c] = await makeSets(id, 3);
    const superset = supersetSchema.parse((await group(id, [a, b, c])).json());
    await call('PUT', `/api/activities/${id}/supersets/${superset.id}`, { setIds: [b, c] });
    expect(await groups(id)).toEqual([null, superset.id, superset.id]);
  });

  it('answers 422 for fewer than two sets and keeps the superset', async () => {
    const id = await seedActivity();
    const [a, b] = await makeSets(id, 2);
    const superset = supersetSchema.parse((await group(id, [a, b])).json());
    const response = await call('PUT', `/api/activities/${id}/supersets/${superset.id}`, {
      setIds: [a],
    });
    expect(response.statusCode).toBe(422);
    expect(await groups(id)).toEqual([superset.id, superset.id]);
  });

  it('answers 422 for a gap and for a set of another superset', async () => {
    const id = await seedActivity();
    const [a, b, c, d] = await makeSets(id, 4);
    const first = supersetSchema.parse((await group(id, [a, b])).json());
    await group(id, [c, d]);
    const put = (setIds: string[]) =>
      call('PUT', `/api/activities/${id}/supersets/${first.id}`, { setIds });
    expect((await put([a, b, c])).statusCode).toBe(422);
    expect(errorCode((await put([a, c])).json())).toBe('set_in_superset');
  });

  it('answers 404 for an unknown or malformed superset', async () => {
    const id = await seedActivity();
    const [a, b] = await makeSets(id, 2);
    const body = { setIds: [a, b] };
    expect(
      (await call('PUT', `/api/activities/${id}/supersets/${UNKNOWN_ID}`, body)).statusCode,
    ).toBe(404);
    expect((await call('PUT', `/api/activities/${id}/supersets/nope`, body)).statusCode).toBe(404);
  });
});

describe('ungrouping and removing', () => {
  it('ungroups with 204 and keeps the sets as plain sets', async () => {
    const id = await seedActivity();
    const [a, b] = await makeSets(id, 2);
    const superset = supersetSchema.parse((await group(id, [a, b])).json());
    const url = `/api/activities/${id}/supersets/${superset.id}`;
    expect((await call('DELETE', url)).statusCode).toBe(204);
    expect(await groups(id)).toEqual([null, null]);
    expect((await call('DELETE', url)).statusCode).toBe(404);
  });

  it('answers 404 when ungrouping a superset of another activity', async () => {
    const id = await seedActivity();
    const other = await seedActivity({ garminId: 2, rawJson: { n: 2 } });
    const [a, b] = await makeSets(id, 2);
    const superset = supersetSchema.parse((await group(id, [a, b])).json());
    const response = await call('DELETE', `/api/activities/${other}/supersets/${superset.id}`);
    expect(response.statusCode).toBe(404);
  });

  it('keeps the superset when a set is removed and two remain', async () => {
    const id = await seedActivity();
    const [a, b, c] = await makeSets(id, 3);
    const superset = supersetSchema.parse((await group(id, [a, b, c])).json());
    await call('DELETE', `/api/activities/${id}/sets/${a}`);
    expect(await groups(id)).toEqual([superset.id, superset.id]);
  });

  it('dissolves the superset when a set is removed and one would remain', async () => {
    const id = await seedActivity();
    const [a, b] = await makeSets(id, 2);
    await group(id, [a, b]);
    expect((await call('DELETE', `/api/activities/${id}/sets/${a}`)).statusCode).toBe(204);
    expect(await groups(id)).toEqual([null]);
    expect(await db.select().from(activitySuperset)).toHaveLength(0);
  });

  it('removes a plain set without touching a superset', async () => {
    const id = await seedActivity();
    const [a, b, c] = await makeSets(id, 3);
    const superset = supersetSchema.parse((await group(id, [a, b])).json());
    await call('DELETE', `/api/activities/${id}/sets/${c}`);
    expect(await groups(id)).toEqual([superset.id, superset.id]);
  });
});

const setValues = async (activityId: string) => {
  const response = await call('GET', `/api/activities/${activityId}/sets`);
  return activitySetsResponseSchema
    .parse(response.json())
    .items.map(({ rounds, durationSeconds, repetitions }) => ({
      rounds,
      durationSeconds,
      repetitions,
    }));
};

const setIdsOf = async (activityId: string) =>
  activitySetsResponseSchema
    .parse((await call('GET', `/api/activities/${activityId}/sets`)).json())
    .items.map((set) => set.id);

const supersetsOf = async (activityId: string) => {
  const response = await call('GET', `/api/activities/${activityId}/supersets`);
  return supersetsResponseSchema.parse(response.json()).items;
};

const patchSuperset = (activityId: string, supersetId: string, payload: Record<string, unknown>) =>
  call('PATCH', `/api/activities/${activityId}/supersets/${supersetId}`, payload);

const patchSet = (activityId: string, setId: string, payload: Record<string, unknown>) =>
  call('PATCH', `/api/activities/${activityId}/sets/${setId}`, payload);

// Three sets where the first two are grouped and both hold `withValues`.
async function groupedPair(withValues: Record<string, unknown> = {}) {
  const id = await seedActivity();
  const [a, b, c] = await makeSets(id, 3);
  if (Object.keys(withValues).length > 0) {
    await patchSet(id, a, withValues);
    await patchSet(id, b, withValues);
  }
  const superset = supersetSchema.parse((await group(id, [a, b])).json());
  return { id, c, superset };
}

const empty = { id: '', rounds: null, durationSeconds: null };

describe('listing supersets', () => {
  it('returns each superset with empty values, and an empty list without supersets', async () => {
    const id = await seedActivity();
    expect(await supersetsOf(id)).toEqual([]);
    const [a, b] = await makeSets(id, 2);
    const superset = supersetSchema.parse((await group(id, [a, b])).json());
    expect(await supersetsOf(id)).toEqual([{ ...empty, id: superset.id }]);
  });

  it('answers 404 for an unknown or malformed activity', async () => {
    expect((await call('GET', `/api/activities/${UNKNOWN_ID}/supersets`)).statusCode).toBe(404);
    expect((await call('GET', '/api/activities/nope/supersets')).statusCode).toBe(404);
  });
});

describe('superset rounds and time', () => {
  it('stores rounds and time together and returns the superset', async () => {
    const { id, superset } = await groupedPair();
    const response = await patchSuperset(id, superset.id, { rounds: 3, durationSeconds: 360 });
    expect(response.statusCode).toBe(200);
    expect(supersetDetailSchema.parse(response.json())).toEqual({
      id: superset.id,
      rounds: 3,
      durationSeconds: 360,
    });
    expect(await supersetsOf(id)).toEqual([{ id: superset.id, rounds: 3, durationSeconds: 360 }]);
  });

  it('keeps a missing field and clears a null one', async () => {
    const { id, superset } = await groupedPair();
    await patchSuperset(id, superset.id, { rounds: 3, durationSeconds: 60 });
    await patchSuperset(id, superset.id, { rounds: 4 });
    expect(await supersetsOf(id)).toEqual([{ id: superset.id, rounds: 4, durationSeconds: 60 }]);
    await patchSuperset(id, superset.id, { durationSeconds: null });
    expect(await supersetsOf(id)).toEqual([{ id: superset.id, rounds: 4, durationSeconds: null }]);
  });

  it('clears the rounds of its sets when rounds are entered, and keeps time', async () => {
    const { id, c, superset } = await groupedPair({ rounds: 5, durationSeconds: 30 });
    await patchSet(id, c, { rounds: 2 });
    await patchSuperset(id, superset.id, { rounds: 3 });
    expect(await setValues(id)).toEqual([
      { rounds: null, durationSeconds: 30, repetitions: null },
      { rounds: null, durationSeconds: 30, repetitions: null },
      { rounds: 2, durationSeconds: null, repetitions: null },
    ]);
  });

  it('clears the time of its sets when time is entered, and keeps reps and rounds', async () => {
    const { id, superset } = await groupedPair({ rounds: 5, repetitions: 10 });
    await patchSuperset(id, superset.id, { durationSeconds: 120 });
    expect(await setValues(id)).toEqual([
      { rounds: 5, durationSeconds: null, repetitions: 10 },
      { rounds: 5, durationSeconds: null, repetitions: 10 },
      { rounds: null, durationSeconds: null, repetitions: null },
    ]);
  });

  it('does not bring a cleared value back when the superset value is removed', async () => {
    const { id, superset } = await groupedPair({ rounds: 5 });
    await patchSuperset(id, superset.id, { rounds: 3 });
    await patchSuperset(id, superset.id, { rounds: null });
    expect((await setValues(id))[0]?.rounds).toBeNull();
  });

  it('clears nothing on the sets when a value is removed', async () => {
    const { id, superset } = await groupedPair({ durationSeconds: 30 });
    await patchSuperset(id, superset.id, { rounds: null });
    expect((await setValues(id))[0]?.durationSeconds).toBe(30);
  });

  it.each([
    [{ rounds: 0 }],
    [{ rounds: 21 }],
    [{ rounds: 1.5 }],
    [{ durationSeconds: 0 }],
    [{ durationSeconds: 601 }],
    [{}],
  ])('answers 400 for %j and changes nothing', async (payload) => {
    const { id, superset } = await groupedPair({ rounds: 5 });
    expect((await patchSuperset(id, superset.id, payload)).statusCode).toBe(400);
    expect(await supersetsOf(id)).toEqual([{ ...empty, id: superset.id }]);
    expect((await setValues(id))[0]?.rounds).toBe(5);
  });

  it('accepts the limits', async () => {
    const { id, superset } = await groupedPair();
    const high = { rounds: 20, durationSeconds: 600 };
    const low = { rounds: 1, durationSeconds: 1 };
    expect((await patchSuperset(id, superset.id, high)).statusCode).toBe(200);
    expect((await patchSuperset(id, superset.id, low)).statusCode).toBe(200);
  });

  it('answers 404 for an unknown superset, a malformed id and another activity', async () => {
    const { id, superset } = await groupedPair();
    const other = await seedActivity({ garminId: 2, rawJson: { n: 2 } });
    expect((await patchSuperset(id, UNKNOWN_ID, { rounds: 3 })).statusCode).toBe(404);
    expect((await patchSuperset(id, 'nope', { rounds: 3 })).statusCode).toBe(404);
    expect((await patchSuperset(other, superset.id, { rounds: 3 })).statusCode).toBe(404);
    expect(await supersetsOf(id)).toEqual([{ ...empty, id: superset.id }]);
  });

  it('deletes the values with the superset when it is ungrouped', async () => {
    const { id, superset } = await groupedPair();
    await patchSuperset(id, superset.id, { rounds: 3, durationSeconds: 60 });
    await call('DELETE', `/api/activities/${id}/supersets/${superset.id}`);
    expect(await supersetsOf(id)).toEqual([]);
  });
});

describe('a set that joins a superset with values', () => {
  const joinAll = async (id: string, supersetId: string) =>
    call('PUT', `/api/activities/${id}/supersets/${supersetId}`, { setIds: await setIdsOf(id) });

  it('gives up its rounds when the superset has rounds and keeps its reps', async () => {
    const { id, c, superset } = await groupedPair();
    await patchSuperset(id, superset.id, { rounds: 3 });
    await patchSet(id, c, { rounds: 2, repetitions: 8 });
    expect((await joinAll(id, superset.id)).statusCode).toBe(200);
    expect((await setValues(id))[2]).toEqual({
      rounds: null,
      durationSeconds: null,
      repetitions: 8,
    });
  });

  it('gives up its time when the superset has time and keeps its rounds', async () => {
    const { id, c, superset } = await groupedPair();
    await patchSuperset(id, superset.id, { durationSeconds: 90 });
    await patchSet(id, c, { rounds: 2, durationSeconds: 45 });
    await joinAll(id, superset.id);
    expect((await setValues(id))[2]).toEqual({
      rounds: 2,
      durationSeconds: null,
      repetitions: null,
    });
  });

  it('keeps the values of a set when the superset has none', async () => {
    const { id, c, superset } = await groupedPair();
    await patchSet(id, c, { rounds: 2 });
    await joinAll(id, superset.id);
    expect((await setValues(id))[2]?.rounds).toBe(2);
  });
});
