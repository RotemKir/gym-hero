import { describe, expect, it } from 'vitest';
import {
  createExerciseBodySchema,
  createSetBodySchema,
  exerciseNameKey,
  normalizeExerciseName,
  updateSetBodySchema,
} from './exercise.ts';

describe('normalizeExerciseName', () => {
  it('trims and collapses inner whitespace', () => {
    expect(normalizeExerciseName('  Bench \t  press ')).toBe('Bench press');
  });
});

describe('exerciseNameKey', () => {
  it('ignores case and spacing', () => {
    expect(exerciseNameKey(' BENCH   Press')).toBe('bench press');
  });
});

describe('createExerciseBodySchema', () => {
  it('returns the normalised name', () => {
    expect(createExerciseBodySchema.parse({ name: '  Squat  ' })).toEqual({ name: 'Squat' });
  });

  it('rejects an empty name and a blank one', () => {
    expect(createExerciseBodySchema.safeParse({ name: '' }).success).toBe(false);
    expect(createExerciseBodySchema.safeParse({ name: '   ' }).success).toBe(false);
  });

  it('accepts 60 characters and rejects 61', () => {
    expect(createExerciseBodySchema.safeParse({ name: 'a'.repeat(60) }).success).toBe(true);
    expect(createExerciseBodySchema.safeParse({ name: 'a'.repeat(61) }).success).toBe(false);
  });

  it('counts the length after collapsing spaces', () => {
    const name = `${'a'.repeat(30)}      ${'b'.repeat(29)}`;
    expect(createExerciseBodySchema.safeParse({ name }).success).toBe(true);
  });

  it('rejects a missing or non-string name', () => {
    expect(createExerciseBodySchema.safeParse({}).success).toBe(false);
    expect(createExerciseBodySchema.safeParse({ name: 5 }).success).toBe(false);
  });
});

const EXERCISE_ID = '00000000-0000-4000-8000-000000000000';

describe('createSetBodySchema', () => {
  const accepts = (extra: Record<string, unknown>) =>
    createSetBodySchema.safeParse({ exerciseId: EXERCISE_ID, ...extra }).success;

  it('needs a uuid exercise id', () => {
    expect(createSetBodySchema.safeParse({ exerciseId: 'nope' }).success).toBe(false);
    expect(createSetBodySchema.safeParse({}).success).toBe(false);
  });

  it('accepts an exercise alone and with an amount and rounds', () => {
    expect(accepts({})).toBe(true);
    expect(accepts({ repetitions: 10, rounds: 3 })).toBe(true);
    expect(accepts({ durationSeconds: 45, rounds: 3 })).toBe(true);
  });

  it('accepts null as an empty value', () => {
    expect(accepts({ repetitions: null, durationSeconds: null, rounds: null })).toBe(true);
  });

  it.each([
    ['repetitions', 1, 100],
    ['durationSeconds', 1, 600],
    ['rounds', 1, 20],
  ])('accepts the limits of %s and rejects the values outside them', (field, min, max) => {
    expect([accepts({ [field]: min }), accepts({ [field]: max })]).toEqual([true, true]);
    expect([accepts({ [field]: min - 1 }), accepts({ [field]: max + 1 })]).toEqual([false, false]);
  });

  it('rejects a fraction and a string', () => {
    expect(accepts({ rounds: 2.5 })).toBe(false);
    expect(accepts({ rounds: '3' })).toBe(false);
  });

  it('rejects repetitions and time together', () => {
    expect(accepts({ repetitions: 10, durationSeconds: 45 })).toBe(false);
  });
});

describe('updateSetBodySchema', () => {
  const accepts = (body: Record<string, unknown>) => updateSetBodySchema.safeParse(body).success;

  it('accepts any one field', () => {
    expect(accepts({ exerciseId: EXERCISE_ID })).toBe(true);
    expect(accepts({ repetitions: 8 })).toBe(true);
    expect(accepts({ durationSeconds: 30 })).toBe(true);
    expect(accepts({ rounds: 4 })).toBe(true);
  });

  it('accepts null to clear a value', () => {
    expect(accepts({ repetitions: null, durationSeconds: null, rounds: null })).toBe(true);
  });

  it('rejects an empty body', () => {
    expect(accepts({})).toBe(false);
  });

  it('rejects a bad exercise id and a value out of range', () => {
    expect(accepts({ exerciseId: 'x' })).toBe(false);
    expect(accepts({ repetitions: 101 })).toBe(false);
    expect(accepts({ durationSeconds: 601 })).toBe(false);
    expect(accepts({ rounds: 21 })).toBe(false);
  });

  it('rejects repetitions and time together but allows one next to a null', () => {
    expect(accepts({ repetitions: 10, durationSeconds: 45 })).toBe(false);
    expect(accepts({ repetitions: 10, durationSeconds: null })).toBe(true);
  });
});

describe('weights in the set bodies', () => {
  const create = (extra: Record<string, unknown>) =>
    createSetBodySchema.safeParse({ exerciseId: EXERCISE_ID, ...extra }).success;
  const update = (body: Record<string, unknown>) => updateSetBodySchema.safeParse(body).success;

  it.each([3, 12.5, 100])('accepts %s kg', (weightKg) => {
    expect([create({ weightKg }), update({ weightKg })]).toEqual([true, true]);
  });

  it.each([2.5, 100.5, 12.3, 0, -5, '10'])('rejects %s kg', (weightKg) => {
    expect([create({ weightKg }), update({ weightKg })]).toEqual([false, false]);
  });

  it('accepts a count of 1 or 2 with a weight and rejects others', () => {
    expect(create({ weightKg: 10, weightCount: 1 })).toBe(true);
    expect(create({ weightKg: 10, weightCount: 2 })).toBe(true);
    expect(create({ weightKg: 10, weightCount: 3 })).toBe(false);
    expect(update({ weightKg: 10, weightCount: 0 })).toBe(false);
  });

  it('rejects a count without a weight on create', () => {
    expect(create({ weightCount: 2 })).toBe(false);
    expect(create({ weightKg: null, weightCount: 1 })).toBe(false);
    expect(create({ weightKg: null, weightCount: null })).toBe(true);
  });

  it('rejects a count next to a null weight on update but allows a count alone', () => {
    expect(update({ weightKg: null, weightCount: 2 })).toBe(false);
    expect(update({ weightKg: null, weightCount: null })).toBe(true);
    expect(update({ weightCount: 2 })).toBe(true);
  });
});
