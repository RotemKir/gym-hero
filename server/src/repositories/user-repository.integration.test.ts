import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { insertUser } from '../../test/user-fixtures.ts';
import { createDatabase } from '../db/client.ts';
import { findUserByName, updateUser, userExists } from './user-repository.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

beforeEach(() => resetDatabase(db));
afterAll(() => connection.close());

describe('user repository (real Postgres)', () => {
  it('says a saved user exists', async () => {
    const id = await insertUser(db);
    expect(await userExists(db, id)).toBe(true);
  });

  it('says an unknown user does not exist', async () => {
    expect(await userExists(db, '0b1c3d1e-6a7e-4f6a-9d0a-5a1d5b6f7c80')).toBe(false);
  });
});

describe('updateUser (real Postgres)', () => {
  it('renames a user', async () => {
    const id = await insertUser(db, 'Alex');
    expect(await updateUser(db, id, { name: 'Sam' })).toMatchObject({ id, name: 'Sam' });
  });

  it('answers null for an unknown user', async () => {
    expect(
      await updateUser(db, '0b1c3d1e-6a7e-4f6a-9d0a-5a1d5b6f7c80', { name: 'Sam' }),
    ).toBeNull();
  });

  it('answers name_taken when another user took the name in the meantime', async () => {
    const id = await insertUser(db, 'Alex');
    await insertUser(db, 'Sam', 'key-sam');
    expect(await updateUser(db, id, { name: 'SAM' })).toBe('name_taken');
  });
});

// The unique index is on Postgres lower(name). JS toLowerCase() differs for some names, such as a
// Greek final sigma, so the lookup must fold the case in SQL or it misses the row the index sees.
describe('findUserByName (real Postgres)', () => {
  it('finds a user by a name in another case', async () => {
    const id = await insertUser(db, 'Alex');
    expect((await findUserByName(db, 'aLEX'))?.id).toBe(id);
  });

  it('answers null for a name nobody has', async () => {
    await insertUser(db, 'Alex');
    expect(await findUserByName(db, 'Sam')).toBeNull();
  });

  it.each(['ΣΑΣ', 'İSTANBUL'])('finds %s with the same case folding as the index', async (name) => {
    const id = await insertUser(db, name);
    expect((await findUserByName(db, name))?.id).toBe(id);
  });
});
