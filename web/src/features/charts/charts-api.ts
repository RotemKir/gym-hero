import { activityMetricsResponseSchema } from '@gym-hero/shared';
import { apiGet } from '../../api/client.ts';
import { toMetricsApiQuery, type ChartFilters } from './chart-filters.ts';

export const fetchActivityMetrics = (filters: ChartFilters) =>
  apiGet(`/api/activities/metrics?${toMetricsApiQuery(filters)}`, activityMetricsResponseSchema);
