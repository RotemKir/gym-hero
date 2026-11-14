import { describe, expect, it } from 'vitest';
import { canAddExercise, moveActive, pickerRows } from './picker-rows.ts';

const names = ['Bench press', 'Deadlift', 'Incline bench press', 'Squat'];

describe('pickerRows', () => {
  it('lists every name in the given order before the user types', () => {
    expect(pickerRows(names, '')).toEqual(names);
    expect(pickerRows(names, '   ')).toEqual(names);
  });

  it('lists nothing when there are no names and no text', () => {
    expect(pickerRows([], '')).toEqual([]);
  });

  it('keeps the names that contain the text, ignoring case', () => {
    expect(pickerRows(names, 'LIFT')).toEqual(['Deadlift']);
  });

  it('puts an exact match first', () => {
    expect(pickerRows(['Incline bench press', 'Bench press'], 'bench press')).toEqual([
      'Bench press',
      'Incline bench press',
    ]);
  });

  it('lists nothing when no name contains the text', () => {
    expect(pickerRows(names, 'Pull up')).toEqual([]);
  });
});

describe('canAddExercise', () => {
  it('is false for empty or blank text', () => {
    expect(canAddExercise(names, '')).toBe(false);
    expect(canAddExercise(names, '   ')).toBe(false);
  });

  it('is false when a name matches, ignoring case and spacing', () => {
    expect(canAddExercise(names, '  BENCH   press ')).toBe(false);
  });

  it('is true for a new name, also when it only is part of another name', () => {
    expect(canAddExercise(names, 'Pull up')).toBe(true);
    expect(canAddExercise(names, 'bench')).toBe(true);
    expect(canAddExercise([], 'Squat')).toBe(true);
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
