import {
  STRENGTH_ACTIVITY_TYPE,
  validateWorkout,
  type Workout,
  type WorkoutBody,
} from '@gym-hero/shared';
import type { Database } from '../db/client.ts';
import { findActivity } from '../repositories/activity-repository.ts';
import {
  bumpWorkoutVersion,
  countExercises,
  deleteWorkoutRows,
  insertWorkoutRows,
  isIdOfOtherActivity,
  readWorkoutItems,
  readWorkoutVersion,
} from '../repositories/workout-repository.ts';

export type WorkoutFailure =
  | 'activity_not_found'
  | 'version_mismatch'
  | 'not_strength'
  | 'exercise_not_found'
  | 'superset_too_small'
  | 'superset_value_on_set'
  | 'duplicate_id'
  | 'invalid_set_values'
  | 'id_in_other_activity';

export interface StoredWorkout {
  workout: Workout;
  version: number;
}

export type SaveResult = ({ ok: true } & StoredWorkout) | { ok: false; failure: WorkoutFailure };

export interface WorkoutService {
  // Null when the activity does not exist.
  get(activityId: string): Promise<StoredWorkout | null>;
  // `expectedVersion` is the version the client built its workout on.
  save(activityId: string, expectedVersion: number, body: WorkoutBody): Promise<SaveResult>;
}

// Thrown inside the transaction so that a refused save also undoes the version bump.
class SaveRefused extends Error {
  readonly failure: WorkoutFailure;

  constructor(failure: WorkoutFailure) {
    super(failure);
    this.failure = failure;
  }
}

export function createWorkoutService(db: Database): WorkoutService {
  return {
    get: async (activityId) => {
      const version = await readWorkoutVersion(db, activityId);
      if (version === null) {
        return null;
      }
      return { version, workout: { activityId, items: await readWorkoutItems(db, activityId) } };
    },
    save: async (activityId, expectedVersion, body) => {
      try {
        return await db.transaction(async (tx): Promise<SaveResult> => {
          const version = await bumpWorkoutVersion(tx, activityId, expectedVersion);
          const activity = await findActivity(tx, activityId);
          if (!activity) {
            throw new SaveRefused('activity_not_found');
          }
          if (version === null) {
            throw new SaveRefused('version_mismatch');
          }
          if (activity.type !== STRENGTH_ACTIVITY_TYPE) {
            throw new SaveRefused('not_strength');
          }
          const issue = validateWorkout(body.items);
          if (issue) {
            throw new SaveRefused(issue.code);
          }
          const sets = body.items.flatMap((item) => (item.type === 'set' ? [item.set] : item.sets));
          const exerciseIds = [...new Set(sets.map((set) => set.exerciseId))];
          if ((await countExercises(tx, exerciseIds)) !== exerciseIds.length) {
            throw new SaveRefused('exercise_not_found');
          }
          await deleteWorkoutRows(tx, activityId);
          // The rows of this activity are gone, so an id that still exists belongs to another one.
          const supersetIds = body.items.flatMap((item) =>
            item.type === 'superset' ? [item.id] : [],
          );
          const setIds = sets.map((set) => set.id);
          if (await isIdOfOtherActivity(tx, activityId, setIds, supersetIds)) {
            throw new SaveRefused('id_in_other_activity');
          }
          await insertWorkoutRows(tx, activityId, body.items);
          // The rows are read back, so the reply is what a later GET answers.
          const items = await readWorkoutItems(tx, activityId);
          return { ok: true, version, workout: { activityId, items } };
        });
      } catch (error) {
        if (error instanceof SaveRefused) {
          return { ok: false, failure: error.failure };
        }
        throw error;
      }
    },
  };
}
