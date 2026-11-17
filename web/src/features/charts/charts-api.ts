import { activityMetricsResponseSchema } from '@gym-hero/shared';
import { apiGet } from '../../api/client.ts';
import { activitiesPath } from '../activities/activities-api.ts';
import { toMetricsApiQuery, type ChartFilters } from './chart-filters.ts';

export const fetchActivityMetrics = (userId: string, filters: ChartFilters) =>
  apiGet(
    `${activitiesPath(userId)}/metrics?${toMetricsApiQuery(filters)}`,
    activityMetricsResponseSchema,
  );
