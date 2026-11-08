import { describe, expect, it } from 'vitest';
import { editForm, initialForm, parseForm, setSummary, type SetFormText } from './set-form.ts';

const form = (overrides: Partial<SetFormText> = {}): SetFormText => ({
  rounds: '',
  repetitions: '',
  durationSeconds: '',
  ...overrides,
});

describe('initialForm', () => {
  it('starts add mode with 3 rounds and nothing else', () => {
    expect(initialForm(null)).toEqual({ rounds: '3', repetitions: '', durationSeconds: '' });
  });

  it('shows the stored values in edit mode', () => {
    expect(initialForm({ rounds: 4, repetitions: 8, durationSeconds: null })).toEqual({
      rounds: '4',
      repetitions: '8',
      durationSeconds: '',
    });
  });

  it('leaves empty what an old set does not have', () => {
    expect(initialForm({ rounds: null, repetitions: null, durationSeconds: null })).toEqual(form());
  });
});

describe('editForm', () => {
  it('clears time when repetitions are typed', () => {
    const next = editForm(form({ durationSeconds: '45' }), 'repetitions', '10');
    expect(next).toEqual(form({ repetitions: '10' }));
  });

  it('clears repetitions when time is typed', () => {
    const next = editForm(form({ repetitions: '10' }), 'durationSeconds', '45');
    expect(next).toEqual(form({ durationSeconds: '45' }));
  });

  it('keeps the other amount when a field is emptied', () => {
    expect(editForm(form({ durationSeconds: '45' }), 'repetitions', '  ').durationSeconds).toBe(
      '45',
    );
    expect(editForm(form({ repetitions: '1' }), 'repetitions', '')).toEqual(form());
  });

  it('does not touch the amounts when rounds change', () => {
    const next = editForm(form({ repetitions: '10' }), 'rounds', '5');
    expect(next).toEqual(form({ repetitions: '10', rounds: '5' }));
  });

  it('also clears the other amount for text that is not a number', () => {
    expect(editForm(form({ durationSeconds: '45' }), 'repetitions', 'abc').durationSeconds).toBe(
      '',
    );
  });
});

describe('parseForm', () => {
  it('parses every field and trims spaces', () => {
    expect(parseForm(form({ rounds: ' 3 ', repetitions: '10' }))).toEqual({
      ok: true,
      values: { rounds: 3, repetitions: 10, durationSeconds: null },
    });
  });

  it('treats empty fields as null', () => {
    expect(parseForm(form())).toEqual({
      ok: true,
      values: { rounds: null, repetitions: null, durationSeconds: null },
    });
  });

  it('accepts the limits', () => {
    expect(parseForm(form({ rounds: '20', repetitions: '100' })).ok).toBe(true);
    expect(parseForm(form({ rounds: '1', durationSeconds: '600' })).ok).toBe(true);
  });

  it.each([
    ['rounds', '0', 'Rounds must be a whole number from 1 to 20.'],
    ['rounds', '21', 'Rounds must be a whole number from 1 to 20.'],
    ['repetitions', '101', 'Repetitions must be a whole number from 1 to 100.'],
    ['repetitions', '0', 'Repetitions must be a whole number from 1 to 100.'],
    ['durationSeconds', '601', 'Time must be a whole number from 1 to 600.'],
    ['durationSeconds', '2.5', 'Time must be a whole number from 1 to 600.'],
    ['rounds', 'abc', 'Rounds must be a whole number from 1 to 20.'],
    ['rounds', '-1', 'Rounds must be a whole number from 1 to 20.'],
    ['repetitions', '1e2', 'Repetitions must be a whole number from 1 to 100.'],
  ] as const)('rejects %s = "%s"', (field, value, error) => {
    expect(parseForm(form({ [field]: value }))).toEqual({ ok: false, error, field });
  });

  it('reports the first mistake in the order of the popup', () => {
    const result = parseForm(form({ rounds: '99', repetitions: '999' }));
    expect(result).toEqual({
      ok: false,
      error: 'Rounds must be a whole number from 1 to 20.',
      field: 'rounds',
    });
  });
});

describe('setSummary', () => {
  const summary = (rounds: number | null, repetitions: number | null, time: number | null) =>
    setSummary({ rounds, repetitions, durationSeconds: time });

  it('reads rounds x repetitions and rounds x time', () => {
    expect(summary(3, 10, null)).toBe('3 rounds x 10 reps');
    expect(summary(3, null, 45)).toBe('3 rounds x 45 s');
  });

  it('reads the amount alone without rounds', () => {
    expect(summary(null, 10, null)).toBe('10 reps');
    expect(summary(null, null, 45)).toBe('45 s');
  });

  it('reads rounds alone', () => {
    expect(summary(3, null, null)).toBe('3 rounds');
  });

  it('is empty without values', () => {
    expect(summary(null, null, null)).toBe('');
  });
});
