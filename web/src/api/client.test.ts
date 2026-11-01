import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ApiError, apiGet } from './client.ts';

const schema = z.object({ name: z.string() });

function stubFetch(response: Response): void {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
}

afterEach(() => vi.unstubAllGlobals());

describe('apiGet', () => {
  it('returns the parsed body when it matches the schema', async () => {
    stubFetch(Response.json({ name: 'x' }));
    await expect(apiGet('/api/thing', schema)).resolves.toEqual({ name: 'x' });
  });

  it('throws ApiError with the status on a non-2xx response', async () => {
    stubFetch(new Response('boom', { status: 503 }));
    const error = await apiGet('/api/thing', schema).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 503, message: 'GET /api/thing failed with 503' });
  });

  it('throws when the body does not match the schema', async () => {
    stubFetch(Response.json({ name: 42 }));
    await expect(apiGet('/api/thing', schema)).rejects.toThrow();
  });
});
