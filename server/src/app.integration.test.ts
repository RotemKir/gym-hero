import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { testDatabaseUrl } from '../test/test-database.ts';
import { buildApp } from './app.ts';
import { createDatabase } from './db/client.ts';

const connection = createDatabase(testDatabaseUrl());
// Port 1 has no listener, so every query fails fast.
const unreachable = createDatabase(testDatabaseUrl({ ...process.env, POSTGRES_PORT: '1' }));
const webRoot = mkdtempSync(join(tmpdir(), 'gym-hero-web-'));
writeFileSync(join(webRoot, 'index.html'), '<!doctype html><title>spa</title>');

afterAll(async () => {
  await Promise.all([connection.close(), unreachable.close()]);
  rmSync(webRoot, { recursive: true, force: true });
});

describe('API docs', () => {
  it('serves the OpenAPI document with the app version', async () => {
    const app = buildApp(connection.db, { buildInfo: { version: '1.2.3', commit: 'abc1234' } });
    const response = await app.inject('/api/docs/json');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      openapi: '3.1.0',
      info: { title: 'Gym Hero API', version: '1.2.3' },
    });
    await app.close();
  });

  it('serves the Swagger UI, also next to the built web app', async () => {
    const app = buildApp(connection.db, { webRoot });
    const response = await app.inject('/api/docs/');
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/html');
    expect(response.body).toContain('swagger-ui');
    await app.close();
  });
});

describe('GET /api/health', () => {
  it('reports ok with a reachable database', async () => {
    const app = buildApp(connection.db);
    const response = await app.inject('/api/health');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      status: 'ok',
      database: 'ok',
      version: 'dev',
      commit: 'unknown',
    });
    await app.close();
  });

  it('reports the build info it was given', async () => {
    const app = buildApp(connection.db, { buildInfo: { version: '1.2.3', commit: 'abc1234' } });
    const response = await app.inject('/api/health');
    expect(response.json()).toMatchObject({ version: '1.2.3', commit: 'abc1234' });
    await app.close();
  });

  it('returns 503 in the error shape when the database is unreachable', async () => {
    const app = buildApp(unreachable.db);
    const response = await app.inject('/api/health');
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({
      error: { code: 'database_unavailable', message: 'Database is not reachable' },
    });
    await app.close();
  });
});

describe('not found handling', () => {
  it('returns the JSON error shape for an unknown API route', async () => {
    const app = buildApp(connection.db, { webRoot });
    const response = await app.inject('/api/nope');
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: { code: 'not_found', message: 'Route GET /api/nope not found' },
    });
    await app.close();
  });

  it('serves the SPA for a deep link when a web root is configured', async () => {
    const app = buildApp(connection.db, { webRoot });
    const response = await app.inject('/some/route');
    expect(response.statusCode).toBe(200);
    expect(response.body).toContain('<title>spa</title>');
    await app.close();
  });

  it('returns the JSON 404 for non-API routes when there is no web root', async () => {
    const app = buildApp(connection.db);
    const response = await app.inject('/some/route');
    expect(response.statusCode).toBe(404);
    await app.close();
  });
});

const errorBodySchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

describe('error handling', () => {
  it('answers malformed JSON with 400 in the error shape', async () => {
    const app = buildApp(connection.db);
    const response = await app.inject({
      method: 'PUT',
      url: '/api/users/00000000-0000-4000-8000-0000000000aa/activities/00000000-0000-4000-8000-000000000001/workout',
      headers: { 'content-type': 'application/json' },
      payload: '{not json',
    });
    expect(response.statusCode).toBe(400);
    expect(errorBodySchema.parse(response.json()).error.code).toBe('invalid_request');
    await app.close();
  });

  it('answers an over-limit body with 413 in the error shape', async () => {
    const app = buildApp(connection.db);
    const response = await app.inject({
      method: 'PUT',
      url: '/api/users/00000000-0000-4000-8000-0000000000aa/activities/00000000-0000-4000-8000-000000000001/workout',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ padding: 'x'.repeat(2 * 1024 * 1024) }),
    });
    expect(response.statusCode).toBe(413);
    expect(errorBodySchema.parse(response.json()).error.code).toBe('payload_too_large');
    await app.close();
  });

  it('hides the cause of an unexpected failure behind a generic 500', async () => {
    const app = buildApp(unreachable.db);
    const response = await app.inject('/api/users');
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      error: { code: 'internal_error', message: 'Something went wrong' },
    });
    await app.close();
  });
});
