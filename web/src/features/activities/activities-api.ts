import {
  activityDetailResponseSchema,
  activityListResponseSchema,
  activityTypesResponseSchema,
} from '@gym-hero/shared';
import { apiGet } from '../../api/client.ts';
import { toApiQuery, toDetailApiQuery, type ActivityFilters } from './activity-filters.ts';

export const fetchActivities = (filters: ActivityFilters) =>
  apiGet(`/api/activities?${toApiQuery(filters)}`, activityListResponseSchema);

export const fetchActivityTypes = () =>
  apiGet('/api/activities/types', activityTypesResponseSchema);

// `search` is the grid's query string carried by the details URL. It decides the neighbours.
export const fetchActivity = (id: string, search: URLSearchParams) =>
  apiGet(
    `/api/activities/${encodeURIComponent(id)}?${toDetailApiQuery(search)}`,
    activityDetailResponseSchema,
  );
