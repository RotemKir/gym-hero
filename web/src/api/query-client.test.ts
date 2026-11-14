import { afterEach, describe, expect, it } from 'vitest';
import { dismissToast, getToast } from '../ui/toast-store.ts';
import { ApiError } from './client.ts';
import { ERROR_MESSAGES } from './error-message.ts';
import { createQueryClient, isQuietFailure } from './query-client.ts';

afterEach(() => dismissToast());

describe('isQuietFailure', () => {
  it('is quiet only for a flagged query that already has data', () => {
    expect(isQuietFailure({ quietWhenRefreshing: true }, true)).toBe(true);
    expect(isQuietFailure({ quietWhenRefreshing: true }, false)).toBe(false);
    expect(isQuietFailure({}, true)).toBe(false);
    expect(isQuietFailure(undefined, true)).toBe(false);
  });
});

describe('createQueryClient', () => {
  it('raises a toast when a query fails', async () => {
    const client = createQueryClient();
    await client
      .fetchQuery({
        queryKey: ['a'],
        queryFn: () => Promise.reject(new ApiError(500, 'x')),
        retry: false,
      })
      .catch(() => undefined);
    expect(getToast()?.message).toBe(ERROR_MESSAGES.server);
  });

  it('stays quiet when a flagged query fails after it loaded', async () => {
    const client = createQueryClient();
    const options = { queryKey: ['poll'], retry: false, meta: { quietWhenRefreshing: true } };
    await client.fetchQuery({ ...options, queryFn: () => Promise.resolve(1) });
    await client
      .fetchQuery({ ...options, queryFn: () => Promise.reject(new TypeError('x')), staleTime: 0 })
      .catch(() => undefined);
    expect(getToast()).toBeNull();
  });

  it('raises a toast when a flagged query fails on its first load', async () => {
    const client = createQueryClient();
    await client
      .fetchQuery({
        queryKey: ['poll'],
        retry: false,
        meta: { quietWhenRefreshing: true },
        queryFn: () => Promise.reject(new TypeError('x')),
      })
      .catch(() => undefined);
    expect(getToast()?.message).toBe(ERROR_MESSAGES.network);
  });

  it('raises a toast when a mutation fails', async () => {
    const client = createQueryClient();
    await client
      .getMutationCache()
      .build(client, { mutationFn: () => Promise.reject(new ApiError(409, 'x')) })
      .execute(undefined)
      .catch(() => undefined);
    expect(getToast()?.message).toBe(ERROR_MESSAGES.conflict);
  });
});

describe('createQueryClient retries', () => {
  it('does not retry a failed query', async () => {
    const client = createQueryClient();
    let calls = 0;
    await client
      .fetchQuery({
        queryKey: ['once'],
        queryFn: () => {
          calls += 1;
          return Promise.reject(new TypeError('x'));
        },
      })
      .catch(() => undefined);
    expect(calls).toBe(1);
  });
});
