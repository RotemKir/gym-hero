import {
  maskGarminKey,
  type KeyTestResult,
  type TestKeyBody,
  type UpdateUserBody,
  type User,
} from '@gym-hero/shared';
import type { Database } from '../db/client.ts';
import type { AppUserRow } from '../db/schema.ts';
import type { GarminClient } from '../garmin/garmin-client.ts';
import {
  createUser,
  deleteUser,
  findUser,
  findUserByName,
  listUsers,
  updateUser,
} from '../repositories/user-repository.ts';

export type UserFailure = 'user_not_found' | 'user_name_taken';

export type UserResult<T> = { ok: true; value: T } | { ok: false; failure: UserFailure };

export interface UserService {
  list(): Promise<User[]>;
  find(id: string): Promise<User | null>;
  // Fails with user_name_taken when a name matches one without regard to case.
  create(name: string, garminKey: string): Promise<UserResult<User>>;
  // Another user with the name fails. The same user may change only the case.
  update(id: string, changes: UpdateUserBody): Promise<UserResult<User>>;
  remove(id: string): Promise<UserResult<null>>;
  // Asks Garmin about a typed key, or about the saved key of a user. It saves nothing.
  testKey(body: TestKeyBody): Promise<UserResult<KeyTestResult>>;
}

// The full key never leaves this file.
const toUser = (row: AppUserRow): User => ({
  id: row.id,
  name: row.name,
  garminKeyMask: maskGarminKey(row.garminKey),
});

const fail = (failure: UserFailure): { ok: false; failure: UserFailure } => ({
  ok: false,
  failure,
});

// `cancelSync` aborts the running sync of a user that was removed.
export function createUserService(
  db: Database,
  garmin: GarminClient,
  cancelSync: (userId: string) => void = () => {},
): UserService {
  return {
    list: async () => (await listUsers(db)).map(toUser),
    find: async (id) => {
      const row = await findUser(db, id);
      return row ? toUser(row) : null;
    },
    create: async (name, garminKey) => {
      const row = await createUser(db, name, garminKey);
      return row ? { ok: true, value: toUser(row) } : fail('user_name_taken');
    },
    update: async (id, changes) => {
      if (!(await findUser(db, id))) {
        return fail('user_not_found');
      }
      if (changes.name !== undefined) {
        const owner = await findUserByName(db, changes.name);
        if (owner && owner.id !== id) {
          return fail('user_name_taken');
        }
      }
      const updated = await updateUser(db, id, changes);
      return updated ? { ok: true, value: toUser(updated) } : fail('user_not_found');
    },
    remove: async (id) => {
      if (!(await deleteUser(db, id))) {
        return fail('user_not_found');
      }
      cancelSync(id);
      return { ok: true, value: null };
    },
    testKey: async (body) => {
      if ('garminKey' in body) {
        return { ok: true, value: await garmin.testKey(body.garminKey) };
      }
      const row = await findUser(db, body.userId);
      return row
        ? { ok: true, value: await garmin.testKey(row.garminKey) }
        : fail('user_not_found');
    },
  };
}
