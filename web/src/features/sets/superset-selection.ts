import type { ActivitySet } from '@gym-hero/shared';

// The selection lives only on the page. `editing` is the superset being reopened, whose own sets
// count as plain while it is open, so they can be ticked and unticked.
export interface Selection {
  selected: ReadonlySet<string>;
  editing: string | null;
}

export const NO_SELECTION: Selection = { selected: new Set(), editing: null };

export type Row =
  | { kind: 'set'; set: ActivitySet; number: number }
  // `supersetId` is null for a draft that holds the ticked sets of a new superset.
  | {
      kind: 'superset';
      supersetId: string | null;
      isDraft: boolean;
      sets: { set: ActivitySet; number: number }[];
    };

const isPlain = (set: ActivitySet, editing: string | null) =>
  set.supersetId === null || set.supersetId === editing;

function selectedRange(items: readonly ActivitySet[], selected: ReadonlySet<string>) {
  const positions = items.flatMap((set, index) => (selected.has(set.id) ? [index] : []));
  const first = positions[0];
  const last = positions.at(-1);
  return first === undefined || last === undefined ? null : { first, last };
}

// A checkbox is on when ticking or unticking it keeps the selection one unbroken run of plain sets.
// That means the end sets of the run can be unticked and the sets just above and below it ticked.
export function canToggle(
  items: readonly ActivitySet[],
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
export function buildRows(items: readonly ActivitySet[], selection: Selection): Row[] {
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

// The sets that stay in a superset after one is removed, which is the case of the status message.
export function dissolvesOnRemove(items: readonly ActivitySet[], set: ActivitySet): boolean {
  return (
    set.supersetId !== null && items.filter((item) => item.supersetId === set.supersetId).length < 3
  );
}
