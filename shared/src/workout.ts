import { z } from 'zod';
import {
  DURATION_SECONDS_MAX,
  REPETITIONS_MAX,
  ROUNDS_MAX,
  WEIGHT_KG_MAX,
  WEIGHT_KG_MIN,
  WEIGHT_KG_STEP,
} from './exercise.ts';

// Bounds on the body only. A workout is short in practice.
export const WORKOUT_ITEMS_MAX = 500;
export const SUPERSET_SETS_MAX = 100;

const wholeNumber = (max: number) => z.number().int().min(1).max(max);

const weightKg = z.number().min(WEIGHT_KG_MIN).max(WEIGHT_KG_MAX).multipleOf(WEIGHT_KG_STEP);

// One weight, or two such as one in each hand. The kg value is per weight.
const weightCount = z.union([z.literal(1), z.literal(2)]);

// A missing amount is null. A set holds repetitions or time, never both, and a weight comes with its count.
const setValueShape = {
  repetitions: wholeNumber(REPETITIONS_MAX).nullable(),
  durationSeconds: wholeNumber(DURATION_SECONDS_MAX).nullable(),
  rounds: wholeNumber(ROUNDS_MAX).nullable(),
  weightKg: weightKg.nullable(),
  weightCount: weightCount.nullable(),
};

interface SetValues {
  repetitions: number | null;
  durationSeconds: number | null;
  rounds: number | null;
  weightKg: number | null;
  weightCount: 1 | 2 | null;
}

const hasValidValues = (set: SetValues) =>
  (set.repetitions === null || set.durationSeconds === null) &&
  (set.weightKg === null) === (set.weightCount === null);

const VALUE_RULES_MESSAGE =
  'A set holds repetitions or time, not both, and a weight needs its count';

const setBaseShape = { id: z.uuid(), exerciseId: z.uuid(), ...setValueShape };

// A set in a reply. The name comes from the exercise.
export const workoutSetSchema = z
  .object({ ...setBaseShape, exerciseName: z.string().min(1) })
  .refine(hasValidValues, { message: VALUE_RULES_MESSAGE });

// A set in the PUT body. The server looks the name up.
export const workoutSetBodySchema = z
  .object(setBaseShape)
  .refine(hasValidValues, { message: VALUE_RULES_MESSAGE });

export type WorkoutSet = z.infer<typeof workoutSetSchema>;
export type WorkoutSetBody = z.infer<typeof workoutSetBodySchema>;

const supersetShape = {
  id: z.uuid(),
  // The values of the whole block. The time is not per round.
  rounds: wholeNumber(ROUNDS_MAX).nullable(),
  durationSeconds: wholeNumber(DURATION_SECONDS_MAX).nullable(),
};

const itemSchema = <T extends z.ZodType>(set: T) =>
  z.discriminatedUnion('type', [
    z.object({ type: z.literal('set'), set }),
    z.object({
      type: z.literal('superset'),
      ...supersetShape,
      sets: z.array(set).max(SUPERSET_SETS_MAX),
    }),
  ]);

export const workoutItemSchema = itemSchema(workoutSetSchema);
export const workoutItemBodySchema = itemSchema(workoutSetBodySchema);

export type WorkoutItem = z.infer<typeof workoutItemSchema>;
export type WorkoutItemBody = z.infer<typeof workoutItemBodySchema>;
export type SupersetItem = Extract<WorkoutItem, { type: 'superset' }>;

export const workoutSchema = z.object({
  activityId: z.uuid(),
  items: z.array(workoutItemSchema),
});

export type Workout = z.infer<typeof workoutSchema>;

// Body of PUT /api/activities/:id/workout. The activity is in the path.
export const workoutBodySchema = z.object({
  items: z.array(workoutItemBodySchema).max(WORKOUT_ITEMS_MAX),
});

export type WorkoutBody = z.infer<typeof workoutBodySchema>;

type ValidatableSet = SetValues & { id: string };

type ValidatableItem =
  | { type: 'set'; set: ValidatableSet }
  | {
      type: 'superset';
      id: string;
      rounds: number | null;
      durationSeconds: number | null;
      sets: ValidatableSet[];
    };

export type WorkoutIssueCode =
  | 'superset_too_small'
  | 'superset_value_on_set'
  | 'duplicate_id'
  | 'invalid_set_values';

export interface WorkoutIssue {
  code: WorkoutIssueCode;
  message: string;
}

const issue = (code: WorkoutIssueCode, message: string): WorkoutIssue => ({ code, message });

const DUPLICATE_ID = issue('duplicate_id', 'An id is used twice');

// The first broken rule of a workout, or null when it is valid. The range of each value is the job of
// the Zod schema, so this checks what the shape cannot say.
export function validateWorkout(items: readonly ValidatableItem[]): WorkoutIssue | null {
  const seen = new Set<string>();
  const isRepeat = (id: string) => {
    const repeated = seen.has(id);
    seen.add(id);
    return repeated;
  };
  const badValues = issue('invalid_set_values', VALUE_RULES_MESSAGE);
  for (const item of items) {
    if (item.type === 'set') {
      if (isRepeat(item.set.id)) {
        return DUPLICATE_ID;
      }
      if (!hasValidValues(item.set)) {
        return badValues;
      }
      continue;
    }
    if (isRepeat(item.id)) {
      return DUPLICATE_ID;
    }
    if (item.sets.length < 2) {
      return issue('superset_too_small', 'A superset needs two or more sets');
    }
    for (const set of item.sets) {
      if (isRepeat(set.id)) {
        return DUPLICATE_ID;
      }
      if (!hasValidValues(set)) {
        return badValues;
      }
      if (
        (item.rounds !== null && set.rounds !== null) ||
        (item.durationSeconds !== null && set.durationSeconds !== null)
      ) {
        return issue('superset_value_on_set', 'A set holds a value that its superset holds');
      }
    }
  }
  return null;
}

// The change functions below return the next list of items and never change their input.
// A change that does not apply, such as an unknown id, returns the items as they were.

export function addSet(items: readonly WorkoutItem[], set: WorkoutSet): WorkoutItem[] {
  return [...items, { type: 'set', set }];
}

export type SetChange = Partial<Omit<WorkoutSet, 'id'>>;

export function updateSet(
  items: readonly WorkoutItem[],
  setId: string,
  change: SetChange,
): WorkoutItem[] {
  return items.map((item) => {
    if (item.type === 'set') {
      return item.set.id === setId ? { type: 'set', set: { ...item.set, ...change } } : item;
    }
    return {
      ...item,
      sets: item.sets.map((set) => (set.id === setId ? { ...set, ...change } : set)),
    };
  });
}

// A superset left with one set is dissolved, so that set becomes a plain set at the same place.
export function removeSet(items: readonly WorkoutItem[], setId: string): WorkoutItem[] {
  return items.flatMap((item): WorkoutItem[] => {
    if (item.type === 'set') {
      return item.set.id === setId ? [] : [item];
    }
    const sets = item.sets.filter((set) => set.id !== setId);
    if (sets.length === item.sets.length) {
      return [item];
    }
    return sets.length < 2 ? sets.map((set) => ({ type: 'set', set })) : [{ ...item, sets }];
  });
}

// The sets that may be chosen, in order: plain sets, and the sets of the superset being edited.
// Choosing them must form one unbroken run, or nothing changes.
function regroup(
  items: readonly WorkoutItem[],
  chosenIds: readonly string[],
  block: SupersetItem,
  editingId: string | null,
): WorkoutItem[] {
  const chosen = new Set(chosenIds);
  const flat = items.flatMap((item) => {
    if (item.type === 'set') {
      return [{ id: item.set.id, isFree: true }];
    }
    return item.sets.map((set) => ({ id: set.id, isFree: item.id === editingId }));
  });
  const positions = flat.flatMap((entry, index) => (chosen.has(entry.id) ? [index] : []));
  const [first] = positions;
  const isRun =
    chosen.size >= 2 &&
    chosen.size === chosenIds.length &&
    first !== undefined &&
    positions.length === chosen.size &&
    positions.at(-1) === first + chosen.size - 1 &&
    positions.every((position) => flat[position]?.isFree);
  if (!isRun) {
    return [...items];
  }

  const joined: SupersetItem = { ...block, sets: [] };
  const join = (set: WorkoutSet): WorkoutItem[] => {
    // A joining set gives up the values that the superset holds.
    joined.sets.push({
      ...set,
      rounds: block.rounds === null ? set.rounds : null,
      durationSeconds: block.durationSeconds === null ? set.durationSeconds : null,
    });
    return joined.sets.length === 1 ? [joined] : [];
  };
  return items.flatMap((item): WorkoutItem[] => {
    if (item.type === 'set') {
      return chosen.has(item.set.id) ? join(item.set) : [item];
    }
    if (item.id !== editingId) {
      return [item];
    }
    // Members that are not chosen any more become plain sets.
    return item.sets.flatMap((set) =>
      chosen.has(set.id) ? join(set) : [{ type: 'set' as const, set }],
    );
  });
}

// Groups plain sets that sit next to each other into a new superset at the place of the first.
export function group(
  items: readonly WorkoutItem[],
  setIds: readonly string[],
  supersetId: string,
): WorkoutItem[] {
  const block: SupersetItem = {
    type: 'superset',
    id: supersetId,
    rounds: null,
    durationSeconds: null,
    sets: [],
  };
  return regroup(items, setIds, block, null);
}

// Makes exactly these sets the members of the superset. The others go back to being plain sets.
export function editSuperset(
  items: readonly WorkoutItem[],
  supersetId: string,
  setIds: readonly string[],
): WorkoutItem[] {
  const existing = items.find(
    (item): item is SupersetItem => item.type === 'superset' && item.id === supersetId,
  );
  return existing ? regroup(items, setIds, existing, supersetId) : [...items];
}

// The sets of the superset go back to being plain sets, each keeping its own values.
export function ungroup(items: readonly WorkoutItem[], supersetId: string): WorkoutItem[] {
  return items.flatMap((item): WorkoutItem[] =>
    item.type === 'superset' && item.id === supersetId
      ? item.sets.map((set) => ({ type: 'set', set }))
      : [item],
  );
}

export interface SupersetValuesChange {
  rounds?: number | null;
  durationSeconds?: number | null;
}

// A missing key is kept and null clears it. Entering a value clears it on the sets inside, and
// clearing the superset value brings nothing back.
export function setSupersetValues(
  items: readonly WorkoutItem[],
  supersetId: string,
  change: SupersetValuesChange,
): WorkoutItem[] {
  return items.map((item) => {
    if (item.type !== 'superset' || item.id !== supersetId) {
      return item;
    }
    const rounds = change.rounds === undefined ? item.rounds : change.rounds;
    const durationSeconds =
      change.durationSeconds === undefined ? item.durationSeconds : change.durationSeconds;
    return {
      ...item,
      rounds,
      durationSeconds,
      sets: item.sets.map((set) => ({
        ...set,
        rounds: change.rounds == null ? set.rounds : null,
        durationSeconds: change.durationSeconds == null ? set.durationSeconds : null,
      })),
    };
  });
}

export type MoveDirection = 'up' | 'down';

// Swaps a plain set or a whole superset with the neighbouring item. A plain set that meets a
// superset joins it, as its first set going down and as its last going up, and gives up the values
// the superset holds. A set inside a superset is moved with moveSet, so its id does nothing here.
export function moveItem(
  items: readonly WorkoutItem[],
  itemId: string,
  direction: MoveDirection,
): WorkoutItem[] {
  const index = items.findIndex((item) =>
    item.type === 'set' ? item.set.id === itemId : item.id === itemId,
  );
  const target = direction === 'up' ? index - 1 : index + 1;
  const next = [...items];
  const moved = next[index];
  const neighbour = next[target];
  if (!moved || !neighbour) {
    return next;
  }
  if (moved.type === 'set' && neighbour.type === 'superset') {
    const set: WorkoutSet = {
      ...moved.set,
      rounds: neighbour.rounds === null ? moved.set.rounds : null,
      durationSeconds: neighbour.durationSeconds === null ? moved.set.durationSeconds : null,
    };
    const sets = direction === 'down' ? [set, ...neighbour.sets] : [...neighbour.sets, set];
    next.splice(Math.min(index, target), 2, { ...neighbour, sets });
    return next;
  }
  next[index] = neighbour;
  next[target] = moved;
  return next;
}

// Swaps a set of a superset with its neighbour in the superset. The first set moving up and the
// last moving down leave the superset and land right above or below it. A superset left with one
// set is dissolved, as in removeSet. A set that leaves next to another superset joins that one.
export function moveSet(
  items: readonly WorkoutItem[],
  setId: string,
  direction: MoveDirection,
): WorkoutItem[] {
  const left = items.flatMap((item): WorkoutItem[] => {
    if (item.type === 'set') {
      return [item];
    }
    const index = item.sets.findIndex((set) => set.id === setId);
    const moved = item.sets[index];
    if (!moved) {
      return [item];
    }
    const target = direction === 'up' ? index - 1 : index + 1;
    if (item.sets[target]) {
      const sets = [...item.sets];
      sets[index] = item.sets[target];
      sets[target] = moved;
      return [{ ...item, sets }];
    }
    const out: WorkoutItem = { type: 'set', set: moved };
    const rest = item.sets.filter((set) => set.id !== setId);
    const block: WorkoutItem[] =
      rest.length < 2 ? rest.map((set) => ({ type: 'set', set })) : [{ ...item, sets: rest }];
    return direction === 'up' ? [out, ...block] : [...block, out];
  });
  const wasPlain = items.some((item) => item.type === 'set' && item.set.id === setId);
  const index = left.findIndex((item) => item.type === 'set' && item.set.id === setId);
  if (wasPlain || index < 0) {
    return left;
  }
  // The set has just left. Only a superset next to it takes it in, a plain set does not swap.
  return left[direction === 'up' ? index - 1 : index + 1]?.type === 'superset'
    ? moveItem(left, setId, direction)
    : left;
}
