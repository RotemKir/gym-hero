import {
  STRENGTH_ACTIVITY_TYPE,
  validateWorkout,
  type Workout,
  type WorkoutBody,
  type WorkoutIssueCode,
  type WorkoutItem,
} from '@gym-hero/shared';

// The rule codes come from the shared validator. The rest can only be found with the stored data.
export type WorkoutFailure =
  | WorkoutIssueCode
  | 'activity_not_found'
  | 'version_mismatch'
  | 'not_strength'
  | 'exercise_not_found'
  | 'id_in_other_activity';

export interface StoredWorkout {
  workout: Workout;
  version: number;
}

export type SaveResult = ({ ok: true } & StoredWorkout) | { ok: false; failure: WorkoutFailure };

export interface WorkoutService {
  // Null when the user has no such activity.
  get(userId: string, activityId: string): Promise<StoredWorkout | null>;
  // `expectedVersion` is the version the client built its workout on.
  save(
    userId: string,
    activityId: string,
    expectedVersion: number,
    body: WorkoutBody,
  ): Promise<SaveResult>;
}

// The reads and writes of one save. They all run in one database transaction.
export interface WorkoutTransaction {
  // Adds one to the version when it is the expected one. Returns the new version, or null on a mismatch.
  bumpVersion(activityId: string, expected: number): Promise<number | null>;
  // Null when the user has no such activity.
  findActivityType(activityId: string): Promise<string | null>;
  // How many of these exercises exist.
  countExercises(exerciseIds: string[]): Promise<number>;
  deleteRows(activityId: string): Promise<void>;
  // Whether any of these ids is a set or a superset of another activity.
  isIdOfOtherActivity(
    activityId: string,
    setIds: string[],
    supersetIds: string[],
  ): Promise<boolean>;
  insertRows(activityId: string, items: WorkoutBody['items']): Promise<void>;
  readItems(activityId: string): Promise<WorkoutItem[]>;
}

export interface WorkoutStore {
  // The version and the items as of one moment, so a save in between cannot split them.
  // Null when the user has no such activity.
  readSnapshot(
    userId: string,
    activityId: string,
  ): Promise<{ version: number; items: WorkoutItem[] } | null>;
  // Rolls back when `work` throws. The transaction sees only the activities of the user.
  transaction<T>(userId: string, work: (tx: WorkoutTransaction) => Promise<T>): Promise<T>;
}

// Thrown inside the transaction so that a refused save also undoes the version bump.
class SaveRefused extends Error {
  readonly failure: WorkoutFailure;

  constructor(failure: WorkoutFailure) {
    super(failure);
    this.failure = failure;
  }
}

export function createWorkoutService(store: WorkoutStore): WorkoutService {
  return {
    get: async (userId, activityId) => {
      const snapshot = await store.readSnapshot(userId, activityId);
      if (snapshot === null) {
        return null;
      }
      return { version: snapshot.version, workout: { activityId, items: snapshot.items } };
    },
    save: async (userId, activityId, expectedVersion, body) => {
      try {
        return await store.transaction(userId, async (tx): Promise<SaveResult> => {
          const version = await tx.bumpVersion(activityId, expectedVersion);
          const activityType = await tx.findActivityType(activityId);
          if (activityType === null) {
            throw new SaveRefused('activity_not_found');
          }
          if (version === null) {
            throw new SaveRefused('version_mismatch');
          }
          if (activityType !== STRENGTH_ACTIVITY_TYPE) {
            throw new SaveRefused('not_strength');
          }
          const issue = validateWorkout(body.items);
          if (issue) {
            throw new SaveRefused(issue.code);
          }
          const sets = body.items.flatMap((item) => (item.type === 'set' ? [item.set] : item.sets));
          const exerciseIds = [...new Set(sets.map((set) => set.exerciseId))];
          if ((await tx.countExercises(exerciseIds)) !== exerciseIds.length) {
            throw new SaveRefused('exercise_not_found');
          }
          await tx.deleteRows(activityId);
          // The rows of this activity are gone, so an id that still exists belongs to another one.
          const supersetIds = body.items.flatMap((item) =>
            item.type === 'superset' ? [item.id] : [],
          );
          const setIds = sets.map((set) => set.id);
          if (await tx.isIdOfOtherActivity(activityId, setIds, supersetIds)) {
            throw new SaveRefused('id_in_other_activity');
          }
          await tx.insertRows(activityId, body.items);
          // The rows are read back, so the reply is what a later GET answers.
          const items = await tx.readItems(activityId);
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
