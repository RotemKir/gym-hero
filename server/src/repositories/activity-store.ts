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
    list: (filter) => listActivities(db, filter),
    types: () => listActivityTypes(db),
    metrics: (match) => listActivityMetrics(db, match),
    find: (id) => findActivity(db, id),
    neighbours: (current, match) => findNeighbours(db, current, match),
  };
}
