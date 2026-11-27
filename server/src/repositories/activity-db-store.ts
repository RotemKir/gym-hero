import type { Database } from '../db/client.ts';
import type { ActivityStore } from '../services/activity-store.ts';
import {
  findActivity,
  findNeighbours,
  listActivities,
  listActivityMetrics,
  listActivityTypes,
} from './activity-repository.ts';

// Binds the repository to one database, so the activity service never sees SQL or a connection.
export function createActivityStore(db: Database): ActivityStore {
  return {
    list: (userId, filter) => listActivities(db, userId, filter),
    types: (userId) => listActivityTypes(db, userId),
    metrics: (userId, match) => listActivityMetrics(db, userId, match),
    find: (userId, id) => findActivity(db, userId, id),
    neighbours: (userId, current, match) => findNeighbours(db, userId, current, match),
  };
}
