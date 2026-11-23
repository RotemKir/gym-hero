import type { Database, Queryable } from '../db/client.ts';
import type { WorkoutStore, WorkoutTransaction } from '../services/workout-service.ts';
import { findActivity } from './activity-repository.ts';
import {
  bumpWorkoutVersion,
  countExercises,
  deleteWorkoutRows,
  insertWorkoutRows,
  isIdOfOtherActivity,
  readWorkoutItems,
  readWorkoutVersion,
} from './workout-repository.ts';

function bindTransaction(db: Queryable, userId: string): WorkoutTransaction {
  return {
    bumpVersion: (activityId, expected) => bumpWorkoutVersion(db, userId, activityId, expected),
    findActivityType: async (activityId) =>
      (await findActivity(db, userId, activityId))?.type ?? null,
    countExercises: (exerciseIds) => countExercises(db, exerciseIds),
    deleteRows: (activityId) => deleteWorkoutRows(db, activityId),
    isIdOfOtherActivity: (activityId, setIds, supersetIds) =>
      isIdOfOtherActivity(db, activityId, setIds, supersetIds),
    insertRows: (activityId, items) => insertWorkoutRows(db, activityId, items),
    readItems: (activityId) => readWorkoutItems(db, activityId),
  };
}

// Binds the repositories to one database, so the workout service never sees SQL or a connection.
export function createWorkoutStore(db: Database): WorkoutStore {
  return {
    readSnapshot: (userId, activityId) =>
      db.transaction(
        async (tx) => {
          const version = await readWorkoutVersion(tx, userId, activityId);
          if (version === null) {
            return null;
          }
          return { version, items: await readWorkoutItems(tx, activityId) };
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      ),
    transaction: (userId, work) => db.transaction((tx) => work(bindTransaction(tx, userId))),
  };
}
