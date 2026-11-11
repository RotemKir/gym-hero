import {
  exerciseSchema,
  exercisesResponseSchema,
  workoutSchema,
  type WorkoutBody,
  type WorkoutItem,
  type WorkoutSet,
} from '@gym-hero/shared';
import { apiGet, apiGetWithEtag, apiPost, apiPutIfMatch } from '../../api/client.ts';
import type { ServerWorkout } from './workout-saver.ts';

const workoutPath = (activityId: string) =>
  `/api/activities/${encodeURIComponent(activityId)}/workout`;

export const fetchExercises = () => apiGet('/api/exercises', exercisesResponseSchema);

export const createExercise = (name: string) => apiPost('/api/exercises', exerciseSchema, { name });

export async function fetchWorkout(activityId: string): Promise<ServerWorkout> {
  const { data, etag } = await apiGetWithEtag(workoutPath(activityId), workoutSchema);
  return { workout: data, etag };
}

// The body has no exercise names. The server looks them up.
function toBody(items: readonly WorkoutItem[]): WorkoutBody {
  const strip = ({ exerciseName: _name, ...set }: WorkoutSet) => set;
  return {
    items: items.map((item) =>
      item.type === 'set'
        ? { type: 'set', set: strip(item.set) }
        : { ...item, sets: item.sets.map(strip) },
    ),
  };
}

export async function saveWorkout(
  activityId: string,
  items: WorkoutItem[],
  etag: string,
): Promise<ServerWorkout> {
  const { data, etag: nextEtag } = await apiPutIfMatch(
    workoutPath(activityId),
    workoutSchema,
    toBody(items),
    etag,
  );
  return { workout: data, etag: nextEtag };
}
