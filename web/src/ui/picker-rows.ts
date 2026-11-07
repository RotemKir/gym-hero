import { normalizeExerciseName } from '@gym-hero/shared';

export interface PickerRow {
  label: string;
  // The name to pick. For a new row it is the text the user typed.
  name: string;
  isNew: boolean;
}

// With no text, every name in the order given. Otherwise the names that contain the text, an exact match first.
// A last row offers the text as a new name unless it matches exactly.
export function pickerRows(names: readonly string[], text: string): PickerRow[] {
  const query = normalizeExerciseName(text);
  if (query === '') {
    return names.map((name) => ({ label: name, name, isNew: false }));
  }
  const key = query.toLowerCase();
  const hits = names.filter((name) => name.toLowerCase().includes(key));
  const exact = hits.filter((name) => name.toLowerCase() === key);
  const rest = hits.filter((name) => name.toLowerCase() !== key);
  const rows: PickerRow[] = [...exact, ...rest].map((name) => ({
    label: name,
    name,
    isNew: false,
  }));
  if (exact.length === 0) {
    rows.push({ label: `Add "${query}"`, name: query, isNew: true });
  }
  return rows;
}

// Arrow keys wrap around the rows.
export function moveActive(active: number, count: number, key: 'ArrowDown' | 'ArrowUp'): number {
  if (count === 0) {
    return 0;
  }
  return (active + (key === 'ArrowDown' ? 1 : -1) + count) % count;
}
