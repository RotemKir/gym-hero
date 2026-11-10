import { describe, expect, it } from 'vitest';
import { initialSupersetForm, parseSupersetForm, supersetSummary } from './superset-form.ts';

describe('initialSupersetForm', () => {
  it('opens a superset without rounds with the default of 3 and an empty time', () => {
    expect(initialSupersetForm({ rounds: null, durationSeconds: null })).toEqual({
      rounds: '3',
      durationSeconds: '',
    });
  });

  it('keeps the default of 3 next to a stored time', () => {
    expect(initialSupersetForm({ rounds: null, durationSeconds: 90 })).toEqual({
      rounds: '3',
      durationSeconds: '90',
    });
  });

  it('shows the stored values', () => {
    expect(initialSupersetForm({ rounds: 3, durationSeconds: 360 })).toEqual({
      rounds: '3',
      durationSeconds: '360',
    });
  });
});

describe('parseSupersetForm', () => {
  it('reads empty fields as null', () => {
    expect(parseSupersetForm({ rounds: ' ', durationSeconds: '' })).toEqual({
      ok: true,
      values: { rounds: null, durationSeconds: null },
    });
  });

  it('reads both values and accepts the limits', () => {
    expect(parseSupersetForm({ rounds: '20', durationSeconds: '600' })).toEqual({
      ok: true,
      values: { rounds: 20, durationSeconds: 600 },
    });
    expect(parseSupersetForm({ rounds: '1', durationSeconds: '1' }).ok).toBe(true);
  });

  it.each([
    ['0', 'Rounds must be a whole number from 1 to 20.'],
    ['21', 'Rounds must be a whole number from 1 to 20.'],
    ['1.5', 'Rounds must be a whole number from 1 to 20.'],
    ['abc', 'Rounds must be a whole number from 1 to 20.'],
  ])('rejects rounds %s', (rounds, error) => {
    expect(parseSupersetForm({ rounds, durationSeconds: '' })).toEqual({
      ok: false,
      error,
      field: 'rounds',
    });
  });

  it.each(['0', '601', '-5'])('rejects time %s', (durationSeconds) => {
    expect(parseSupersetForm({ rounds: '', durationSeconds })).toEqual({
      ok: false,
      error: 'Time must be a whole number from 1 to 600.',
      field: 'durationSeconds',
    });
  });

  it('reports the rounds first when both are wrong', () => {
    const result = parseSupersetForm({ rounds: '0', durationSeconds: '0' });
    expect(!result.ok && result.field).toBe('rounds');
  });
});

describe('supersetSummary', () => {
  it.each([
    [{ rounds: 3, durationSeconds: 360 }, '3 rounds x 360 s'],
    [{ rounds: null, durationSeconds: 360 }, '360 s'],
    [{ rounds: 3, durationSeconds: null }, '3 rounds'],
    [{ rounds: null, durationSeconds: null }, ''],
  ])('writes %j as "%s"', (values, expected) => {
    expect(supersetSummary(values)).toBe(expected);
  });
});
