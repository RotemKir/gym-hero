import { describe, expect, it } from 'vitest';
import {
  editForm,
  initialForm,
  parseForm,
  setSummary,
  toggleWeightCount,
  type SetFormText,
} from './set-form.ts';

const form = (overrides: Partial<SetFormText> = {}): SetFormText => ({
  rounds: '',
  repetitions: '',
  durationSeconds: '',
  weightKg: '',
  weightCount: 1,
  ...overrides,
});

const NO_WEIGHT = { weightKg: null, weightCount: null } as const;

describe('initialForm', () => {
  it('starts add mode with 3 rounds and nothing else', () => {
    expect(initialForm(null)).toEqual(form({ rounds: '3' }));
  });

  it('shows the stored values in edit mode', () => {
    const set = { rounds: 4, repetitions: 8, durationSeconds: null, ...NO_WEIGHT };
    expect(initialForm(set)).toEqual(form({ rounds: '4', repetitions: '8' }));
  });

  it('shows a stored weight and its count', () => {
    const set = { rounds: null, repetitions: null, durationSeconds: null };
    expect(initialForm({ ...set, weightKg: 12.5, weightCount: 2 })).toEqual(
      form({ weightKg: '12.5', weightCount: 2 }),
    );
  });

  it('leaves empty what an old set does not have', () => {
    const empty = { rounds: null, repetitions: null, durationSeconds: null, ...NO_WEIGHT };
    expect(initialForm(empty)).toEqual(form());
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

describe('weight in the form', () => {
  it('resets the count to one when the weight is cleared', () => {
    const two = form({ weightKg: '10', weightCount: 2 });
    expect(editForm(two, 'weightKg', '').weightCount).toBe(1);
    expect(editForm(two, 'weightKg', '12').weightCount).toBe(2);
  });

  it('does not touch the amounts when the weight changes', () => {
    const next = editForm(form({ repetitions: '10' }), 'weightKg', '20');
    expect(next).toEqual(form({ repetitions: '10', weightKg: '20' }));
  });

  it('flips the count between one and two', () => {
    expect(toggleWeightCount(form()).weightCount).toBe(2);
    expect(toggleWeightCount(form({ weightCount: 2 })).weightCount).toBe(1);
  });
});

describe('parseForm', () => {
  it('parses every field and trims spaces', () => {
    expect(parseForm(form({ rounds: ' 3 ', repetitions: '10' }))).toEqual({
      ok: true,
      values: { rounds: 3, repetitions: 10, durationSeconds: null, ...NO_WEIGHT },
    });
  });

  it('treats empty fields as null', () => {
    expect(parseForm(form())).toEqual({
      ok: true,
      values: { rounds: null, repetitions: null, durationSeconds: null, ...NO_WEIGHT },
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

  it.each(['3', '12.5', '12.50', '100', ' 20 ', '3.0'])('accepts the weight "%s"', (weightKg) => {
    expect(parseForm(form({ weightKg })).ok).toBe(true);
  });

  it('returns the weight with its count', () => {
    const result = parseForm(form({ weightKg: '12.5', weightCount: 2 }));
    expect(result).toMatchObject({ ok: true, values: { weightKg: 12.5, weightCount: 2 } });
  });

  it('returns no count for an empty weight', () => {
    const result = parseForm(form({ weightKg: ' ', weightCount: 2 }));
    expect(result).toMatchObject({ ok: true, values: NO_WEIGHT });
  });

  it.each(['2.5', '2', '100.5', '101', '12.3', '12,5', 'abc', '-5', '0', '1e1', '.5', '10.'])(
    'rejects the weight "%s"',
    (weightKg) => {
      expect(parseForm(form({ weightKg }))).toEqual({
        ok: false,
        error: 'Weight must be from 3 to 100 kg in steps of 0.5.',
        field: 'weightKg',
      });
    },
  );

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
  const summary = (
    rounds: number | null,
    repetitions: number | null,
    time: number | null,
    weight: { weightKg: number | null; weightCount: 1 | 2 | null } = NO_WEIGHT,
  ) => setSummary({ rounds, repetitions, durationSeconds: time, ...weight });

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

  it('appends one weight or two after a comma', () => {
    expect(summary(3, 10, null, { weightKg: 20, weightCount: 1 })).toBe(
      '3 rounds x 10 reps, 20 kg',
    );
    expect(summary(3, 10, null, { weightKg: 10, weightCount: 2 })).toBe(
      '3 rounds x 10 reps, 2 x 10 kg',
    );
    expect(summary(3, null, 45, { weightKg: 12.5, weightCount: 1 })).toBe(
      '3 rounds x 45 s, 12.5 kg',
    );
  });

  it('reads a weight alone and a weight after rounds only', () => {
    expect(summary(null, null, null, { weightKg: 20, weightCount: 1 })).toBe('20 kg');
    expect(summary(null, null, null, { weightKg: 10, weightCount: 2 })).toBe('2 x 10 kg');
    expect(summary(3, null, null, { weightKg: 20, weightCount: 1 })).toBe('3 rounds, 20 kg');
  });
});
