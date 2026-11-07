import { STRENGTH_ACTIVITY_TYPE, type ActivitySet } from '@gym-hero/shared';
import type { Database } from '../db/client.ts';
import { findActivity } from '../repositories/activity-repository.ts';
import { findExercise } from '../repositories/exercise-repository.ts';
import {
  deleteSet,
  findSet,
  insertSet,
  listSets,
  updateSetExercise,
} from '../repositories/set-repository.ts';

export type SetFailure =
  | 'activity_not_found'
  | 'exercise_not_found'
  | 'set_not_found'
  | 'not_strength';

export type SetResult = { ok: true; set: ActivitySet } | { ok: false; failure: SetFailure };

export interface SetService {
  // Null when the activity does not exist.
  list(activityId: string): Promise<ActivitySet[] | null>;
  add(activityId: string, exerciseId: string): Promise<SetResult>;
  update(activityId: string, setId: string, exerciseId: string): Promise<SetResult>;
  // Returns whether a set was removed.
  remove(activityId: string, setId: string): Promise<boolean>;
}

const fail = (failure: SetFailure): SetResult => ({ ok: false, failure });

export function createSetService(db: Database): SetService {
  const load = async (activityId: string, setId: string): Promise<SetResult> => {
    const set = await findSet(db, activityId, setId);
    return set ? { ok: true, set } : fail('set_not_found');
  };

  return {
    list: async (activityId) =>
      (await findActivity(db, activityId)) ? listSets(db, activityId) : null,
    add: async (activityId, exerciseId) => {
      const activity = await findActivity(db, activityId);
      if (!activity) {
        return fail('activity_not_found');
      }
      if (!(await findExercise(db, exerciseId))) {
        return fail('exercise_not_found');
      }
      if (activity.type !== STRENGTH_ACTIVITY_TYPE) {
        return fail('not_strength');
      }
      return load(activityId, await insertSet(db, activityId, exerciseId));
    },
    update: async (activityId, setId, exerciseId) => {
      if (!(await findExercise(db, exerciseId))) {
        return fail('exercise_not_found');
      }
      if (!(await updateSetExercise(db, activityId, setId, exerciseId))) {
        return fail('set_not_found');
      }
      return load(activityId, setId);
    },
    remove: (activityId, setId) => deleteSet(db, activityId, setId),
  };
}
