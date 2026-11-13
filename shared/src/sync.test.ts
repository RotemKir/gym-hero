import { describe, expect, it } from 'vitest';
import {
  activeCalories,
  syncRunSchema,
  syncRunsQuerySchema,
  syncRunsResponseSchema,
} from './sync.ts';

const run = {
  id: '3f2b8a52-6d0e-4f0e-9d5e-0c1c2b3a4d5e',
  startedAt: '2026-11-06T16:42:00.000Z',
  finishedAt: '2026-11-06T16:42:04.000Z',
  isSuccess: true,
  error: null,
  newCount: 3,
  updatedCount: 1,
};

describe('syncRunSchema', () => {
  it('accepts a successful run', () => {
    expect(syncRunSchema.parse(run)).toEqual(run);
  });

  it('accepts a failed run with an error', () => {
    const failed = { ...run, isSuccess: false, error: 'Garmin did not answer in time' };
    expect(syncRunSchema.parse(failed)).toEqual(failed);
  });

  it.each([
    ['a failed run without an error', { ...run, isSuccess: false }],
    ['a successful run with an error', { ...run, error: 'boom' }],
    ['a negative count', { ...run, newCount: -1 }],
    ['a fractional count', { ...run, updatedCount: 1.5 }],
    ['an id that is not a uuid', { ...run, id: '42' }],
    ['a start that is not a date', { ...run, startedAt: 'yesterday' }],
    ['a missing field', { ...run, finishedAt: undefined }],
  ])('rejects %s', (_label, payload) => {
    expect(syncRunSchema.safeParse(payload).success).toBe(false);
  });
});

describe('syncRunsResponseSchema', () => {
  it('accepts runs with and without a last success', () => {
    const empty = { isRunning: false, lastSuccess: null, runs: [] };
    expect(syncRunsResponseSchema.parse(empty)).toEqual(empty);
    const full = { isRunning: true, lastSuccess: run, runs: [run] };
    expect(syncRunsResponseSchema.parse(full)).toEqual(full);
  });

  it('rejects a payload without isRunning', () => {
    expect(syncRunsResponseSchema.safeParse({ lastSuccess: null, runs: [] }).success).toBe(false);
  });
});

describe('activeCalories', () => {
  it('subtracts the resting calories from the total', () => {
    expect(activeCalories(497, 83)).toBe(414);
  });

  it('is zero when the activity burned only resting calories', () => {
    expect(activeCalories(83, 83)).toBe(0);
  });

  it.each([
    ['total calories are missing', null, 83],
    ['resting calories are missing', 497, null],
    ['both are missing', null, null],
    ['the result would be negative', 50, 83],
  ])('is null when %s', (_label, calories, bmr) => {
    expect(activeCalories(calories, bmr)).toBeNull();
  });
});

describe('syncRunsQuerySchema', () => {
  it('defaults the limit to 50 and coerces a string', () => {
    expect(syncRunsQuerySchema.parse({})).toEqual({ limit: 50 });
    expect(syncRunsQuerySchema.parse({ limit: '7' })).toEqual({ limit: 7 });
  });

  it('rejects a limit outside 1 to 200, a fraction or text', () => {
    for (const limit of ['0', '201', '1.5', 'abc']) {
      expect(syncRunsQuerySchema.safeParse({ limit }).success).toBe(false);
    }
  });
});
