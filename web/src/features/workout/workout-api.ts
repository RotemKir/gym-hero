import {
  workoutSchema,
  type WorkoutBody,
  type WorkoutItem,
  type WorkoutSet,
} from '@gym-hero/shared';
import { apiGetWithEtag, apiPutIfMatch } from '../../api/client.ts';
import type { ServerWorkout } from './workout-saver.ts';

const workoutPath = (userId: string, activityId: string) =>
  `/api/users/${encodeURIComponent(userId)}/activities/${encodeURIComponent(activityId)}/workout`;

export async function fetchWorkout(userId: string, activityId: string): Promise<ServerWorkout> {
  const { data, etag } = await apiGetWithEtag(workoutPath(userId, activityId), workoutSchema);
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
  userId: string,
  activityId: string,
  items: WorkoutItem[],
  etag: string,
): Promise<ServerWorkout> {
  const { data, etag: nextEtag } = await apiPutIfMatch(
    workoutPath(userId, activityId),
    workoutSchema,
    toBody(items),
    etag,
  );
  return { workout: data, etag: nextEtag };
}
