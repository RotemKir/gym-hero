import {
  deriveUserSyncStatus,
  maskGarminKey,
  type KeyTestResult,
  type TestKeyBody,
  type UpdateUserBody,
  type User,
} from '@gym-hero/shared';
import type { AppUserRow } from '../db/schema.ts';
import type { GarminClient } from '../garmin/garmin-client.ts';
import type { UserStore } from './user-store.ts';

export type UserFailure = 'user_not_found' | 'user_name_taken';

export type UserResult<T> = { ok: true; value: T } | { ok: false; failure: UserFailure };

export interface UserService {
  list(): Promise<User[]>;
  find(id: string): Promise<User | null>;
  // A cheap check for routes that only need to know that the user is there.
  exists(id: string): Promise<boolean>;
  // Fails with user_name_taken when a name matches one without regard to case.
  create(name: string, garminKey: string): Promise<UserResult<User>>;
  // Another user with the name fails. The same user may change only the case.
  update(id: string, changes: UpdateUserBody): Promise<UserResult<User>>;
  remove(id: string): Promise<UserResult<null>>;
  // Asks Garmin about a typed key, or about the saved key of a user. It saves nothing.
  testKey(body: TestKeyBody): Promise<UserResult<KeyTestResult>>;
}

// The full key never leaves this file.
const toUser = (
  row: AppUserRow,
  runningUserId: string | null,
  results: Map<string, boolean>,
): User => ({
  id: row.id,
  name: row.name,
  garminKeyMask: maskGarminKey(row.garminKey),
  syncStatus: deriveUserSyncStatus(runningUserId === row.id, results.get(row.id) ?? null),
});

const fail = (failure: UserFailure): { ok: false; failure: UserFailure } => ({
  ok: false,
  failure,
});

// `cancelSync` aborts the running sync of a user that was removed.
// `runningUserId` names the user who is syncing now, for the sync status of each user.
export function createUserService(
  store: UserStore,
  garmin: Pick<GarminClient, 'testKey'>,
  cancelSync: (userId: string) => void = () => {},
  runningUserId: () => string | null = () => null,
): UserService {
  async function withStatus(row: AppUserRow): Promise<User> {
    return toUser(row, runningUserId(), await store.latestRunResults(row.id));
  }

  return {
    list: async () => {
      const [rows, results] = await Promise.all([store.list(), store.latestRunResults()]);
      const running = runningUserId();
      return rows.map((row) => toUser(row, running, results));
    },
    find: async (id) => {
      const row = await store.find(id);
      return row ? withStatus(row) : null;
    },
    exists: (id) => store.exists(id),
    create: async (name, garminKey) => {
      const row = await store.create(name, garminKey);
      return row ? { ok: true, value: await withStatus(row) } : fail('user_name_taken');
    },
    update: async (id, changes) => {
      if (!(await store.find(id))) {
        return fail('user_not_found');
      }
      if (changes.name !== undefined) {
        const owner = await store.findByName(changes.name);
        if (owner && owner.id !== id) {
          return fail('user_name_taken');
        }
      }
      const updated = await store.update(id, changes);
      if (updated === 'name_taken') {
        return fail('user_name_taken');
      }
      return updated ? { ok: true, value: await withStatus(updated) } : fail('user_not_found');
    },
    remove: async (id) => {
      if (!(await store.remove(id))) {
        return fail('user_not_found');
      }
      cancelSync(id);
      return { ok: true, value: null };
    },
    testKey: async (body) => {
      if ('garminKey' in body) {
        return { ok: true, value: await garmin.testKey(body.garminKey) };
      }
      const row = await store.find(body.userId);
      return row
        ? { ok: true, value: await garmin.testKey(row.garminKey) }
        : fail('user_not_found');
    },
  };
}
