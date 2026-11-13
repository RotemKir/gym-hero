import type { ActivityDetailResponse, ActivityListItem } from '@gym-hero/shared';
import type { ActivityFilter, ActivityMatch, ActivityStore } from './activity-store.ts';
import { toDetail, toListItem } from './activity-mapper.ts';

export interface ActivityListPage {
  items: ActivityListItem[];
  total: number;
}

export interface ActivityService {
  list(filter: ActivityFilter): Promise<ActivityListPage>;
  types(): Promise<string[]>;
  find(id: string, match: ActivityMatch): Promise<ActivityDetailResponse | null>;
}

// Reading activities has no rules of its own yet, so the service maps the stored rows to the shared
// response types.
export function createActivityService(store: ActivityStore): ActivityService {
  return {
    list: async (filter) => {
      const page = await store.list(filter);
      return { items: page.rows.map(toListItem), total: page.total };
    },
    types: () => store.types(),
    find: async (id, match) => {
      const row = await store.find(id);
      return row ? toDetail({ ...row, ...(await store.neighbours(row, match)) }) : null;
    },
  };
}
