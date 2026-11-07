import { describe, expect, it } from 'vitest';
import { pickerRows, moveActive } from './picker-rows.ts';

const names = ['Bench press', 'Deadlift', 'Incline bench press', 'Squat'];

describe('pickerRows', () => {
  it('lists every name in the given order before the user types', () => {
    const all = ['Bench press', 'Deadlift', 'Incline bench press', 'Squat'];
    expect(pickerRows(names, '').map((r) => r.label)).toEqual(all);
    expect(pickerRows(names, '   ').map((r) => r.label)).toEqual(all);
    expect(pickerRows(names, '').some((r) => r.isNew)).toBe(false);
  });

  it('lists nothing when there are no names and no text', () => {
    expect(pickerRows([], '')).toEqual([]);
  });

  it('keeps the names that contain the text, ignoring case', () => {
    expect(pickerRows(names, 'LIFT').map((r) => r.label)).toEqual(['Deadlift', 'Add "LIFT"']);
  });

  it('puts an exact match first and offers no new name', () => {
    const rows = pickerRows(names, 'bench press');
    expect(rows.map((r) => r.label)).toEqual(['Bench press', 'Incline bench press']);
    expect(rows.some((r) => r.isNew)).toBe(false);
  });

  it('offers the normalised text as the last row when nothing matches exactly', () => {
    const rows = pickerRows(names, '  Pull    up ');
    expect(rows).toEqual([{ label: 'Add "Pull up"', name: 'Pull up', isNew: true }]);
  });

  it('adds the new row after partial matches', () => {
    const rows = pickerRows(names, 'bench');
    expect(rows.map((r) => r.label)).toEqual(['Bench press', 'Incline bench press', 'Add "bench"']);
    expect(rows.at(-1)).toMatchObject({ name: 'bench', isNew: true });
  });

  it('offers the new row for an empty list', () => {
    expect(pickerRows([], 'Squat')).toEqual([{ label: 'Add "Squat"', name: 'Squat', isNew: true }]);
  });
});

describe('moveActive', () => {
  it('wraps in both directions', () => {
    expect(moveActive(2, 3, 'ArrowDown')).toBe(0);
    expect(moveActive(0, 3, 'ArrowUp')).toBe(2);
    expect(moveActive(0, 3, 'ArrowDown')).toBe(1);
  });

  it('stays at 0 with no rows', () => {
    expect(moveActive(0, 0, 'ArrowDown')).toBe(0);
  });
});
