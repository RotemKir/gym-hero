import {
  DURATION_SECONDS_MAX,
  REPETITIONS_MAX,
  ROUNDS_MAX,
  WEIGHT_KG_MAX,
  WEIGHT_KG_MIN,
  WEIGHT_KG_STEP,
  type ActivitySet,
} from '@gym-hero/shared';

// The default is UI logic. The database has no default, and the sets from before UC-04 have no rounds.
export const DEFAULT_ROUNDS = 3;

export type WeightCount = 1 | 2;

// What the fields of the set popup hold, as typed. The count is kept even while the weight is empty,
// and it only counts when there is a weight.
export interface SetFormText {
  rounds: string;
  repetitions: string;
  durationSeconds: string;
  weightKg: string;
  weightCount: WeightCount;
}

export type SetFormField = 'rounds' | 'repetitions' | 'durationSeconds' | 'weightKg';

// The parsed fields, each null when empty. The count is null exactly when the weight is.
export interface SetFormValues {
  rounds: number | null;
  repetitions: number | null;
  durationSeconds: number | null;
  weightKg: number | null;
  weightCount: WeightCount | null;
}

export type SetFormResult =
  | { ok: true; values: SetFormValues }
  | { ok: false; error: string; field: SetFormField };

type Amounts = Pick<
  ActivitySet,
  'repetitions' | 'durationSeconds' | 'rounds' | 'weightKg' | 'weightCount'
>;

const text = (value: number | null) => (value === null ? '' : String(value));

// Add mode starts with the default rounds and nothing else. Edit mode starts with the stored values.
export function initialForm(set: Amounts | null): SetFormText {
  if (!set) {
    return {
      rounds: String(DEFAULT_ROUNDS),
      repetitions: '',
      durationSeconds: '',
      weightKg: '',
      weightCount: 1,
    };
  }
  return {
    rounds: text(set.rounds),
    repetitions: text(set.repetitions),
    durationSeconds: text(set.durationSeconds),
    weightKg: text(set.weightKg),
    weightCount: set.weightCount ?? 1,
  };
}

// A set holds repetitions or time. Typing a value in one clears the other.
export function editForm(form: SetFormText, field: SetFormField, value: string): SetFormText {
  const next = { ...form, [field]: value };
  if (field === 'weightKg' && value.trim() === '') {
    // A new weight starts as one weight.
    next.weightCount = 1;
  }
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

// The pill flips between one weight and two.
export function toggleWeightCount(form: SetFormText): SetFormText {
  return { ...form, weightCount: form.weightCount === 1 ? 2 : 1 };
}

// In the order the fields appear in the popup, so the first mistake shown is the top one.
const FIELDS: readonly { field: Exclude<SetFormField, 'weightKg'>; label: string; max: number }[] =
  [
    { field: 'rounds', label: 'Rounds', max: ROUNDS_MAX },
    { field: 'repetitions', label: 'Repetitions', max: REPETITIONS_MAX },
    { field: 'durationSeconds', label: 'Time', max: DURATION_SECONDS_MAX },
  ];

// An empty field is null. Anything else must be a whole number from 1 to the field's maximum.
export function parseForm(form: SetFormText): SetFormResult {
  const values: SetFormValues = {
    rounds: null,
    repetitions: null,
    durationSeconds: null,
    weightKg: null,
    weightCount: null,
  };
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
  const weight = parseWeight(form.weightKg);
  if (!weight.ok) {
    return { ok: false, error: weight.error, field: 'weightKg' };
  }
  if (weight.value !== null) {
    values.weightKg = weight.value;
    values.weightCount = form.weightCount;
  }
  return { ok: true, values };
}

const WEIGHT_ERROR = `Weight must be from ${WEIGHT_KG_MIN} to ${WEIGHT_KG_MAX} kg in steps of ${WEIGHT_KG_STEP}.`;

// Empty is no weight. Otherwise a decimal with a point, from 3 to 100 in steps of 0.5.
function parseWeight(
  raw: string,
): { ok: true; value: number | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { ok: true, value: null };
  }
  const value = Number(trimmed);
  const isStep = Number.isInteger(value / WEIGHT_KG_STEP);
  if (!/^\d+(\.\d+)?$/.test(trimmed) || value < WEIGHT_KG_MIN || value > WEIGHT_KG_MAX || !isStep) {
    return { ok: false, error: WEIGHT_ERROR };
  }
  return { ok: true, value };
}

// "3 rounds x 10 reps" for rounds and repetitions, "3 rounds x 45 s" for rounds and time.
// Without rounds it is "10 reps" or "45 s", with rounds only "3 rounds", and with nothing it is empty.
// A weight follows after a comma: "20 kg", or "2 x 10 kg" for two weights.
export function setSummary({
  rounds,
  repetitions,
  durationSeconds,
  weightKg,
  weightCount,
}: Amounts): string {
  let amount = '';
  if (repetitions !== null) {
    amount = `${repetitions} reps`;
  } else if (durationSeconds !== null) {
    amount = `${durationSeconds} s`;
  }
  let load = amount;
  if (rounds !== null) {
    load = amount ? `${rounds} rounds x ${amount}` : `${rounds} rounds`;
  }
  if (weightKg === null) {
    return load;
  }
  const weight = weightCount === 2 ? `2 x ${weightKg} kg` : `${weightKg} kg`;
  return load ? `${load}, ${weight}` : weight;
}
