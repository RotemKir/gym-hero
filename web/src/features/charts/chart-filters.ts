import {
  DEFAULT_METRICS,
  METRIC_IDS,
  defaultDateRange,
  isMetricId,
  type MetricId,
} from '@gym-hero/shared';
import { readFilters, toDetailApiQuery } from '../activities/activity-filters.ts';

export interface ChartFilters {
  types: string[];
  // Inclusive local dates as yyyy-mm-dd. Null means no limit on that side.
  from: string | null;
  to: string | null;
  // In the order of the picker, whatever the order in the URL.
  metrics: MetricId[];
}

const inPageOrder = (ids: readonly string[]): MetricId[] =>
  METRIC_IDS.filter((id) => ids.includes(id));

// A missing `metrics` takes the defaults. An empty one is a deliberate "none" and stays empty.
export function readChartFilters(params: URLSearchParams, today: Date): ChartFilters {
  const { types, from, to } = readFilters(params, today);
  const metrics = params.has('metrics')
    ? inPageOrder(params.getAll('metrics').filter(isMetricId))
    : [...DEFAULT_METRICS];
  return { types, from, to, metrics };
}

export function needsChartDefaults(params: URLSearchParams): boolean {
  return !params.has('from') || !params.has('to') || !params.has('metrics');
}

export function writeChartFilters({ types, from, to, metrics }: ChartFilters): URLSearchParams {
  const params = new URLSearchParams();
  for (const type of types) {
    params.append('types', type);
  }
  params.set('from', from ?? '');
  params.set('to', to ?? '');
  if (metrics.length === 0) {
    params.set('metrics', '');
  }
  for (const metric of metrics) {
    params.append('metrics', metric);
  }
  return params;
}

export function defaultChartFilters(today: Date): ChartFilters {
  return { types: [], ...defaultDateRange(today), metrics: [...DEFAULT_METRICS] };
}

// The query string of GET /api/activities/metrics. The metrics stay in the browser.
export function toMetricsApiQuery(filters: ChartFilters): string {
  return toDetailApiQuery(writeChartFilters(filters));
}

export function toggleMetric(metrics: readonly MetricId[], id: MetricId): MetricId[] {
  return inPageOrder(metrics.includes(id) ? metrics.filter((m) => m !== id) : [...metrics, id]);
}
