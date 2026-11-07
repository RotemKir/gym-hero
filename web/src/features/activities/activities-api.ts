import {
  activityDetailSchema,
  activityListResponseSchema,
  activityTypesResponseSchema,
} from '@gym-hero/shared';
import { apiGet } from '../../api/client.ts';
import { toApiQuery, type ActivityFilters } from './activity-filters.ts';

export const fetchActivities = (filters: ActivityFilters) =>
  apiGet(`/api/activities?${toApiQuery(filters)}`, activityListResponseSchema);

export const fetchActivityTypes = () =>
  apiGet('/api/activities/types', activityTypesResponseSchema);

export const fetchActivity = (id: string) =>
  apiGet(`/api/activities/${encodeURIComponent(id)}`, activityDetailSchema);
