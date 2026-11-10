import { DURATION_SECONDS_MAX, ROUNDS_MAX } from '@gym-hero/shared';
import { DEFAULT_ROUNDS } from './set-form.ts';

// What the fields of the superset popup hold, as typed.
export interface SupersetFormText {
  rounds: string;
  durationSeconds: string;
}

export type SupersetField = keyof SupersetFormText;

// The parsed fields, each null when empty.
export interface SupersetValues {
  rounds: number | null;
  durationSeconds: number | null;
}

export type SupersetFormResult =
  | { ok: true; values: SupersetValues }
  | { ok: false; error: string; field: SupersetField };

const text = (value: number | null) => (value === null ? '' : String(value));

// A superset with no rounds opens with the default, as a new set does. Clearing the field and saving
// still leaves the superset without rounds.
export function initialSupersetForm(values: SupersetValues): SupersetFormText {
  return {
    rounds: values.rounds === null ? String(DEFAULT_ROUNDS) : text(values.rounds),
    durationSeconds: text(values.durationSeconds),
  };
}

const FIELDS: readonly { field: SupersetField; label: string; max: number }[] = [
  { field: 'rounds', label: 'Rounds', max: ROUNDS_MAX },
  { field: 'durationSeconds', label: 'Time', max: DURATION_SECONDS_MAX },
];

// An empty field is null. Anything else must be a whole number from 1 to the field's maximum.
export function parseSupersetForm(form: SupersetFormText): SupersetFormResult {
  const values: SupersetValues = { rounds: null, durationSeconds: null };
  for (const { field, label, max } of FIELDS) {
    const raw = form[field].trim();
    if (raw === '') {
      continue;
    }
    const value = Number(raw);
    if (!/^\d+$/.test(raw) || value < 1 || value > max) {
      return { ok: false, error: `${label} must be a whole number from 1 to ${max}.`, field };
    }
    values[field] = value;
  }
  return { ok: true, values };
}

// "3 rounds x 360 s", "360 s" or "3 rounds". Empty when the superset has neither.
// The time is for the whole block, so it is not per round.
export function supersetSummary({ rounds, durationSeconds }: SupersetValues): string {
  if (durationSeconds === null) {
    return rounds === null ? '' : `${rounds} rounds`;
  }
  return rounds === null ? `${durationSeconds} s` : `${rounds} rounds x ${durationSeconds} s`;
}
