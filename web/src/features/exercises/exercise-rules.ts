import { exerciseNameKey, normalizeExerciseName, type ExerciseWithCount } from '@gym-hero/shared';

// The list page: the exercises whose name contains the text, ignoring case.
export function filterExercises(
  exercises: readonly ExerciseWithCount[],
  text: string,
): ExerciseWithCount[] {
  const key = exerciseNameKey(text);
  return exercises.filter((exercise) => exercise.name.toLowerCase().includes(key));
}

export type NameCheck = 'empty' | 'taken' | 'unchanged' | 'ok';

// The rename field. Another exercise with the name blocks the save. A change of case alone is allowed.
export function checkNewName(
  exercises: readonly ExerciseWithCount[],
  current: ExerciseWithCount,
  text: string,
): NameCheck {
  const name = normalizeExerciseName(text);
  if (name === '') {
    return 'empty';
  }
  const key = exerciseNameKey(name);
  if (
    exercises.some(
      (exercise) => exercise.id !== current.id && exerciseNameKey(exercise.name) === key,
    )
  ) {
    return 'taken';
  }
  return name === current.name ? 'unchanged' : 'ok';
}

export function setsLabel(count: number): string {
  if (count === 0) {
    return 'No sets';
  }
  return count === 1 ? '1 set' : `${count} sets`;
}
