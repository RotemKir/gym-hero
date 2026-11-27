import type { WorkoutBody, WorkoutItem } from '@gym-hero/shared';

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

// What the workout service needs from storage. The repositories bind it in `workout-db-store.ts`.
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
