import { describe, expect, it } from 'vitest';
import { errorMessage, rejectionOf } from '../../test/helpers.ts';
import type { GarminActivityRow } from '../db/schema.ts';
import {
  createGarminClient,
  createOfflineGarminClient,
  type GarminClient,
} from './garmin-client.ts';
import { GarminError } from './garmin-error.ts';

const BASE = 'https://garmin.test';
const KEY = 'super-secret-key';
const TOKEN = 'jwt-token-value';

function activity(id: number, startGmt: string): Record<string, unknown> {
  return {
    activityId: id,
    activityName: `Activity ${id}`,
    activityType: { typeKey: 'strength_training' },
    startTimeGMT: startGmt,
    startTimeLocal: startGmt,
    duration: 60,
  };
}

type Handler = (url: URL, init: RequestInit) => Response | Promise<Response>;

// A fake Garmin: the token endpoint hands out TOKEN and the list endpoint is served by the test.
function fakeGarmin(list: Handler) {
  const calls: { url: URL; init: RequestInit }[] = [];
  const fetchFake: typeof globalThis.fetch = async (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : input);
    calls.push({ url, init });
    if (url.pathname.endsWith('/personal-api-key/token')) {
      return new Response(TOKEN, { status: 200 });
    }
    return list(url, init);
  };
  return { fetch: fetchFake, calls };
}

function client(list: Handler, options: { timeoutMs?: number; now?: () => number } = {}) {
  const garmin = fakeGarmin(list);
  const instance = createGarminClient({
    baseUrl: BASE,
    timeoutMs: options.timeoutMs ?? 5000,
    fetch: garmin.fetch,
    now: options.now,
  });
  return { instance, ...garmin };
}

async function collect(
  garmin: GarminClient,
  since: Date | null,
  key: string = KEY,
): Promise<GarminActivityRow[][]> {
  const pages: GarminActivityRow[][] = [];
  for await (const page of garmin.activityPages(key, since)) {
    pages.push(page);
  }
  return pages;
}

const json = (body: unknown, status = 200) => Response.json(body, { status });

describe('createGarminClient authentication', () => {
  it('fetches a token with the API key and uses it as a bearer token', async () => {
    const { instance, calls } = client(() => json([]));
    await collect(instance, null);
    const [tokenCall, listCall] = calls;
    expect(tokenCall?.init.method).toBe('POST');
    expect(new Headers(tokenCall?.init.headers).get('authorization')).toBe(`ApiKey ${KEY}`);
    expect(new Headers(listCall?.init.headers).get('authorization')).toBe(`Bearer ${TOKEN}`);
  });

  it('reuses the token for the next sync until it is about to expire', async () => {
    let time = 0;
    const { instance, calls } = client(() => json([]), { now: () => time });
    await collect(instance, null);
    await collect(instance, null);
    expect(calls.filter((c) => c.url.pathname.endsWith('/token'))).toHaveLength(1);
    time = 23 * 60 * 60 * 1000;
    await collect(instance, null);
    expect(calls.filter((c) => c.url.pathname.endsWith('/token'))).toHaveLength(2);
  });

  it('fetches a new token once when the list answers 401, then retries', async () => {
    let first = true;
    const { instance, calls } = client(() => {
      if (first) {
        first = false;
        return new Response('', { status: 401 });
      }
      return json([]);
    });
    await expect(collect(instance, null)).resolves.toEqual([]);
    expect(calls.filter((c) => c.url.pathname.endsWith('/token'))).toHaveLength(2);
  });

  it('fails with a rejected key when the token endpoint refuses the key', async () => {
    const refuse: typeof globalThis.fetch = async () => new Response('', { status: 401 });
    const instance = createGarminClient({
      baseUrl: BASE,
      timeoutMs: 5000,
      fetch: refuse,
    });
    const error = await rejectionOf(collect(instance, null));
    expect(error).toBeInstanceOf(GarminError);
    expect(error).toMatchObject({ code: 'rejected_key' });
    expect(errorMessage(error)).toContain('users page');
    expect(errorMessage(error)).not.toContain(KEY);
  });

  it('fails with a rejected key when the list keeps answering 401', async () => {
    const { instance } = client(() => new Response('', { status: 401 }));
    await expect(collect(instance, null)).rejects.toMatchObject({ code: 'rejected_key' });
  });

  it('keeps a token for each key, so two users never share one', async () => {
    const { instance, calls } = client(() => json([]));
    await collect(instance, null, 'key-one');
    await collect(instance, null, 'key-two');
    await collect(instance, null, 'key-one');
    const tokenCalls = calls.filter((c) => c.url.pathname.endsWith('/token'));
    expect(tokenCalls.map((c) => new Headers(c.init.headers).get('authorization'))).toEqual([
      'ApiKey key-one',
      'ApiKey key-two',
    ]);
  });
});

describe('createGarminClient paging', () => {
  it('asks for the newest activities first with the page size and offset', async () => {
    const { instance, calls } = client(() => json([]));
    await collect(instance, null);
    const search = calls[1]?.url;
    expect(search?.pathname).toBe('/activitylist-service/activities/search/activities');
    expect(Object.fromEntries(search?.searchParams ?? [])).toEqual({
      start: '0',
      limit: '99',
      sortOrder: 'desc',
    });
  });

  it('yields nothing when there are no activities', async () => {
    const { instance } = client(() => json([]));
    await expect(collect(instance, null)).resolves.toEqual([]);
  });

  it('maps a single activity', async () => {
    const { instance } = client(() => json([activity(1, '2026-10-29 17:00:00')]));
    const pages = await collect(instance, null);
    expect(pages).toHaveLength(1);
    expect(pages[0]?.[0]).toMatchObject({ garminId: 1, name: 'Activity 1' });
  });

  it('keeps asking for pages while they are full and all activities are wanted', async () => {
    const full = Array.from({ length: 99 }, (_, i) => activity(1000 - i, '2026-10-29 17:00:00'));
    const second = [activity(5, '2026-01-01 08:00:00')];
    const { instance, calls } = client((url) =>
      json(url.searchParams.get('start') === '0' ? full : second),
    );
    const pages = await collect(instance, null);
    expect(pages.map((page) => page.length)).toEqual([99, 1]);
    expect(calls.map((c) => c.url.searchParams.get('start')).filter(Boolean)).toEqual(['0', '99']);
  });

  it('stops after the page that reaches back past the since time', async () => {
    const full = Array.from({ length: 99 }, (_, i) =>
      activity(1000 - i, i < 50 ? '2026-11-05 10:00:00' : '2026-10-01 10:00:00'),
    );
    const { instance, calls } = client(() => json(full));
    const pages = await collect(instance, new Date('2026-11-01T00:00:00Z'));
    expect(pages).toHaveLength(1);
    expect(calls.filter((c) => c.url.pathname.includes('search'))).toHaveLength(1);
  });

  it('asks for the next page when every activity is newer than the since time', async () => {
    const full = Array.from({ length: 99 }, (_, i) => activity(1000 - i, '2026-11-05 10:00:00'));
    const { instance } = client((url) =>
      json(url.searchParams.get('start') === '0' ? full : [activity(1, '2026-11-04 10:00:00')]),
    );
    const pages = await collect(instance, new Date('2026-11-01T00:00:00Z'));
    expect(pages).toHaveLength(2);
  });

  it('stops when Garmin keeps returning full pages beyond the safety limit', async () => {
    const full = Array.from({ length: 99 }, (_, i) => activity(i + 1, '2026-11-05 10:00:00'));
    const { instance } = client(() => json(full));
    await expect(collect(instance, null)).rejects.toMatchObject({ code: 'unexpected_response' });
  });
});

describe('createGarminClient failures', () => {
  it('fails with an unexpected response when the list is not an array', async () => {
    const { instance } = client(() => json({ not: 'a list' }));
    await expect(collect(instance, null)).rejects.toMatchObject({ code: 'unexpected_response' });
  });

  it('fails with an unexpected response when an activity cannot be mapped', async () => {
    const { instance } = client(() => json([{ activityId: 9 }]));
    await expect(collect(instance, null)).rejects.toMatchObject({ code: 'unexpected_response' });
  });

  it('fails with an unexpected response on a server error and reports the status', async () => {
    const { instance } = client(() => new Response('oops', { status: 503 }));
    const error = await rejectionOf(collect(instance, null));
    expect(error).toMatchObject({ code: 'unexpected_response' });
    expect(errorMessage(error)).toContain('503');
  });

  it('fails with an unexpected response when the body is not JSON', async () => {
    const { instance } = client(() => new Response('<html>', { status: 200 }));
    await expect(collect(instance, null)).rejects.toMatchObject({ code: 'unexpected_response' });
  });

  it('fails with unreachable when the network call throws', async () => {
    const { instance } = client(() => {
      throw new TypeError('fetch failed');
    });
    const error = await rejectionOf(collect(instance, null));
    expect(error).toMatchObject({ code: 'unreachable' });
    expect(errorMessage(error)).not.toContain(TOKEN);
  });

  it('fails with a timeout when Garmin does not answer in time', async () => {
    const { instance } = client(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
      { timeoutMs: 20 },
    );
    const error = await rejectionOf(collect(instance, null));
    expect(error).toMatchObject({ code: 'timeout' });
    expect(errorMessage(error)).toContain('did not answer');
  });

  it('cuts a request short when the caller aborts, long before the timeout', async () => {
    const { instance } = client(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          // The token request may finish before the abort, so the signal can be aborted already.
          if (init.signal?.aborted) {
            reject(init.signal.reason);
          }
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    const abort = new AbortController();
    const pages = (async () => {
      for await (const page of instance.activityPages(KEY, null, abort.signal)) {
        void page;
      }
    })();
    abort.abort();
    await expect(pages).rejects.toMatchObject({ code: 'unreachable' });
  });

  // A response whose body never finishes. It fails when the request signal aborts or when told to.
  function stalledBody(signal: AbortSignal | null | undefined, failWith?: unknown): Response {
    return new Response(
      new ReadableStream({
        start(controller) {
          if (failWith !== undefined) {
            controller.error(failWith);
            return;
          }
          signal?.addEventListener('abort', () => controller.error(signal.reason));
        },
      }),
      { status: 200 },
    );
  }

  it('fails with a timeout when the activity list body does not finish in time', async () => {
    const { instance } = client((_url, init) => stalledBody(init.signal), { timeoutMs: 20 });
    const error = await rejectionOf(collect(instance, null));
    expect(error).toMatchObject({ code: 'timeout' });
    expect(errorMessage(error)).toContain('did not answer');
  });

  it('fails with unreachable when the connection drops during the activity list body', async () => {
    const { instance } = client((_url, init) =>
      stalledBody(init.signal, new TypeError('terminated')),
    );
    expect(await rejectionOf(collect(instance, null))).toMatchObject({ code: 'unreachable' });
  });

  it('fails with a timeout when the token body does not finish in time', async () => {
    const instance = createGarminClient({
      baseUrl: BASE,
      timeoutMs: 20,
      fetch: async (_input, init) => stalledBody(init?.signal),
    });
    expect(await rejectionOf(collect(instance, null))).toMatchObject({ code: 'timeout' });
  });

  it('fails with unreachable when the connection drops during the token body', async () => {
    const instance = createGarminClient({
      baseUrl: BASE,
      timeoutMs: 5000,
      fetch: async (_input, init) => stalledBody(init?.signal, new TypeError('terminated')),
    });
    expect(await rejectionOf(collect(instance, null))).toMatchObject({ code: 'unreachable' });
  });

  it('never puts the key or the token in an error message', async () => {
    const { instance } = client(() => new Response('', { status: 500 }));
    const message = errorMessage(await rejectionOf(collect(instance, null)));
    expect(message).not.toContain(KEY);
    expect(message).not.toContain(TOKEN);
  });
});

describe('createOfflineGarminClient', () => {
  it('fails every sync as if Garmin were unreachable', async () => {
    const error = await collect(createOfflineGarminClient(), null).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: 'unreachable' });
  });

  it('answers no answer to a key test', async () => {
    expect(await createOfflineGarminClient().testKey('any')).toBe('no-answer');
  });
});
