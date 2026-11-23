import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { buildOpenApiDocument } from './openapi.ts';

const documentSchema = z.object({
  openapi: z.string(),
  info: z.object({ version: z.string() }),
  paths: z.record(
    z.string(),
    z.record(
      z.string(),
      z.object({
        parameters: z
          .array(z.object({ name: z.string(), in: z.string(), required: z.boolean() }))
          .optional(),
        requestBody: z.unknown().optional(),
        responses: z.record(z.string(), z.unknown()),
      }),
    ),
  ),
});

const document = documentSchema.parse(buildOpenApiDocument('1.2.3'));

describe('buildOpenApiDocument', () => {
  it('carries the app version', () => {
    expect(document.openapi).toBe('3.1.0');
    expect(document.info.version).toBe('1.2.3');
  });

  it('describes every route of the API', () => {
    const operations = Object.entries(document.paths).flatMap(([path, methods]) =>
      Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`),
    );
    expect(operations.toSorted()).toEqual([
      'DELETE /api/exercises/{id}',
      'DELETE /api/users/{id}',
      'GET /api/exercises',
      'GET /api/exercises/{id}',
      'GET /api/health',
      'GET /api/users',
      'GET /api/users/{id}',
      'GET /api/users/{userId}/activities',
      'GET /api/users/{userId}/activities/metrics',
      'GET /api/users/{userId}/activities/types',
      'GET /api/users/{userId}/activities/{id}',
      'GET /api/users/{userId}/activities/{id}/workout',
      'GET /api/users/{userId}/sync-runs',
      'PATCH /api/exercises/{id}',
      'PATCH /api/users/{id}',
      'POST /api/exercises',
      'POST /api/users',
      'POST /api/users/test-key',
      'POST /api/users/{userId}/sync',
      'PUT /api/users/{userId}/activities/{id}/workout',
    ]);
  });

  it('lists the sync status as a required field of a user', () => {
    const reply = JSON.stringify(document.paths['/api/users/{id}']?.get?.responses['200']);
    expect(reply).toContain(
      '"syncStatus":{"type":"string","enum":["syncing","error","synced","never"]}',
    );
    expect(reply).toContain('"required":["id","name","garminKeyMask","syncStatus"]');
  });

  it('turns the query schemas into query parameters', () => {
    const names = document.paths['/api/users/{userId}/activities']?.get?.parameters?.map(
      ({ name }) => name,
    );
    expect(names?.toSorted()).toEqual(['from', 'limit', 'offset', 'to', 'types', 'userId']);
  });

  it('requires If-Match and a body to save a workout', () => {
    const put = document.paths['/api/users/{userId}/activities/{id}/workout']?.put;
    expect(put?.parameters).toContainEqual(
      expect.objectContaining({ name: 'If-Match', in: 'header', required: true }),
    );
    expect(put?.requestBody).toBeDefined();
    expect(Object.keys(put?.responses ?? {})).toEqual(['200', '400', '404', '412', '422', '428']);
  });

  it('names every 422 code of a workout save, and not the one the body schema answers with 400', () => {
    const put = document.paths['/api/users/{userId}/activities/{id}/workout']?.put;
    const description = JSON.stringify(put?.responses?.['422']);
    for (const code of [
      'not_strength',
      'exercise_not_found',
      'superset_too_small',
      'superset_value_on_set',
      'duplicate_id',
      'id_in_other_activity',
    ]) {
      expect(description).toContain(code);
    }
    expect(description).not.toContain('invalid_set_values');
  });
});
