import type { NewActivityRow } from '../db/schema.ts';
import { GarminError } from './garmin-error.ts';
import { mapGarminActivity } from './map-activity.ts';

export interface GarminClient {
  // Pages of mapped activities, newest first. Stops once a page reaches back past `since`.
  activityPages(since: Date | null): AsyncIterable<NewActivityRow[]>;
}

export interface GarminClientOptions {
  apiKey: string | undefined;
  baseUrl: string;
  timeoutMs: number;
  fetch?: typeof globalThis.fetch;
  now?: () => number;
}

const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';
const SEARCH_PATH = '/activitylist-service/activities/search/activities';
const PAGE_SIZE = 99;
// About 10,000 activities. A run that gets this far means Garmin ignores the offset.
const MAX_PAGES = 100;
// Garmin tokens last 24 hours, so a cached one is dropped an hour early.
const TOKEN_LIFETIME_MS = 23 * 60 * 60 * 1000;

const MISSING_KEY_MESSAGE = 'GARMIN_API_KEY is not set. Add it to .env and restart the app.';
const REJECTED_KEY_MESSAGE =
  'Garmin rejected the API key. It may have expired. Create a new key in Garmin Connect and update GARMIN_API_KEY in .env.';

export function createGarminClient({
  apiKey,
  baseUrl,
  timeoutMs,
  fetch = globalThis.fetch,
  now = Date.now,
}: GarminClientOptions): GarminClient {
  let cachedToken: { value: string; expiresAt: number } | undefined;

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
  async function request(path: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(new URL(path, baseUrl), {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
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

  async function fetchToken(key: string): Promise<string> {
    const response = await request(TOKEN_PATH, {
      method: 'POST',
      headers: { Authorization: `ApiKey ${key}` },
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
    cachedToken = { value, expiresAt: now() + TOKEN_LIFETIME_MS };
    return value;
  }

  async function token(key: string): Promise<string> {
    return cachedToken && cachedToken.expiresAt > now() ? cachedToken.value : fetchToken(key);
  }

  async function search(key: string, start: number): Promise<unknown> {
    const path = `${SEARCH_PATH}?start=${start}&limit=${PAGE_SIZE}&sortOrder=desc`;
    let response = await request(path, {
      headers: { Authorization: `Bearer ${await token(key)}` },
    });
    if (response.status === 401) {
      // The cached token may have been revoked, so ask for a new one once.
      cachedToken = undefined;
      response = await request(path, {
        headers: { Authorization: `Bearer ${await fetchToken(key)}` },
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
    async *activityPages(since) {
      if (!apiKey) {
        throw new GarminError('missing_key', MISSING_KEY_MESSAGE);
      }
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const body = await search(apiKey, page * PAGE_SIZE);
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

// Used when no client is wired in, so a sync still fails with the same clear message.
export function createUnconfiguredGarminClient(): GarminClient {
  return {
    activityPages: () => ({
      [Symbol.asyncIterator]: () => ({
        next: () => Promise.reject(new GarminError('missing_key', MISSING_KEY_MESSAGE)),
      }),
    }),
  };
}
