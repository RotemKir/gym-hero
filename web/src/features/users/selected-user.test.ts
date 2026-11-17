import { describe, expect, it, vi } from 'vitest';
import { createSelectedUserStore, resolveUserId, SELECTED_USER_KEY } from './selected-user.ts';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe('selected user store', () => {
  it('starts with the remembered id', () => {
    const storage = memoryStorage({ [SELECTED_USER_KEY]: 'u1' });
    expect(createSelectedUserStore(() => storage).get()).toBe('u1');
  });

  it('starts with no user when nothing is remembered', () => {
    expect(createSelectedUserStore(() => memoryStorage()).get()).toBeNull();
  });

  it('remembers a choice and forgets it when cleared', () => {
    const storage = memoryStorage();
    const store = createSelectedUserStore(() => storage);
    store.set('u2');
    expect(storage.data.get(SELECTED_USER_KEY)).toBe('u2');
    expect(createSelectedUserStore(() => storage).get()).toBe('u2');
    store.set(null);
    expect(storage.data.has(SELECTED_USER_KEY)).toBe(false);
    expect(store.get()).toBeNull();
  });

  it('tells listeners about a change only, and stops after unsubscribe', () => {
    const store = createSelectedUserStore(() => memoryStorage());
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.set('u1');
    store.set('u1');
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.set('u2');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps the choice in memory when storage is missing or throws', () => {
    const missing = createSelectedUserStore(() => undefined);
    missing.set('u1');
    expect(missing.get()).toBe('u1');

    const blocked = createSelectedUserStore(() => {
      throw new Error('blocked');
    });
    expect(blocked.get()).toBeNull();
    blocked.set('u2');
    expect(blocked.get()).toBe('u2');
  });
});

describe('resolveUserId', () => {
  const users = [{ id: 'u1' }, { id: 'u2' }];

  it('keeps a remembered user that exists', () => {
    expect(resolveUserId('u2', users)).toBe('u2');
  });

  it('answers no user for a remembered user that no longer exists', () => {
    expect(resolveUserId('gone', users)).toBeNull();
  });

  it('answers no user when none is remembered or the list is empty', () => {
    expect(resolveUserId(null, users)).toBeNull();
    expect(resolveUserId('u1', [])).toBeNull();
  });

  it('answers no user before the list has loaded', () => {
    expect(resolveUserId('u1', undefined)).toBeNull();
  });
});
