import type { WorkoutFailure } from '../services/workout-service.ts';
import { ACTIVITY_NOT_FOUND_MESSAGE } from './http.ts';

// The status and message of every way a workout save or read can fail.
export const workoutFailures: Record<WorkoutFailure, { status: number; message: string }> = {
  activity_not_found: { status: 404, message: ACTIVITY_NOT_FOUND_MESSAGE },
  version_mismatch: { status: 412, message: 'The workout changed since it was read' },
  not_strength: { status: 422, message: 'Only strength activities can have a workout' },
  exercise_not_found: { status: 422, message: 'An exercise does not exist' },
  superset_too_small: { status: 422, message: 'A superset needs two or more sets' },
  superset_value_on_set: {
    status: 422,
    message: 'A set holds a value that its superset holds',
  },
  duplicate_id: { status: 422, message: 'An id is used twice' },
  invalid_set_values: {
    status: 422,
    message: 'A set holds repetitions or time, not both, and a weight needs its count',
  },
  id_in_other_activity: { status: 422, message: 'An id belongs to another activity' },
};
