import { describe, expect, it } from 'vitest';
import {
  createExerciseBodySchema,
  exerciseNameKey,
  normalizeExerciseName,
  setBodySchema,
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

describe('setBodySchema', () => {
  it('needs a uuid exercise id', () => {
    expect(setBodySchema.safeParse({ exerciseId: 'nope' }).success).toBe(false);
    expect(setBodySchema.safeParse({}).success).toBe(false);
  });
});
