import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { userSchema, usersResponseSchema, type KeyTestResult } from '@gym-hero/shared';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { buildApp } from '../app.ts';
import { createDatabase } from '../db/client.ts';
import { appUser } from '../db/schema.ts';
import type { GarminClient } from '../garmin/garmin-client.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

beforeEach(() => resetDatabase(db));
afterAll(() => connection.close());

const FULL_KEY = 'abcd-1234-secret-key-0123456789';
const MASK = `abcd-1234-secr${'•'.repeat(12)}`;
const UNKNOWN_ID = '3f0c1f0e-6a4e-4a53-9a43-6b0f0c1d2e3f';

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

// A fake Garmin that records the keys it is asked about and never calls the network.
function fakeGarmin(result: KeyTestResult = 'accepted') {
  const tested: string[] = [];
  const garmin: GarminClient = {
    testKey: async (key) => {
      tested.push(key);
      return result;
    },
    activityPages: () => ({
      [Symbol.asyncIterator]: () => ({ next: () => Promise.reject(new Error('not used')) }),
    }),
  };
  return { garmin, tested };
}

async function call(
  method: Method,
  url: string,
  payload?: Record<string, unknown>,
  garmin: GarminClient = fakeGarmin().garmin,
) {
  const app = buildApp(db, { garmin });
  const response = await app.inject(payload ? { method, url, payload } : { method, url });
  await app.close();
  return response;
}

const errorCode = (body: unknown) =>
  z.object({ error: z.object({ code: z.string() }) }).parse(body).error.code;

async function makeUser(name: string, garminKey = FULL_KEY) {
  const response = await call('POST', '/api/users', { name, garminKey });
  expect(response.statusCode).toBe(201);
  return userSchema.parse(response.json());
}

const listNames = async () =>
  usersResponseSchema.parse((await call('GET', '/api/users')).json()).items.map((u) => u.name);

describe('POST /api/users', () => {
  it('creates a user and returns the mask, never the key', async () => {
    const response = await call('POST', '/api/users', {
      name: '  Ann   Lee ',
      garminKey: FULL_KEY,
    });
    expect(response.statusCode).toBe(201);
    expect(userSchema.parse(response.json())).toMatchObject({
      name: 'Ann Lee',
      garminKeyMask: MASK,
      syncStatus: 'never',
    });
    expect(response.body).not.toContain(FULL_KEY);
  });

  it('stores the key in the database', async () => {
    await makeUser('Ann');
    const [row] = await db.select().from(appUser);
    expect(row?.garminKey).toBe(FULL_KEY);
  });

  it('does not call Garmin', async () => {
    const { garmin, tested } = fakeGarmin();
    await call('POST', '/api/users', { name: 'Ann', garminKey: FULL_KEY }, garmin);
    expect(tested).toEqual([]);
  });

  it('rejects a name that exists, ignoring case', async () => {
    await makeUser('Ann Lee');
    const response = await call('POST', '/api/users', { name: ' ann  LEE', garminKey: 'k' });
    expect(response.statusCode).toBe(409);
    expect(errorCode(response.json())).toBe('user_name_taken');
  });

  it.each([
    [{ name: '', garminKey: 'k' }],
    [{ name: '   ', garminKey: 'k' }],
    [{ name: 'a'.repeat(61), garminKey: 'k' }],
    [{ name: 'Ann', garminKey: '' }],
    [{ name: 'Ann' }],
    [{ garminKey: 'k' }],
  ])('answers 400 for %j', async (body) => {
    const response = await call('POST', '/api/users', body);
    expect(response.statusCode).toBe(400);
    expect(errorCode(response.json())).toBe('invalid_request');
  });

  it('does not echo the key in a 400', async () => {
    const response = await call('POST', '/api/users', { name: '', garminKey: FULL_KEY });
    expect(response.statusCode).toBe(400);
    expect(response.body).not.toContain(FULL_KEY);
  });
});

describe('GET /api/users', () => {
  it('lists users A to Z with masks only', async () => {
    await makeUser('bo');
    await makeUser('Ann');
    await makeUser('Cy');
    const response = await call('GET', '/api/users');
    expect(usersResponseSchema.parse(response.json()).items.map((u) => u.name)).toEqual([
      'Ann',
      'bo',
      'Cy',
    ]);
    expect(response.body).not.toContain(FULL_KEY);
  });

  it('answers an empty list when there are no users', async () => {
    expect(await listNames()).toEqual([]);
  });
});

describe('GET /api/users/:id', () => {
  it('returns one user with the mask', async () => {
    const user = await makeUser('Ann');
    const response = await call('GET', `/api/users/${user.id}`);
    expect(response.statusCode).toBe(200);
    expect(userSchema.parse(response.json()).garminKeyMask).toBe(MASK);
    expect(response.body).not.toContain(FULL_KEY);
  });

  it.each([UNKNOWN_ID, 'nope'])('answers 404 for %s', async (id) => {
    const response = await call('GET', `/api/users/${id}`);
    expect(response.statusCode).toBe(404);
    expect(errorCode(response.json())).toBe('user_not_found');
  });
});

describe('PATCH /api/users/:id', () => {
  it('renames a user', async () => {
    const user = await makeUser('Ann');
    const response = await call('PATCH', `/api/users/${user.id}`, { name: ' Anna ' });
    expect(response.statusCode).toBe(200);
    expect(userSchema.parse(response.json()).name).toBe('Anna');
  });

  it('allows a change of case alone', async () => {
    const user = await makeUser('ann');
    const response = await call('PATCH', `/api/users/${user.id}`, { name: 'ANN' });
    expect(response.statusCode).toBe(200);
    expect(userSchema.parse(response.json()).name).toBe('ANN');
  });

  it('answers 409 when another user has the name', async () => {
    await makeUser('Ann');
    const bo = await makeUser('Bo');
    const response = await call('PATCH', `/api/users/${bo.id}`, { name: 'ann' });
    expect(response.statusCode).toBe(409);
    expect(errorCode(response.json())).toBe('user_name_taken');
  });

  it('replaces the key without calling Garmin and shows the new mask', async () => {
    const user = await makeUser('Ann');
    const { garmin, tested } = fakeGarmin();
    const response = await call(
      'PATCH',
      `/api/users/${user.id}`,
      { garminKey: 'wxyz-1234-new-key-value-0123' },
      garmin,
    );
    expect(response.statusCode).toBe(200);
    expect(userSchema.parse(response.json()).garminKeyMask).toBe(`wxyz-1234-new-${'•'.repeat(12)}`);
    expect(tested).toEqual([]);
    const [row] = await db.select().from(appUser);
    expect(row?.garminKey).toBe('wxyz-1234-new-key-value-0123');
    expect(row?.name).toBe('Ann');
  });

  it('answers 400 for an empty body and for an invalid field', async () => {
    const user = await makeUser('Ann');
    expect((await call('PATCH', `/api/users/${user.id}`, {})).statusCode).toBe(400);
    expect((await call('PATCH', `/api/users/${user.id}`, { name: '' })).statusCode).toBe(400);
    expect((await call('PATCH', `/api/users/${user.id}`, { garminKey: ' ' })).statusCode).toBe(400);
  });

  it.each([UNKNOWN_ID, 'nope'])('answers 404 for %s', async (id) => {
    const response = await call('PATCH', `/api/users/${id}`, { name: 'X' });
    expect(response.statusCode).toBe(404);
  });
});

describe('DELETE /api/users/:id', () => {
  it('removes a user, including the last one', async () => {
    const user = await makeUser('Ann');
    expect((await call('DELETE', `/api/users/${user.id}`)).statusCode).toBe(204);
    expect(await listNames()).toEqual([]);
  });

  it.each([UNKNOWN_ID, 'nope'])('answers 404 for %s', async (id) => {
    const response = await call('DELETE', `/api/users/${id}`);
    expect(response.statusCode).toBe(404);
    expect(errorCode(response.json())).toBe('user_not_found');
  });
});

describe('POST /api/users/test-key', () => {
  it('tests a typed key that is not saved', async () => {
    const { garmin, tested } = fakeGarmin('rejected');
    const response = await call('POST', '/api/users/test-key', { garminKey: ' typed ' }, garmin);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ result: 'rejected' });
    expect(tested).toEqual(['typed']);
    expect(await listNames()).toEqual([]);
  });

  it('tests the saved key of a user', async () => {
    const user = await makeUser('Ann');
    const { garmin, tested } = fakeGarmin('no-answer');
    const response = await call('POST', '/api/users/test-key', { userId: user.id }, garmin);
    expect(response.json()).toEqual({ result: 'no-answer' });
    expect(tested).toEqual([FULL_KEY]);
    expect(response.body).not.toContain(FULL_KEY);
  });

  it('answers 404 for an unknown user', async () => {
    const response = await call('POST', '/api/users/test-key', { userId: UNKNOWN_ID });
    expect(response.statusCode).toBe(404);
  });

  it.each([[{}], [{ garminKey: 'k', userId: UNKNOWN_ID }], [{ userId: 'x' }]])(
    'answers 400 for %j',
    async (body) => {
      expect((await call('POST', '/api/users/test-key', body)).statusCode).toBe(400);
    },
  );

  it('does not echo the typed key in a 400', async () => {
    const response = await call('POST', '/api/users/test-key', {
      garminKey: FULL_KEY,
      userId: 'x',
    });
    expect(response.statusCode).toBe(400);
    expect(response.body).not.toContain(FULL_KEY);
  });
});

describe('PATCH /api/users/:id order of checks', () => {
  it('answers 404 for a malformed id before it reads the body', async () => {
    const response = await call('PATCH', '/api/users/not-an-id', { name: 3 });
    expect(response.statusCode).toBe(404);
    expect(errorCode(response.json())).toBe('user_not_found');
  });
});
