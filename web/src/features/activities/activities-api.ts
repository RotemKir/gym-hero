import {
  activityDetailResponseSchema,
  activityListResponseSchema,
  activityTypesResponseSchema,
} from '@gym-hero/shared';
import { apiGet } from '../../api/client.ts';
import { toApiQuery, toDetailApiQuery, type ActivityFilters } from './activity-filters.ts';

// The activities of one user.
export const activitiesPath = (userId: string) =>
  `/api/users/${encodeURIComponent(userId)}/activities`;

export const fetchActivities = (userId: string, filters: ActivityFilters) =>
  apiGet(`${activitiesPath(userId)}?${toApiQuery(filters)}`, activityListResponseSchema);

export const fetchActivityTypes = (userId: string) =>
  apiGet(`${activitiesPath(userId)}/types`, activityTypesResponseSchema);

// `search` is the grid's query string carried by the details URL. It decides the neighbours.
export const fetchActivity = (userId: string, id: string, search: URLSearchParams) =>
  apiGet(
    `${activitiesPath(userId)}/${encodeURIComponent(id)}?${toDetailApiQuery(search)}`,
    activityDetailResponseSchema,
  );
