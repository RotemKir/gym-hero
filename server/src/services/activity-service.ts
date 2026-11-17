import type {
  ActivityDetailResponse,
  ActivityListItem,
  ActivityMetricItem,
} from '@gym-hero/shared';
import type { ActivityFilter, ActivityMatch, ActivityStore } from './activity-store.ts';
import { toDetail, toListItem, toMetricItem } from './activity-mapper.ts';

export interface ActivityListPage {
  items: ActivityListItem[];
  total: number;
}

export interface ActivityService {
  list(userId: string, filter: ActivityFilter): Promise<ActivityListPage>;
  types(userId: string): Promise<string[]>;
  metrics(userId: string, match: ActivityMatch): Promise<ActivityMetricItem[]>;
  find(userId: string, id: string, match: ActivityMatch): Promise<ActivityDetailResponse | null>;
}

// Reading activities has no rules of its own yet, so the service maps the stored rows to the shared
// response types.
export function createActivityService(store: ActivityStore): ActivityService {
  return {
    list: async (userId, filter) => {
      const page = await store.list(userId, filter);
      return { items: page.rows.map(toListItem), total: page.total };
    },
    types: (userId) => store.types(userId),
    metrics: async (userId, match) => (await store.metrics(userId, match)).map(toMetricItem),
    find: async (userId, id, match) => {
      const row = await store.find(userId, id);
      return row ? toDetail({ ...row, ...(await store.neighbours(userId, row, match)) }) : null;
    },
  };
}
