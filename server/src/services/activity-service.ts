import type { Database } from '../db/client.ts';
import type { ActivityRow } from '../db/schema.ts';
import {
  findActivity,
  listActivities,
  listActivityTypes,
  type ActivityFilter,
  type ActivityPage,
} from '../repositories/activity-repository.ts';

export interface ActivityService {
  list(filter: ActivityFilter): Promise<ActivityPage>;
  types(): Promise<string[]>;
  find(id: string): Promise<ActivityRow | null>;
}

// Reading activities has no rules of its own yet, so the service only binds the repository to a database.
export function createActivityService(db: Database): ActivityService {
  return {
    list: (filter) => listActivities(db, filter),
    types: () => listActivityTypes(db),
    find: (id) => findActivity(db, id),
  };
}
