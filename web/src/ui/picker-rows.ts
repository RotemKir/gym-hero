import { exerciseNameKey, normalizeExerciseName } from '@gym-hero/shared';

// With no text, every name in the order given. Otherwise the names that contain the text, an exact match first.
export function pickerRows(names: readonly string[], text: string): string[] {
  const key = exerciseNameKey(text);
  if (key === '') {
    return [...names];
  }
  const hits = names.filter((name) => name.toLowerCase().includes(key));
  const exact = hits.filter((name) => name.toLowerCase() === key);
  const rest = hits.filter((name) => name.toLowerCase() !== key);
  return [...exact, ...rest];
}

// The Add button of the picker and of the Exercises page: the text holds a name and no exercise has it.
export function canAddExercise(names: readonly string[], text: string): boolean {
  const key = exerciseNameKey(text);
  return key !== '' && !names.some((name) => name.toLowerCase() === key);
}

// What Add saves: the text, trimmed with inner spaces collapsed.
export const newExerciseName = normalizeExerciseName;

// Arrow keys wrap around the rows.
export function moveActive(active: number, count: number, key: 'ArrowDown' | 'ArrowUp'): number {
  if (count === 0) {
    return 0;
  }
  return (active + (key === 'ArrowDown' ? 1 : -1) + count) % count;
}
