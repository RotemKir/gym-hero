import type { WorkoutItem, WorkoutSet } from '@gym-hero/shared';

// A set with the superset that holds it, or null for a plain set. The list is drawn from these.
export type SetView = WorkoutSet & { supersetId: string | null };

// The sets of the workout in their order, supersets opened up.
export function flatSets(items: readonly WorkoutItem[]): SetView[] {
  return items.flatMap((item): SetView[] =>
    item.type === 'set'
      ? [{ ...item.set, supersetId: null }]
      : item.sets.map((set) => ({ ...set, supersetId: item.id })),
  );
}

// The selection lives only on the page. `editing` is the superset being reopened, whose own sets
// count as plain while it is open, so they can be ticked and unticked.
export interface Selection {
  selected: ReadonlySet<string>;
  editing: string | null;
}

export const NO_SELECTION: Selection = { selected: new Set(), editing: null };

export type Row =
  | { kind: 'set'; set: SetView; number: number }
  // `supersetId` is null for a draft that holds the ticked sets of a new superset.
  | {
      kind: 'superset';
      supersetId: string | null;
      isDraft: boolean;
      sets: { set: SetView; number: number }[];
    };

const isPlain = (set: SetView, editing: string | null) =>
  set.supersetId === null || set.supersetId === editing;

function selectedRange(items: readonly SetView[], selected: ReadonlySet<string>) {
  const positions = items.flatMap((set, index) => (selected.has(set.id) ? [index] : []));
  const first = positions[0];
  const last = positions.at(-1);
  return first === undefined || last === undefined ? null : { first, last };
}

// A checkbox is on when ticking or unticking it keeps the selection one unbroken run of plain sets.
// That means the end sets of the run can be unticked and the sets just above and below it ticked.
export function canToggle(
  items: readonly SetView[],
  { selected, editing }: Selection,
  setId: string,
): boolean {
  const index = items.findIndex((set) => set.id === setId);
  const set = items[index];
  if (!set || !isPlain(set, editing)) {
    return false;
  }
  const range = selectedRange(items, selected);
  if (!range) {
    return true;
  }
  return selected.has(setId)
    ? index === range.first || index === range.last
    : index === range.first - 1 || index === range.last + 1;
}

// The list as it is drawn: plain sets, finished supersets and the edit mode panel around the ticked sets.
export function buildRows(items: readonly SetView[], selection: Selection): Row[] {
  const { selected, editing } = selection;
  const range = selectedRange(items, selected);
  const rows: Row[] = [];
  let index = 0;
  while (index < items.length) {
    const set = items[index];
    if (!set) {
      break;
    }
    let end = index + 1;
    if (range && index === range.first) {
      end = range.last + 1;
    } else if (!isPlain(set, editing)) {
      while (items[end]?.supersetId === set.supersetId) {
        end += 1;
      }
    }
    const sets = items.slice(index, end).map((member, offset) => ({
      set: member,
      number: index + offset + 1,
    }));
    const isDraft = range !== null && index === range.first;
    if (isDraft || !isPlain(set, editing)) {
      rows.push({
        kind: 'superset',
        supersetId: isDraft ? editing : set.supersetId,
        isDraft,
        sets,
      });
    } else {
      rows.push({ kind: 'set', set, number: index + 1 });
    }
    index = end;
  }
  return rows;
}
