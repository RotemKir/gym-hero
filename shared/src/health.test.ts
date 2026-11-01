import { describe, expect, it } from 'vitest';
import { healthResponseSchema } from './health.ts';

describe('healthResponseSchema', () => {
  it('accepts the ok payload', () => {
    expect(healthResponseSchema.parse({ status: 'ok', database: 'ok' })).toEqual({
      status: 'ok',
      database: 'ok',
    });
  });

  it.each([
    ['a wrong status', { status: 'down', database: 'ok' }],
    ['a wrong database value', { status: 'ok', database: 'down' }],
    ['a missing field', { status: 'ok' }],
    ['a non-object', 'ok'],
  ])('rejects %s', (_label, payload) => {
    expect(healthResponseSchema.safeParse(payload).success).toBe(false);
  });
});
