import { describe, expect, it } from 'vitest';
import type { WorkoutItem } from '@gym-hero/shared';
import {
  NO_SELECTION,
  buildRows,
  canToggle,
  flatSets,
  type SetView,
  type Selection,
} from './superset-selection.ts';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SS_A = uuid(901);
const SS_B = uuid(902);

function set(n: number, supersetId: string | null = null): SetView {
  return {
    id: uuid(n),
    exerciseId: uuid(100),
    exerciseName: 'Squat',
    supersetId,
    repetitions: null,
    durationSeconds: null,
    rounds: null,
    weightKg: null,
    weightCount: null,
  };
}

const pick = (editing: string | null, ...numbers: number[]): Selection => ({
  selected: new Set(numbers.map(uuid)),
  editing,
});

const plain = [set(1), set(2), set(3), set(4), set(5)];
const enabled = (items: SetView[], selection: Selection) =>
  items.map((item) => canToggle(items, selection, item.id));

describe('canToggle', () => {
  it('enables every plain set when nothing is ticked', () => {
    expect(enabled(plain, NO_SELECTION)).toEqual([true, true, true, true, true]);
  });

  it('enables only the sets next to a single ticked set, and that set', () => {
    expect(enabled(plain, pick(null, 3))).toEqual([false, true, true, true, false]);
  });

  it('enables the end sets of a run and the sets just outside it', () => {
    expect(enabled(plain, pick(null, 2, 3, 4))).toEqual([true, true, false, true, true]);
  });

  it('disables a set of a superset', () => {
    const items = [set(1), set(2, SS_A), set(3, SS_A), set(4)];
    expect(enabled(items, NO_SELECTION)).toEqual([true, false, false, true]);
  });

  it('stops the run at a superset next to it', () => {
    const items = [set(1), set(2), set(3, SS_A), set(4, SS_A)];
    expect(enabled(items, pick(null, 1, 2))).toEqual([true, true, false, false]);
  });

  it('treats the sets of the superset being edited as plain', () => {
    const items = [set(1), set(2, SS_A), set(3, SS_A), set(4, SS_B), set(5, SS_B)];
    expect(enabled(items, pick(SS_A, 2, 3))).toEqual([true, true, true, false, false]);
  });

  it('answers false for an unknown id', () => {
    expect(canToggle(plain, NO_SELECTION, uuid(99))).toBe(false);
  });
});

describe('buildRows', () => {
  it('shows plain sets with their numbers', () => {
    const rows = buildRows([set(1), set(2)], NO_SELECTION);
    expect(rows).toEqual([
      { kind: 'set', set: set(1), number: 1 },
      { kind: 'set', set: set(2), number: 2 },
    ]);
  });

  it('wraps a finished superset and keeps the numbers running', () => {
    const rows = buildRows([set(1), set(2, SS_A), set(3, SS_A), set(4)], NO_SELECTION);
    expect(rows.map((row) => row.kind)).toEqual(['set', 'superset', 'set']);
    expect(rows[1]).toMatchObject({ supersetId: SS_A, isDraft: false });
    expect(rows[1]?.kind === 'superset' && rows[1].sets.map((s) => s.number)).toEqual([2, 3]);
    expect(rows[2]).toMatchObject({ kind: 'set', number: 4 });
  });

  it('keeps two neighbouring supersets apart', () => {
    const rows = buildRows([set(1, SS_A), set(2, SS_A), set(3, SS_B), set(4, SS_B)], NO_SELECTION);
    expect(rows.map((row) => row.kind === 'superset' && row.supersetId)).toEqual([SS_A, SS_B]);
  });

  it('opens a draft at the first ticked set', () => {
    const rows = buildRows(plain, pick(null, 2, 3));
    expect(rows.map((row) => row.kind)).toEqual(['set', 'superset', 'set', 'set']);
    expect(rows[1]).toMatchObject({ supersetId: null, isDraft: true });
  });

  it('shows the superset being edited as a draft and its unticked sets as plain', () => {
    const items = [set(1), set(2, SS_A), set(3, SS_A), set(4, SS_A)];
    const rows = buildRows(items, pick(SS_A, 2, 3));
    expect(rows.map((row) => row.kind)).toEqual(['set', 'superset', 'set']);
    expect(rows[1]).toMatchObject({ supersetId: SS_A, isDraft: true });
  });

  it('shows an edited superset with nothing ticked as plain sets', () => {
    const items = [set(1, SS_A), set(2, SS_A)];
    expect(buildRows(items, { selected: new Set(), editing: SS_A }).map((r) => r.kind)).toEqual([
      'set',
      'set',
    ]);
  });
});

describe('flatSets', () => {
  it('opens supersets up and marks each set with its superset', () => {
    const { supersetId: _a, ...first } = set(1);
    const { supersetId: _b, ...second } = set(2);
    const { supersetId: _c, ...third } = set(3);
    const items: WorkoutItem[] = [
      { type: 'set', set: first },
      { type: 'superset', id: SS_A, rounds: 3, durationSeconds: null, sets: [second, third] },
    ];
    expect(flatSets(items).map((view) => [view.id, view.supersetId])).toEqual([
      [uuid(1), null],
      [uuid(2), SS_A],
      [uuid(3), SS_A],
    ]);
  });
});
