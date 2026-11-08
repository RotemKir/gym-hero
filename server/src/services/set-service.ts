import {
  STRENGTH_ACTIVITY_TYPE,
  type ActivitySet,
  type CreateSetBody,
  type UpdateSetBody,
} from '@gym-hero/shared';
import type { Database } from '../db/client.ts';
import { findActivity } from '../repositories/activity-repository.ts';
import { findExercise } from '../repositories/exercise-repository.ts';
import {
  deleteSet,
  findSet,
  insertSet,
  listSets,
  updateSet,
  type SetValues,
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
  add(activityId: string, body: CreateSetBody): Promise<SetResult>;
  update(activityId: string, setId: string, body: UpdateSetBody): Promise<SetResult>;
  // Returns whether a set was removed.
  remove(activityId: string, setId: string): Promise<boolean>;
}

const fail = (failure: SetFailure): SetResult => ({ ok: false, failure });

// A set holds repetitions or time. Entering one clears the other, unless the body says what to
// do with the other, so the stored pair never breaks the database check.
function withExclusiveAmount(body: UpdateSetBody): UpdateSetBody {
  if (body.repetitions != null && body.durationSeconds === undefined) {
    return { ...body, durationSeconds: null };
  }
  if (body.durationSeconds != null && body.repetitions === undefined) {
    return { ...body, repetitions: null };
  }
  return body;
}

export function createSetService(db: Database): SetService {
  const load = async (activityId: string, setId: string): Promise<SetResult> => {
    const set = await findSet(db, activityId, setId);
    return set ? { ok: true, set } : fail('set_not_found');
  };

  return {
    list: async (activityId) =>
      (await findActivity(db, activityId)) ? listSets(db, activityId) : null,
    add: async (activityId, body) => {
      const activity = await findActivity(db, activityId);
      if (!activity) {
        return fail('activity_not_found');
      }
      if (!(await findExercise(db, body.exerciseId))) {
        return fail('exercise_not_found');
      }
      if (activity.type !== STRENGTH_ACTIVITY_TYPE) {
        return fail('not_strength');
      }
      const values = {
        exerciseId: body.exerciseId,
        repetitions: body.repetitions ?? null,
        durationSeconds: body.durationSeconds ?? null,
        rounds: body.rounds ?? null,
      };
      return load(activityId, await insertSet(db, activityId, values));
    },
    update: async (activityId, setId, body) => {
      if (body.exerciseId !== undefined && !(await findExercise(db, body.exerciseId))) {
        return fail('exercise_not_found');
      }
      const values: SetValues = withExclusiveAmount(body);
      if (!(await updateSet(db, activityId, setId, values))) {
        return fail('set_not_found');
      }
      return load(activityId, setId);
    },
    remove: (activityId, setId) => deleteSet(db, activityId, setId),
  };
}
