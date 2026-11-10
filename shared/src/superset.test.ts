import { describe, expect, it } from 'vitest';
import { isAdjacentRun, supersetBodySchema, updateSupersetBodySchema } from './superset.ts';

const list = ['a', 'b', 'c', 'd', 'e'];

describe('isAdjacentRun', () => {
  it.each([[['b', 'c']], [['c', 'b']], [['a', 'b', 'c', 'd', 'e']], [['e']]])(
    'accepts %j',
    (chosen) => {
      expect(isAdjacentRun(list, chosen)).toBe(true);
    },
  );

  it.each([
    ['a gap', ['a', 'c']],
    ['an empty choice', []],
    ['a repeated id', ['b', 'b']],
    ['an unknown id', ['b', 'x']],
    ['only unknown ids', ['x']],
  ])('rejects %s', (_name, chosen) => {
    expect(isAdjacentRun(list, chosen)).toBe(false);
  });
});

describe('supersetBodySchema', () => {
  const id = '00000000-0000-4000-8000-000000000001';

  it('accepts a list of ids, also a short one', () => {
    expect(supersetBodySchema.safeParse({ setIds: [id] }).success).toBe(true);
  });

  it.each([{}, { setIds: 'x' }, { setIds: ['nope'] }])('rejects %j', (body) => {
    expect(supersetBodySchema.safeParse(body).success).toBe(false);
  });
});

describe('updateSupersetBodySchema', () => {
  it.each([
    [{ rounds: 3 }],
    [{ durationSeconds: 360 }],
    [{ rounds: 20, durationSeconds: 600 }],
    [{ rounds: null }],
    [{ rounds: null, durationSeconds: null }],
  ])('accepts %j', (body) => {
    expect(updateSupersetBodySchema.safeParse(body).success).toBe(true);
  });

  it.each([
    [{}],
    [{ rounds: 0 }],
    [{ rounds: 21 }],
    [{ rounds: 2.5 }],
    [{ durationSeconds: 0 }],
    [{ durationSeconds: 601 }],
    [{ rounds: '3' }],
  ])('rejects %j', (body) => {
    expect(updateSupersetBodySchema.safeParse(body).success).toBe(false);
  });

  it('keeps a missing field missing, so the service can tell it from a null', () => {
    expect(updateSupersetBodySchema.parse({ rounds: 3 })).toEqual({ rounds: 3 });
  });
});
