import { describe, expect, it } from 'vitest';
import { createTokenCache } from './token-cache.ts';

const LIFETIME_MS = 1000;

function clock(start = 0) {
  let time = start;
  return { now: () => time, advance: (ms: number) => (time += ms) };
}

describe('token cache', () => {
  it('answers a token before it expires', () => {
    const { now, advance } = clock();
    const cache = createTokenCache(now, LIFETIME_MS);
    cache.set('key-a', 'token-a');
    advance(LIFETIME_MS - 1);
    expect(cache.get('key-a')).toBe('token-a');
  });

  it('answers nothing for an unknown key', () => {
    expect(createTokenCache(clock().now, LIFETIME_MS).get('key-a')).toBeUndefined();
  });

  it('answers nothing once the token has expired', () => {
    const { now, advance } = clock();
    const cache = createTokenCache(now, LIFETIME_MS);
    cache.set('key-a', 'token-a');
    advance(LIFETIME_MS);
    expect(cache.get('key-a')).toBeUndefined();
  });

  it('forgets a key on request', () => {
    const cache = createTokenCache(clock().now, LIFETIME_MS);
    cache.set('key-a', 'token-a');
    cache.delete('key-a');
    expect(cache.get('key-a')).toBeUndefined();
  });

  it('drops expired tokens of other keys when a token is saved', () => {
    const { now, advance } = clock();
    const cache = createTokenCache(now, LIFETIME_MS);
    cache.set('old-key', 'old-token');
    advance(LIFETIME_MS);
    cache.set('new-key', 'new-token');
    expect(cache.size).toBe(1);
    expect(cache.get('new-key')).toBe('new-token');
  });

  it('keeps a token that has not expired when another is saved', () => {
    const { now, advance } = clock();
    const cache = createTokenCache(now, LIFETIME_MS);
    cache.set('key-a', 'token-a');
    advance(LIFETIME_MS - 1);
    cache.set('key-b', 'token-b');
    expect(cache.size).toBe(2);
  });
});
