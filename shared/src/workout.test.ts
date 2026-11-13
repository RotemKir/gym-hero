import { describe, expect, it } from 'vitest';
import {
  addSet,
  editSuperset,
  group,
  moveItem,
  moveSet,
  removeSet,
  setSupersetValues,
  ungroup,
  updateSet,
  validateWorkout,
  workoutBodySchema,
  workoutSchema,
  type WorkoutItem,
  type WorkoutSet,
} from './workout.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const EXERCISE = id(900);

function makeSet(n: number, extra: Partial<WorkoutSet> = {}): WorkoutSet {
  return {
    id: id(n),
    exerciseId: EXERCISE,
    exerciseName: 'Squat',
    repetitions: null,
    durationSeconds: null,
    rounds: null,
    weightKg: null,
    weightCount: null,
    ...extra,
  };
}

const plain = (n: number, extra: Partial<WorkoutSet> = {}): WorkoutItem => ({
  type: 'set',
  set: makeSet(n, extra),
});

function superset(
  n: number,
  setNumbers: number[],
  values: { rounds?: number | null; durationSeconds?: number | null } = {},
  setExtra: Partial<WorkoutSet> = {},
): WorkoutItem {
  return {
    type: 'superset',
    id: id(n),
    rounds: values.rounds ?? null,
    durationSeconds: values.durationSeconds ?? null,
    sets: setNumbers.map((number) => makeSet(number, setExtra)),
  };
}

// A short picture of the items: plain set ids as numbers and supersets as arrays.
function shape(items: readonly WorkoutItem[]): (number | number[])[] {
  const number = (setId: string) => Number(setId.slice(-12));
  return items.map((item) =>
    item.type === 'set' ? number(item.set.id) : item.sets.map((set) => number(set.id)),
  );
}

const ids = (...numbers: number[]) => numbers.map(id);

describe('workout schemas', () => {
  it('accepts a reply with plain sets and a superset', () => {
    const items = [plain(1), superset(10, [2, 3], { rounds: 3 })];
    expect(workoutSchema.safeParse({ activityId: id(500), items }).success).toBe(true);
  });

  it('rejects a set with repetitions and time', () => {
    const items = [plain(1, { repetitions: 5, durationSeconds: 30 })];
    expect(workoutSchema.safeParse({ activityId: id(500), items }).success).toBe(false);
  });

  it.each([
    ['a weight without a count', { weightKg: 10 }],
    ['a count without a weight', { weightCount: 2 as const }],
    ['a weight out of the step', { weightKg: 10.3, weightCount: 1 as const }],
    ['rounds out of range', { rounds: 21 }],
  ])('rejects %s', (_name, extra) => {
    const items = [plain(1, extra)];
    expect(workoutSchema.safeParse({ activityId: id(500), items }).success).toBe(false);
  });

  it('accepts a body without the exercise name and rejects an unknown item type', () => {
    const set = { ...makeSet(1) } as Record<string, unknown>;
    delete set.exerciseName;
    expect(workoutBodySchema.safeParse({ items: [{ type: 'set', set }] }).success).toBe(true);
    expect(workoutBodySchema.safeParse({ items: [{ type: 'other', set }] }).success).toBe(false);
  });

  it('rejects a body that is not a list of items', () => {
    expect(workoutBodySchema.safeParse({}).success).toBe(false);
  });
});

describe('validateWorkout', () => {
  it('accepts an empty workout and a valid one', () => {
    expect(validateWorkout([])).toBeNull();
    const items = [plain(1), superset(10, [2, 3], { rounds: 3 }, { durationSeconds: 40 })];
    expect(validateWorkout(items)).toBeNull();
  });

  it('rejects a superset with fewer than two sets', () => {
    expect(validateWorkout([superset(10, [2])])?.code).toBe('superset_too_small');
    expect(validateWorkout([superset(10, [])])?.code).toBe('superset_too_small');
  });

  it.each([
    ['rounds', { rounds: 3 }, { rounds: 2 }],
    ['time', { durationSeconds: 60 }, { durationSeconds: 30 }],
  ])('rejects a set that holds the %s of its superset', (_name, held, setValues) => {
    expect(validateWorkout([superset(10, [2, 3], held, setValues)])?.code).toBe(
      'superset_value_on_set',
    );
  });

  it('allows a set to hold the value that its superset does not', () => {
    expect(
      validateWorkout([superset(10, [2, 3], { rounds: 3 }, { durationSeconds: 30 })]),
    ).toBeNull();
  });

  it.each([
    ['two plain sets', [plain(1), plain(1)]],
    ['a set and a superset', [plain(1), superset(1, [2, 3])]],
    ['two supersets', [superset(10, [1, 2]), superset(10, [3, 4])]],
    ['a set in a superset and a plain set', [plain(2), superset(10, [1, 2])]],
    ['two sets of one superset', [superset(10, [1, 1])]],
  ])('rejects a repeated id: %s', (_name, items) => {
    expect(validateWorkout(items)?.code).toBe('duplicate_id');
  });

  it('rejects broken set values on a plain set and inside a superset', () => {
    const both = { repetitions: 5, durationSeconds: 30 };
    expect(validateWorkout([plain(1, both)])?.code).toBe('invalid_set_values');
    expect(validateWorkout([superset(10, [1, 2], {}, both)])?.code).toBe('invalid_set_values');
    expect(validateWorkout([plain(1, { weightKg: 10 })])?.code).toBe('invalid_set_values');
    expect(validateWorkout([plain(1, { weightCount: 1 })])?.code).toBe('invalid_set_values');
  });
});

describe('addSet', () => {
  it('appends a plain set and keeps the input', () => {
    const items = [plain(1)];
    const next = addSet(items, makeSet(2));
    expect(shape(next)).toEqual([1, 2]);
    expect(items).toHaveLength(1);
  });
});

describe('updateSet', () => {
  it('changes a plain set', () => {
    const next = updateSet([plain(1), plain(2)], id(2), {
      repetitions: 8,
      weightKg: 12,
      weightCount: 2,
    });
    expect(next[1]).toEqual(plain(2, { repetitions: 8, weightKg: 12, weightCount: 2 }));
    expect(next[0]).toEqual(plain(1));
  });

  it('changes a set inside a superset and leaves the others', () => {
    const next = updateSet([superset(10, [1, 2])], id(2), { rounds: 4 });
    const [item] = next;
    expect(item?.type === 'superset' && item.sets.map((set) => set.rounds)).toEqual([null, 4]);
  });

  it('changes nothing for an unknown id', () => {
    const items = [plain(1), superset(10, [2, 3])];
    expect(updateSet(items, id(99), { rounds: 4 })).toEqual(items);
  });
});

describe('removeSet', () => {
  it('removes a plain set', () => {
    expect(shape(removeSet([plain(1), plain(2)], id(1)))).toEqual([2]);
  });

  it('removes a set from a superset of three and keeps the superset', () => {
    const next = removeSet([superset(10, [1, 2, 3])], id(2));
    expect(shape(next)).toEqual([[1, 3]]);
  });

  it('dissolves a superset left with one set at the same place', () => {
    const next = removeSet([plain(1), superset(10, [2, 3]), plain(4)], id(2));
    expect(shape(next)).toEqual([1, 3, 4]);
  });

  it('keeps the values of the set that remains plain', () => {
    const next = removeSet([superset(10, [2, 3], { rounds: 3 }, { durationSeconds: 30 })], id(2));
    expect(next).toEqual([plain(3, { durationSeconds: 30 })]);
  });

  it('changes nothing for an unknown id', () => {
    const items = [plain(1), superset(10, [2, 3])];
    expect(removeSet(items, id(99))).toEqual(items);
  });
});

describe('group', () => {
  it('groups adjacent plain sets at the place of the first', () => {
    const next = group([plain(1), plain(2), plain(3), plain(4)], ids(3, 2), id(10));
    expect(shape(next)).toEqual([1, [2, 3], 4]);
    expect(next[1]).toMatchObject({
      type: 'superset',
      id: id(10),
      rounds: null,
      durationSeconds: null,
    });
  });

  it('keeps the values of the sets in a new superset', () => {
    const next = group([plain(1, { rounds: 3 }), plain(2, { rounds: 4 })], ids(1, 2), id(10));
    const [item] = next;
    expect(item?.type === 'superset' && item.sets.map((set) => set.rounds)).toEqual([3, 4]);
  });

  it('groups sets that lie next to a superset without touching it', () => {
    const items = [superset(10, [1, 2]), plain(3), plain(4)];
    expect(shape(group(items, ids(3, 4), id(11)))).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it.each([
    ['a gap', ids(1, 3)],
    ['one set', ids(1)],
    ['none', []],
    ['a repeated id', ids(1, 1)],
    ['an unknown id', ids(1, 99)],
    ['a set of a superset', ids(3, 4)],
  ])('changes nothing for %s', (_name, setIds) => {
    const items = [plain(1), plain(2), plain(3), superset(10, [4, 5])];
    expect(group(items, setIds, id(11))).toEqual(items);
  });
});

describe('editSuperset', () => {
  const items = [plain(1), superset(10, [2, 3], { rounds: 3 }), plain(4), plain(5)];

  it('adds a set below the superset', () => {
    expect(shape(editSuperset(items, id(10), ids(2, 3, 4)))).toEqual([1, [2, 3, 4], 5]);
  });

  it('adds a set above the superset', () => {
    expect(shape(editSuperset(items, id(10), ids(1, 2, 3)))).toEqual([[1, 2, 3], 4, 5]);
  });

  it('removes the last set from the superset and keeps the order', () => {
    const three = [superset(10, [1, 2, 3]), plain(4)];
    expect(shape(editSuperset(three, id(10), ids(1, 2)))).toEqual([[1, 2], 3, 4]);
  });

  it('removes the first set from the superset', () => {
    const three = [superset(10, [1, 2, 3])];
    expect(shape(editSuperset(three, id(10), ids(2, 3)))).toEqual([1, [2, 3]]);
  });

  it('keeps the id and values of the superset', () => {
    const [, block] = editSuperset(items, id(10), ids(2, 3, 4));
    expect(block).toMatchObject({ id: id(10), rounds: 3 });
  });

  it('makes a joining set give up the values the superset holds', () => {
    const joining = [
      plain(1, { rounds: 5, durationSeconds: 20 }),
      superset(10, [2, 3], { rounds: 3 }),
    ];
    const [block] = editSuperset(joining, id(10), ids(1, 2, 3));
    expect(
      block?.type === 'superset' && block.sets.map((set) => [set.rounds, set.durationSeconds]),
    ).toEqual([
      [null, 20],
      [null, null],
      [null, null],
    ]);
  });

  it.each([
    ['a set of another superset', ids(3, 4, 5, 6)],
    ['a gap', ids(2, 3, 5)],
    ['fewer than two sets', ids(2)],
  ])('changes nothing for %s', (_name, setIds) => {
    const other = [plain(1), superset(10, [2, 3]), plain(4), plain(5), superset(11, [6, 7])];
    expect(editSuperset(other, id(10), setIds)).toEqual(other);
  });

  it('changes nothing for an unknown superset', () => {
    expect(editSuperset(items, id(99), ids(1, 4))).toEqual(items);
  });
});

describe('ungroup', () => {
  it('turns the sets of a superset into plain sets at its place', () => {
    const items = [plain(1), superset(10, [2, 3], { rounds: 3 }), plain(4)];
    expect(shape(ungroup(items, id(10)))).toEqual([1, 2, 3, 4]);
  });

  it('keeps the other supersets', () => {
    const items = [superset(10, [1, 2]), superset(11, [3, 4])];
    expect(shape(ungroup(items, id(10)))).toEqual([1, 2, [3, 4]]);
  });
});

describe('setSupersetValues', () => {
  const items = [
    superset(10, [1, 2], {}, { rounds: 5, durationSeconds: 20 }),
    superset(11, [3, 4], {}, { rounds: 6 }),
  ];

  it('clears the same value on the sets when a value is entered', () => {
    const [block] = setSupersetValues(items, id(10), { rounds: 3 });
    expect(block).toMatchObject({ rounds: 3, durationSeconds: null });
    expect(
      block?.type === 'superset' && block.sets.map((set) => [set.rounds, set.durationSeconds]),
    ).toEqual([
      [null, 20],
      [null, 20],
    ]);
  });

  it('clears the time and keeps the rounds of the sets when only time is entered', () => {
    const [block] = setSupersetValues(items, id(10), { durationSeconds: 90 });
    expect(
      block?.type === 'superset' && block.sets.map((set) => [set.rounds, set.durationSeconds]),
    ).toEqual([
      [5, null],
      [5, null],
    ]);
  });

  it('brings nothing back when a superset value is cleared', () => {
    const held = [superset(10, [1, 2], { rounds: 3 })];
    const [block] = setSupersetValues(held, id(10), { rounds: null });
    expect(block).toMatchObject({ rounds: null });
    expect(block?.type === 'superset' && block.sets.map((set) => set.rounds)).toEqual([null, null]);
  });

  it('keeps a value that is not in the change', () => {
    const held = [superset(10, [1, 2], { rounds: 3, durationSeconds: 60 })];
    const [block] = setSupersetValues(held, id(10), { rounds: 4 });
    expect(block).toMatchObject({ rounds: 4, durationSeconds: 60 });
  });

  it('leaves the other supersets alone', () => {
    const next = setSupersetValues(items, id(10), { rounds: 3 });
    expect(next[1]).toEqual(items[1]);
  });

  it('gives a workout that passes validateWorkout', () => {
    expect(
      validateWorkout(setSupersetValues(items, id(10), { rounds: 3, durationSeconds: 90 })),
    ).toBeNull();
  });
});

describe('moveItem', () => {
  const items = [plain(1), superset(10, [2, 3]), plain(4)];

  it('swaps a plain set with the neighbouring plain set', () => {
    expect(shape(moveItem([plain(1), plain(2)], id(1), 'down'))).toEqual([2, 1]);
    expect(shape(moveItem([plain(1), plain(2)], id(2), 'up'))).toEqual([2, 1]);
  });

  it('joins a plain set to the superset it meets, at the near end', () => {
    expect(shape(moveItem(items, id(1), 'down'))).toEqual([[1, 2, 3], 4]);
    expect(shape(moveItem(items, id(4), 'up'))).toEqual([1, [2, 3, 4]]);
  });

  it('clears the values the superset holds on the joining set and keeps the others', () => {
    const held = [
      plain(1, { rounds: 5, durationSeconds: 30 }),
      superset(10, [2, 3], { rounds: 3 }),
    ];
    const [block] = moveItem(held, id(1), 'down');
    expect(block?.type === 'superset' && block.sets[0]).toMatchObject({
      id: id(1),
      rounds: null,
      durationSeconds: 30,
    });
    expect(validateWorkout(moveItem(held, id(1), 'down'))).toBeNull();
  });

  it('lets a set leave a superset and join the next one in one move', () => {
    const two = [superset(10, [1, 2, 3]), superset(11, [4, 5])];
    expect(shape(moveSet(two, id(3), 'down'))).toEqual([
      [1, 2],
      [3, 4, 5],
    ]);
    expect(shape(moveSet(two, id(4), 'up'))).toEqual([[1, 2, 3, 4], 5]);
  });

  it('moves a set between two supersets of two sets', () => {
    const two = [superset(10, [1, 2]), superset(11, [3, 4])];
    expect(shape(moveSet(two, id(2), 'down'))).toEqual([1, [2, 3, 4]]);
    expect(shape(moveSet(two, id(3), 'up'))).toEqual([[1, 2, 3], 4]);
  });

  it('moves a superset as a block and keeps the order of its sets', () => {
    expect(shape(moveItem(items, id(10), 'down'))).toEqual([1, 4, [2, 3]]);
    expect(shape(moveItem(items, id(10), 'up'))).toEqual([[2, 3], 1, 4]);
  });

  it('moves a superset past another superset', () => {
    const two = [superset(10, [1, 2]), superset(11, [3, 4])];
    expect(shape(moveItem(two, id(10), 'down'))).toEqual([
      [3, 4],
      [1, 2],
    ]);
  });

  it('does nothing at the ends of the list', () => {
    expect(moveItem(items, id(1), 'up')).toEqual(items);
    expect(moveItem(items, id(4), 'down')).toEqual(items);
  });

  it('does nothing for an unknown id or for a set inside a superset', () => {
    expect(moveItem(items, id(999), 'up')).toEqual(items);
    expect(moveItem(items, id(2), 'down')).toEqual(items);
  });

  it('does not change its input', () => {
    const copy = structuredClone(items);
    moveItem(items, id(1), 'down');
    expect(items).toEqual(copy);
  });
});

describe('moveSet', () => {
  it('swaps a set with the neighbouring set of its superset', () => {
    const items = [superset(10, [1, 2, 3])];
    expect(shape(moveSet(items, id(2), 'up'))).toEqual([[2, 1, 3]]);
    expect(shape(moveSet(items, id(2), 'down'))).toEqual([[1, 3, 2]]);
  });

  it('takes the first set out above the superset', () => {
    expect(shape(moveSet([plain(9), superset(10, [1, 2, 3])], id(1), 'up'))).toEqual([
      9,
      1,
      [2, 3],
    ]);
  });

  it('takes the last set out below the superset', () => {
    expect(shape(moveSet([superset(10, [1, 2, 3]), plain(9)], id(3), 'down'))).toEqual([
      [1, 2],
      3,
      9,
    ]);
  });

  it('dissolves a superset that would keep one set', () => {
    expect(shape(moveSet([superset(10, [1, 2])], id(1), 'up'))).toEqual([1, 2]);
    expect(shape(moveSet([superset(10, [1, 2])], id(2), 'down'))).toEqual([1, 2]);
  });

  it('keeps the values of a set that leaves, and cleared values stay empty', () => {
    const items = [superset(10, [1, 2, 3], { rounds: 3 }, { repetitions: 8 })];
    const [first] = moveSet(items, id(1), 'up');
    expect(first).toEqual({ type: 'set', set: makeSet(1, { repetitions: 8 }) });
  });

  it('keeps the id and the values of the superset', () => {
    const items = [superset(10, [1, 2, 3], { rounds: 3, durationSeconds: 60 })];
    expect(moveSet(items, id(1), 'up')[1]).toMatchObject({ id: id(10), rounds: 3 });
  });

  it('does nothing for a plain set or an unknown id', () => {
    const items = [plain(1), superset(10, [2, 3])];
    expect(moveSet(items, id(1), 'down')).toEqual(items);
    expect(moveSet(items, id(999), 'up')).toEqual(items);
  });

  it('gives a workout that passes validateWorkout', () => {
    const items = [superset(10, [1, 2], { rounds: 3 }), plain(4)];
    for (const [setId, direction] of [
      [id(1), 'up'],
      [id(2), 'down'],
      [id(1), 'down'],
    ] as const) {
      expect(validateWorkout(moveSet(items, setId, direction))).toBeNull();
    }
  });
});
