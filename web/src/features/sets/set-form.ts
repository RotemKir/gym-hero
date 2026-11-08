import {
  DURATION_SECONDS_MAX,
  REPETITIONS_MAX,
  ROUNDS_MAX,
  type ActivitySet,
} from '@gym-hero/shared';

// The default is UI logic. The database has no default, and the sets from before UC-04 have no rounds.
export const DEFAULT_ROUNDS = 3;

// What the three fields of the set popup hold, as typed.
export interface SetFormText {
  rounds: string;
  repetitions: string;
  durationSeconds: string;
}

export type SetFormField = keyof SetFormText;

// The parsed fields, each null when empty.
export interface SetFormValues {
  rounds: number | null;
  repetitions: number | null;
  durationSeconds: number | null;
}

export type SetFormResult =
  | { ok: true; values: SetFormValues }
  | { ok: false; error: string; field: SetFormField };

type Amounts = Pick<ActivitySet, 'repetitions' | 'durationSeconds' | 'rounds'>;

const text = (value: number | null) => (value === null ? '' : String(value));

// Add mode starts with the default rounds and nothing else. Edit mode starts with the stored values.
export function initialForm(set: Amounts | null): SetFormText {
  if (!set) {
    return { rounds: String(DEFAULT_ROUNDS), repetitions: '', durationSeconds: '' };
  }
  return {
    rounds: text(set.rounds),
    repetitions: text(set.repetitions),
    durationSeconds: text(set.durationSeconds),
  };
}

// A set holds repetitions or time. Typing a value in one clears the other.
export function editForm(form: SetFormText, field: SetFormField, value: string): SetFormText {
  const next = { ...form, [field]: value };
  if (value.trim() === '') {
    return next;
  }
  if (field === 'repetitions') {
    next.durationSeconds = '';
  } else if (field === 'durationSeconds') {
    next.repetitions = '';
  }
  return next;
}

// In the order the fields appear in the popup, so the first mistake shown is the top one.
const FIELDS: readonly { field: SetFormField; label: string; max: number }[] = [
  { field: 'rounds', label: 'Rounds', max: ROUNDS_MAX },
  { field: 'repetitions', label: 'Repetitions', max: REPETITIONS_MAX },
  { field: 'durationSeconds', label: 'Time', max: DURATION_SECONDS_MAX },
];

// An empty field is null. Anything else must be a whole number from 1 to the field's maximum.
export function parseForm(form: SetFormText): SetFormResult {
  const values: SetFormValues = { rounds: null, repetitions: null, durationSeconds: null };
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

// "3 rounds x 10 reps" for rounds and repetitions, "3 rounds x 45 s" for rounds and time.
// Without rounds it is "10 reps" or "45 s", with rounds only "3 rounds", and with nothing it is empty.
export function setSummary({ rounds, repetitions, durationSeconds }: Amounts): string {
  let amount = '';
  if (repetitions !== null) {
    amount = `${repetitions} reps`;
  } else if (durationSeconds !== null) {
    amount = `${durationSeconds} s`;
  }
  if (rounds !== null) {
    return amount ? `${rounds} rounds x ${amount}` : `${rounds} rounds`;
  }
  return amount;
}
