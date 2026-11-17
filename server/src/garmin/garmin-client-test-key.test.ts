import { describe, expect, it } from 'vitest';
import { createGarminClient } from './garmin-client.ts';

const KEY = 'typed-secret-key';

function clientAnswering(
  answer: (url: URL, init: RequestInit) => Response | Promise<Response>,
  keyTestTimeoutMs?: number,
) {
  const calls: { url: URL; init: RequestInit }[] = [];
  const instance = createGarminClient({
    apiKey: undefined,
    baseUrl: 'https://garmin.test',
    timeoutMs: 60_000,
    ...(keyTestTimeoutMs !== undefined && { keyTestTimeoutMs }),
    fetch: async (input, init = {}) => {
      const url = new URL(input instanceof Request ? input.url : input);
      calls.push({ url, init });
      return answer(url, init);
    },
  });
  return { instance, calls };
}

describe('GarminClient.testKey', () => {
  it('answers accepted for a 200 and sends only the token request', async () => {
    const { instance, calls } = clientAnswering(() => new Response('jwt', { status: 200 }));
    expect(await instance.testKey(KEY)).toBe('accepted');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.pathname).toMatch(/personal-api-key\/token$/);
    expect(calls[0]?.init.method).toBe('POST');
    expect(new Headers(calls[0]?.init.headers).get('authorization')).toBe(`ApiKey ${KEY}`);
  });

  it.each([401, 403])('answers rejected for a %i', async (status) => {
    const { instance } = clientAnswering(() => new Response('', { status }));
    expect(await instance.testKey(KEY)).toBe('rejected');
  });

  it.each([500, 502, 503, 404])('answers no-answer for a %i', async (status) => {
    const { instance } = clientAnswering(() => new Response('', { status }));
    expect(await instance.testKey(KEY)).toBe('no-answer');
  });

  it('answers no-answer when the network call throws', async () => {
    const { instance } = clientAnswering(() => {
      throw new TypeError('fetch failed');
    });
    expect(await instance.testKey(KEY)).toBe('no-answer');
  });

  it('answers no-answer when Garmin does not answer within the key test timeout', async () => {
    const { instance } = clientAnswering(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
      20,
    );
    expect(await instance.testKey(KEY)).toBe('no-answer');
  });

  it('does not reuse a token for the next test', async () => {
    const { instance, calls } = clientAnswering(() => new Response('jwt', { status: 200 }));
    await instance.testKey(KEY);
    await instance.testKey(KEY);
    expect(calls).toHaveLength(2);
  });
});
