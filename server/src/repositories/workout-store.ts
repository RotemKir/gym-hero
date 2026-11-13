import type { Database } from '../db/client.ts';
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

function bindTransaction(db: Database): WorkoutTransaction {
  return {
    bumpVersion: (activityId, expected) => bumpWorkoutVersion(db, activityId, expected),
    findActivityType: async (activityId) => (await findActivity(db, activityId))?.type ?? null,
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
    readVersion: (activityId) => readWorkoutVersion(db, activityId),
    readItems: (activityId) => readWorkoutItems(db, activityId),
    transaction: (work) => db.transaction((tx) => work(bindTransaction(tx))),
  };
}
