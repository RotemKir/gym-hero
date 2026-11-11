import type { z } from 'zod';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function send(
  method: Method,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<Response> {
  const init: RequestInit =
    body === undefined
      ? { method, ...(Object.keys(headers).length > 0 ? { headers } : {}) }
      : {
          method,
          headers: { 'content-type': 'application/json', ...headers },
          body: JSON.stringify(body),
        };
  const response = await fetch(path, init);
  if (!response.ok) {
    throw new ApiError(response.status, `${method} ${path} failed with ${response.status}`);
  }
  return response;
}

async function request<T extends z.ZodType>(
  method: Method,
  path: string,
  schema: T,
  body?: unknown,
): Promise<z.infer<T>> {
  const response = await send(method, path, body);
  return schema.parse(await response.json());
}

export function apiGet<T extends z.ZodType>(path: string, schema: T): Promise<z.infer<T>> {
  return request('GET', path, schema);
}

export function apiPost<T extends z.ZodType>(
  path: string,
  schema: T,
  body?: unknown,
): Promise<z.infer<T>> {
  return request('POST', path, schema, body);
}

export function apiPatch<T extends z.ZodType>(
  path: string,
  schema: T,
  body: unknown,
): Promise<z.infer<T>> {
  return request('PATCH', path, schema, body);
}

export function apiPut<T extends z.ZodType>(
  path: string,
  schema: T,
  body: unknown,
): Promise<z.infer<T>> {
  return request('PUT', path, schema, body);
}

// For answers with no body, such as 204.
export async function apiDelete(path: string): Promise<void> {
  await send('DELETE', path);
}

// An answer with its ETag, such as the workout. The ETag is kept as the server wrote it.
export interface WithEtag<T> {
  data: T;
  etag: string;
}

async function readWithEtag<T extends z.ZodType>(
  response: Response,
  schema: T,
): Promise<WithEtag<z.infer<T>>> {
  const etag = response.headers.get('etag');
  if (!etag) {
    throw new Error('The answer has no ETag');
  }
  return { data: schema.parse(await response.json()), etag };
}

export async function apiGetWithEtag<T extends z.ZodType>(
  path: string,
  schema: T,
): Promise<WithEtag<z.infer<T>>> {
  return readWithEtag(await send('GET', path), schema);
}

// Replaces a resource that has an ETag. A stale etag throws ApiError with status 412.
export async function apiPutIfMatch<T extends z.ZodType>(
  path: string,
  schema: T,
  body: unknown,
  etag: string,
): Promise<WithEtag<z.infer<T>>> {
  return readWithEtag(await send('PUT', path, body, { 'if-match': etag }), schema);
}
