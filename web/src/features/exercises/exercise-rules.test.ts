import { describe, expect, it } from 'vitest';
import type { ExerciseWithCount } from '@gym-hero/shared';
import { checkNewName, filterExercises, setsLabel } from './exercise-rules.ts';

const make = (id: string, name: string, setCount = 0): ExerciseWithCount => ({
  id,
  name,
  setCount,
});
const squat = make('1', 'Squat', 2);
const row = make('2', 'Row');
const all = [squat, row];

describe('filterExercises', () => {
  it('keeps everything for blank text', () => {
    expect(filterExercises(all, '  ')).toEqual(all);
  });

  it('keeps the names that contain the text, ignoring case', () => {
    expect(filterExercises(all, 'SQU')).toEqual([squat]);
    expect(filterExercises(all, 'zzz')).toEqual([]);
  });
});

describe('checkNewName', () => {
  it('rejects an empty name', () => {
    expect(checkNewName(all, squat, '   ')).toBe('empty');
  });

  it('rejects a name another exercise has, ignoring case and spacing', () => {
    expect(checkNewName(all, squat, '  ROW ')).toBe('taken');
  });

  it('reports the saved name as unchanged, also with extra spaces', () => {
    expect(checkNewName(all, squat, ' Squat  ')).toBe('unchanged');
  });

  it('allows a change of case alone', () => {
    expect(checkNewName(all, squat, 'squat')).toBe('ok');
  });

  it('accepts a new name', () => {
    expect(checkNewName(all, squat, 'Back squat')).toBe('ok');
  });
});

describe('labels', () => {
  it('names the set count', () => {
    expect(setsLabel(0)).toBe('No sets');
    expect(setsLabel(1)).toBe('1 set');
    expect(setsLabel(5)).toBe('5 sets');
  });
});
