import type { KeyTestResult } from '@gym-hero/shared';
import type { GarminActivityRow } from '../db/schema.ts';
import { GarminError } from './garmin-error.ts';
import { mapGarminActivity } from './map-activity.ts';

// What a sync needs, so its fakes need no key test.
export interface ActivitySource {
  // Pages of mapped activities, newest first, fetched with the key of one user.
  // Stops once a page reaches back past `since`. An abort of `signal` cuts the request short.
  activityPages(
    key: string,
    since: Date | null,
    signal?: AbortSignal,
  ): AsyncIterable<GarminActivityRow[]>;
}

export interface GarminClient extends ActivitySource {
  // Asks Garmin for a token with the key and drops it. It reads no activity data and never throws,
  // so a failure is a result. The key is not cached.
  testKey(key: string): Promise<KeyTestResult>;
}

export interface GarminClientOptions {
  baseUrl: string;
  timeoutMs: number;
  // The limit of a key test, so the Test button never hangs.
  keyTestTimeoutMs?: number;
  fetch?: typeof globalThis.fetch;
  now?: () => number;
}

const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';
const SEARCH_PATH = '/activitylist-service/activities/search/activities';
const PAGE_SIZE = 99;
// About 10,000 activities. A run that gets this far means Garmin ignores the offset.
const MAX_PAGES = 100;
// Garmin tokens last 24 hours, so a cached one is dropped an hour early.
const KEY_TEST_TIMEOUT_MS = 10_000;
const TOKEN_LIFETIME_MS = 23 * 60 * 60 * 1000;

const REJECTED_KEY_MESSAGE =
  'Garmin rejected the API key. It may have expired. Create a new key in Garmin Connect and update it on the users page.';

export function createGarminClient({
  baseUrl,
  timeoutMs,
  keyTestTimeoutMs = KEY_TEST_TIMEOUT_MS,
  fetch = globalThis.fetch,
  now = Date.now,
}: GarminClientOptions): GarminClient {
  // One token per key, so each user syncs with their own. A token is dropped on the next use after it expires.
  const cachedTokens = new Map<string, { value: string; expiresAt: number }>();

  // A timeout covers the whole exchange, body included. So a body read can time out too.
  function transportError(error: unknown): GarminError {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return new GarminError(
        'timeout',
        `Garmin did not answer within ${Math.round(timeoutMs / 1000)} seconds`,
        { cause: error },
      );
    }
    return new GarminError(
      'unreachable',
      'Could not reach Garmin. Check the internet connection.',
      {
        cause: error,
      },
    );
  }

  // Every error thrown here is a GarminError with a fixed message, so nothing secret can leak into it.
  async function request(
    path: string,
    init: RequestInit,
    limitMs: number = timeoutMs,
  ): Promise<Response> {
    try {
      return await fetch(new URL(path, baseUrl), {
        ...init,
        signal: AbortSignal.any([
          AbortSignal.timeout(limitMs),
          ...(init.signal ? [init.signal] : []),
        ]),
      });
    } catch (error) {
      throw transportError(error);
    }
  }

  // Only a SyntaxError means the body arrived but could not be parsed. Any other failure is the
  // connection or the timeout cutting the body short.
  async function readBody<T>(read: () => Promise<T>, invalidMessage: string): Promise<T> {
    try {
      return await read();
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new GarminError('unexpected_response', invalidMessage, { cause: error });
      }
      throw transportError(error);
    }
  }

  async function fetchToken(key: string, signal?: AbortSignal): Promise<string> {
    const response = await request(TOKEN_PATH, {
      method: 'POST',
      headers: { Authorization: `ApiKey ${key}` },
      signal,
    });
    if (response.status === 401 || response.status === 403) {
      throw new GarminError('rejected_key', REJECTED_KEY_MESSAGE);
    }
    if (!response.ok) {
      throw new GarminError(
        'unexpected_response',
        `Garmin answered the token request with status ${response.status}`,
      );
    }
    // The body is the raw JWT, not JSON.
    const value = (await readBody(() => response.text(), 'Garmin sent an unreadable token')).trim();
    if (value === '') {
      throw new GarminError('unexpected_response', 'Garmin sent an empty token');
    }
    cachedTokens.set(key, { value, expiresAt: now() + TOKEN_LIFETIME_MS });
    return value;
  }

  async function token(key: string, signal?: AbortSignal): Promise<string> {
    const cached = cachedTokens.get(key);
    return cached && cached.expiresAt > now() ? cached.value : fetchToken(key, signal);
  }

  async function search(key: string, start: number, signal?: AbortSignal): Promise<unknown> {
    const path = `${SEARCH_PATH}?start=${start}&limit=${PAGE_SIZE}&sortOrder=desc`;
    let response = await request(path, {
      headers: { Authorization: `Bearer ${await token(key, signal)}` },
      signal,
    });
    if (response.status === 401) {
      // The cached token may have been revoked, so ask for a new one once.
      cachedTokens.delete(key);
      response = await request(path, {
        headers: { Authorization: `Bearer ${await fetchToken(key, signal)}` },
        signal,
      });
    }
    if (response.status === 401 || response.status === 403) {
      throw new GarminError('rejected_key', REJECTED_KEY_MESSAGE);
    }
    if (!response.ok) {
      throw new GarminError(
        'unexpected_response',
        `Garmin answered the activity request with status ${response.status}`,
      );
    }
    return readBody(() => response.json(), 'Garmin sent activities that are not valid JSON');
  }

  return {
    async testKey(key) {
      try {
        const response = await request(
          TOKEN_PATH,
          { method: 'POST', headers: { Authorization: `ApiKey ${key}` } },
          keyTestTimeoutMs,
        );
        // The body is a token, so it is never read.
        await response.body?.cancel();
        if (response.ok) {
          return 'accepted';
        }
        return response.status === 401 || response.status === 403 ? 'rejected' : 'no-answer';
      } catch {
        return 'no-answer';
      }
    },
    async *activityPages(apiKey, since, signal) {
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const body = await search(apiKey, page * PAGE_SIZE, signal);
        if (!Array.isArray(body)) {
          throw new GarminError(
            'unexpected_response',
            'Garmin sent an activity list in an unexpected format',
          );
        }
        if (body.length === 0) {
          return;
        }
        const activities = body.map(mapGarminActivity);
        yield activities;
        const reachedSince =
          since !== null && activities.some((activity) => activity.startAt < since);
        if (body.length < PAGE_SIZE || reachedSince) {
          return;
        }
      }
      throw new GarminError(
        'unexpected_response',
        'Garmin kept sending more activities than expected',
      );
    },
  };
}

// Used when no client is wired in, such as in most API tests. Every call fails as if Garmin were unreachable.
export function createOfflineGarminClient(): GarminClient {
  return {
    testKey: () => Promise.resolve('no-answer'),
    activityPages: () => ({
      [Symbol.asyncIterator]: () => ({
        next: () =>
          Promise.reject(
            new GarminError(
              'unreachable',
              'Could not reach Garmin. Check the internet connection.',
            ),
          ),
      }),
    }),
  };
}
