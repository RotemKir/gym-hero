import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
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
