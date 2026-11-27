import { describe, expect, it, vi } from 'vitest';
import type { AppUserRow } from '../db/schema.ts';
import { createUserService } from './user-service.ts';
import type { UserStore } from './user-store.ts';

const ANA = '00000000-0000-4000-8000-0000000000aa';
const BEN = '00000000-0000-4000-8000-0000000000bb';
const KEY = 'secret-garmin-key-123456';

function userRow(id: string, name: string): AppUserRow {
  return { id, name, garminKey: KEY, createdAt: new Date('2026-11-01T10:00:00Z') };
}

interface FakeStore extends UserStore {
  rows: AppUserRow[];
}

// A store in memory. It matches names without regard to case, like the real unique index.
function fakeStore(
  rows: AppUserRow[] = [userRow(ANA, 'Ana'), userRow(BEN, 'Ben')],
  results = new Map<string, boolean>(),
): FakeStore {
  const store: FakeStore = {
    rows,
    list: async () => store.rows,
    find: async (id) => store.rows.find((row) => row.id === id) ?? null,
    exists: async (id) => store.rows.some((row) => row.id === id),
    findByName: async (name) =>
      store.rows.find((row) => row.name.toLowerCase() === name.toLowerCase()) ?? null,
    create: async (name, garminKey) => {
      if (store.rows.some((row) => row.name.toLowerCase() === name.toLowerCase())) {
        return null;
      }
      const row = { ...userRow('00000000-0000-4000-8000-0000000000cc', name), garminKey };
      store.rows.push(row);
      return row;
    },
    update: async (id, changes) => {
      const row = store.rows.find((candidate) => candidate.id === id);
      if (!row) {
        return null;
      }
      Object.assign(row, changes);
      return row;
    },
    remove: async (id) => {
      const before = store.rows.length;
      store.rows = store.rows.filter((row) => row.id !== id);
      return store.rows.length < before;
    },
    latestRunResults: async (userId) =>
      userId === undefined
        ? results
        : new Map([...results].filter(([resultUserId]) => resultUserId === userId)),
  };
  return store;
}

const garmin = { testKey: vi.fn(async () => 'accepted' as const) };

describe('user service', () => {
  it('lists users with the sync status of each', async () => {
    const results = new Map([
      [ANA, true],
      [BEN, false],
    ]);
    const service = createUserService(fakeStore(undefined, results), garmin, undefined, () => BEN);
    const users = await service.list();
    expect(users.map((user) => [user.name, user.syncStatus])).toEqual([
      ['Ana', 'synced'],
      ['Ben', 'syncing'],
    ]);
  });

  it('says never synced when a user has no run', async () => {
    const service = createUserService(fakeStore(), garmin);
    expect((await service.find(ANA))?.syncStatus).toBe('never');
  });

  it('never returns the full Garmin key', async () => {
    const user = await createUserService(fakeStore(), garmin).find(ANA);
    expect(user?.garminKeyMask).not.toBe(KEY);
    expect(JSON.stringify(user)).not.toContain(KEY);
  });

  it('answers null for an unknown user', async () => {
    expect(await createUserService(fakeStore(), garmin).find(BEN.replace('bb', 'dd'))).toBeNull();
  });

  describe('create', () => {
    it('saves a new user', async () => {
      const result = await createUserService(fakeStore(), garmin).create('Cleo', KEY);
      expect(result).toMatchObject({ ok: true, value: { name: 'Cleo' } });
    });

    it('fails when the name matches one in another case', async () => {
      const result = await createUserService(fakeStore(), garmin).create('ANA', KEY);
      expect(result).toEqual({ ok: false, failure: 'user_name_taken' });
    });
  });

  describe('update', () => {
    it('fails for an unknown user', async () => {
      const result = await createUserService(fakeStore(), garmin).update(
        '00000000-0000-4000-8000-0000000000dd',
        { name: 'Zed' },
      );
      expect(result).toEqual({ ok: false, failure: 'user_not_found' });
    });

    it('fails when another user has the name', async () => {
      const result = await createUserService(fakeStore(), garmin).update(ANA, { name: 'ben' });
      expect(result).toEqual({ ok: false, failure: 'user_name_taken' });
    });

    it('fails when another request takes the name before the update', async () => {
      const store = { ...fakeStore(), update: async () => 'name_taken' as const };
      const result = await createUserService(store, garmin).update(ANA, { name: 'Cleo' });
      expect(result).toEqual({ ok: false, failure: 'user_name_taken' });
    });

    it('lets a user change only the case of its own name', async () => {
      const result = await createUserService(fakeStore(), garmin).update(ANA, { name: 'ANA' });
      expect(result).toMatchObject({ ok: true, value: { id: ANA, name: 'ANA' } });
    });

    it('changes the key without touching the name', async () => {
      const store = fakeStore();
      const result = await createUserService(store, garmin).update(ANA, { garminKey: 'new-key' });
      expect(result).toMatchObject({ ok: true, value: { name: 'Ana' } });
      expect(store.rows[0]?.garminKey).toBe('new-key');
    });
  });

  describe('remove', () => {
    it('removes the user and cancels the sync of that user', async () => {
      const cancelSync = vi.fn();
      const store = fakeStore();
      const result = await createUserService(store, garmin, cancelSync).remove(ANA);
      expect(result).toEqual({ ok: true, value: null });
      expect(cancelSync).toHaveBeenCalledExactlyOnceWith(ANA);
      expect(store.rows.map((row) => row.id)).toEqual([BEN]);
    });

    it('fails for an unknown user and cancels nothing', async () => {
      const cancelSync = vi.fn();
      const result = await createUserService(fakeStore(), garmin, cancelSync).remove(
        '00000000-0000-4000-8000-0000000000dd',
      );
      expect(result).toEqual({ ok: false, failure: 'user_not_found' });
      expect(cancelSync).not.toHaveBeenCalled();
    });
  });

  describe('testKey', () => {
    it('tests a typed key without reading the store', async () => {
      const testKey = vi.fn(async () => 'accepted' as const);
      const result = await createUserService(fakeStore([]), { testKey }).testKey({
        garminKey: 'typed-key',
      });
      expect(result).toEqual({ ok: true, value: 'accepted' });
      expect(testKey).toHaveBeenCalledExactlyOnceWith('typed-key');
    });

    it('tests the saved key of a user', async () => {
      const testKey = vi.fn(async () => 'accepted' as const);
      await createUserService(fakeStore(), { testKey }).testKey({ userId: ANA });
      expect(testKey).toHaveBeenCalledExactlyOnceWith(KEY);
    });

    it('fails for an unknown user', async () => {
      const testKey = vi.fn(async () => 'accepted' as const);
      const result = await createUserService(fakeStore(), { testKey }).testKey({
        userId: '00000000-0000-4000-8000-0000000000dd',
      });
      expect(result).toEqual({ ok: false, failure: 'user_not_found' });
      expect(testKey).not.toHaveBeenCalled();
    });
  });

  it('checks that a user exists', async () => {
    const service = createUserService(fakeStore(), garmin);
    expect(await service.exists(ANA)).toBe(true);
    expect(await service.exists('00000000-0000-4000-8000-0000000000dd')).toBe(false);
  });
});
