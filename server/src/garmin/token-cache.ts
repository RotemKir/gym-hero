export interface TokenCache {
  // The token of a key, or undefined when there is none or it has expired.
  get(key: string): string | undefined;
  // Saving a token also drops every expired one, so a replaced or removed key does not stay in memory.
  set(key: string, token: string): void;
  delete(key: string): void;
  readonly size: number;
}

// One token per key, so each user syncs with their own.
export function createTokenCache(now: () => number, lifetimeMs: number): TokenCache {
  const tokens = new Map<string, { value: string; expiresAt: number }>();

  return {
    get: (key) => {
      const cached = tokens.get(key);
      return cached && cached.expiresAt > now() ? cached.value : undefined;
    },
    set: (key, token) => {
      const time = now();
      for (const [otherKey, cached] of tokens) {
        if (cached.expiresAt <= time) {
          tokens.delete(otherKey);
        }
      }
      tokens.set(key, { value: token, expiresAt: time + lifetimeMs });
    },
    delete: (key) => {
      tokens.delete(key);
    },
    get size() {
      return tokens.size;
    },
  };
}
