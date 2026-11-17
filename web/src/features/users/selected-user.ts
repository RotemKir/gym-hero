export const SELECTED_USER_KEY = 'gym-hero.selected-user';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SelectedUserStore {
  // The remembered id, or null when none is picked.
  get(): string | null;
  set(id: string | null): void;
  subscribe(listener: () => void): () => void;
}

// localStorage can be missing, full or blocked. Every access is wrapped, and the choice then lives in
// memory, which still holds until the tab is closed.
export function createSelectedUserStore(
  storage: () => StorageLike | undefined = () => globalThis.localStorage,
): SelectedUserStore {
  const listeners = new Set<() => void>();
  let current: string | null = null;
  try {
    current = storage()?.getItem(SELECTED_USER_KEY) ?? null;
  } catch {
    // Starts with no user.
  }
  return {
    get: () => current,
    set(id) {
      if (id === current) {
        return;
      }
      current = id;
      try {
        if (id === null) {
          storage()?.removeItem(SELECTED_USER_KEY);
        } else {
          storage()?.setItem(SELECTED_USER_KEY, id);
        }
      } catch {
        // The memory copy stays.
      }
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const selectedUserStore = createSelectedUserStore();

// The remembered id counts only while that user exists. A user who was removed means no user.
// Before the list has loaded nothing is known, so the answer is null.
export function resolveUserId(
  remembered: string | null,
  users: readonly { id: string }[] | undefined,
): string | null {
  if (remembered === null || users === undefined) {
    return null;
  }
  return users.some((user) => user.id === remembered) ? remembered : null;
}
