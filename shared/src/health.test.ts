import { describe, expect, it } from 'vitest';
import { healthResponseSchema } from './health.ts';

const ok = { status: 'ok', database: 'ok', version: '0.1.0', commit: 'abc1234' };

describe('healthResponseSchema', () => {
  it('accepts the ok payload', () => {
    expect(healthResponseSchema.parse(ok)).toEqual(ok);
  });

  it.each([
    ['a wrong status', { ...ok, status: 'down' }],
    ['a wrong database value', { ...ok, database: 'down' }],
    ['a missing status', { database: 'ok', version: '0.1.0', commit: 'abc' }],
    ['a missing version', { status: 'ok', database: 'ok', commit: 'abc' }],
    ['a missing commit', { status: 'ok', database: 'ok', version: '0.1.0' }],
    ['an empty version', { ...ok, version: '' }],
    ['a non-object', 'ok'],
  ])('rejects %s', (_label, payload) => {
    expect(healthResponseSchema.safeParse(payload).success).toBe(false);
  });
});
