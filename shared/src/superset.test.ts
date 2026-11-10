import { describe, expect, it } from 'vitest';
import { isAdjacentRun, supersetBodySchema } from './superset.ts';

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
