import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  ApiError,
  apiDelete,
  apiGet,
  apiGetWithEtag,
  apiPatch,
  apiPost,
  apiPutIfMatch,
} from './client.ts';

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

describe('apiPost', () => {
  it('sends a POST and returns the parsed body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ name: 'x' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiPost('/api/thing', schema)).resolves.toEqual({ name: 'x' });
    expect(fetchMock).toHaveBeenCalledWith('/api/thing', { method: 'POST' });
  });

  it('throws ApiError with the status, for example a 409 while a sync runs', async () => {
    stubFetch(Response.json({ error: { code: 'sync_in_progress' } }, { status: 409 }));
    const error = await apiPost('/api/thing', schema).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, message: 'POST /api/thing failed with 409' });
  });
});

describe('apiPost with a body', () => {
  it('sends the body as JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ name: 'x' }));
    vi.stubGlobal('fetch', fetchMock);
    await apiPost('/api/thing', schema, { name: 'x' });
    expect(fetchMock).toHaveBeenCalledWith('/api/thing', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"name":"x"}',
    });
  });
});

describe('apiPatch', () => {
  it('sends a PATCH with the body and returns the parsed answer', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ name: 'y' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiPatch('/api/thing/1', schema, { name: 'y' })).resolves.toEqual({ name: 'y' });
    expect(fetchMock).toHaveBeenCalledWith('/api/thing/1', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: '{"name":"y"}',
    });
  });

  it('throws ApiError on a 404', async () => {
    stubFetch(new Response('', { status: 404 }));
    await expect(apiPatch('/api/thing/1', schema, {})).rejects.toMatchObject({ status: 404 });
  });
});

describe('apiDelete', () => {
  it('resolves on 204', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiDelete('/api/thing/1')).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith('/api/thing/1', { method: 'DELETE' });
  });

  it('throws ApiError on a 404', async () => {
    stubFetch(new Response('', { status: 404 }));
    await expect(apiDelete('/api/thing/1')).rejects.toMatchObject({ status: 404 });
  });
});

describe('apiGetWithEtag', () => {
  it('returns the body and the ETag', async () => {
    stubFetch(Response.json({ name: 'x' }, { headers: { etag: '"4"' } }));
    await expect(apiGetWithEtag('/api/thing', schema)).resolves.toEqual({
      data: { name: 'x' },
      etag: '"4"',
    });
  });

  it('throws when the answer has no ETag', async () => {
    stubFetch(Response.json({ name: 'x' }));
    await expect(apiGetWithEtag('/api/thing', schema)).rejects.toThrow('no ETag');
  });
});

describe('apiPutIfMatch', () => {
  it('sends the body as JSON with the If-Match header and returns the new ETag', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ name: 'y' }, { headers: { etag: '"5"' } }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiPutIfMatch('/api/thing', schema, { a: 1 }, '"4"')).resolves.toEqual({
      data: { name: 'y' },
      etag: '"5"',
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/thing', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'if-match': '"4"' },
      body: '{"a":1}',
    });
  });

  it('throws ApiError with status 412 for a stale ETag', async () => {
    stubFetch(Response.json({ error: { code: 'version_mismatch' } }, { status: 412 }));
    const error = await apiPutIfMatch('/api/thing', schema, {}, '"1"').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 412 });
  });
});
