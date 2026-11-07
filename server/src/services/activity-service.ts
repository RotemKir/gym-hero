import type { Database } from '../db/client.ts';
import type { ActivityRow } from '../db/schema.ts';
import {
  findActivity,
  findNeighbours,
  listActivities,
  listActivityTypes,
  type ActivityFilter,
  type ActivityMatch,
  type ActivityPage,
  type Neighbours,
} from '../repositories/activity-repository.ts';

export interface ActivityService {
  list(filter: ActivityFilter): Promise<ActivityPage>;
  types(): Promise<string[]>;
  find(id: string, match: ActivityMatch): Promise<(ActivityRow & Neighbours) | null>;
}

// Reading activities has no rules of its own yet, so the service only binds the repository to a database.
export function createActivityService(db: Database): ActivityService {
  return {
    list: (filter) => listActivities(db, filter),
    types: () => listActivityTypes(db),
    find: async (id, match) => {
      const row = await findActivity(db, id);
      return row ? { ...row, ...(await findNeighbours(db, row, match)) } : null;
    },
  };
}
