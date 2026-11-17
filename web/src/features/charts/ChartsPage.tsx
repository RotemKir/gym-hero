import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { METRIC_IDS, METRIC_LABELS } from '@gym-hero/shared';
import { Panel } from '../../ui/Panel.tsx';
import { NoUserPicked } from '../users/NoUserPicked.tsx';
import { useCurrentUser } from '../users/use-current-user.ts';
import { fetchActivityTypes } from '../activities/activities-api.ts';
import { ActivityFilterBar, type FilterValues } from '../activities/ActivityFilterBar.tsx';
import {
  defaultChartFilters,
  needsChartDefaults,
  readChartFilters,
  toggleMetric,
  writeChartFilters,
  type ChartFilters,
} from './chart-filters.ts';
import { fetchActivityMetrics } from './charts-api.ts';
import { MetricChart } from './MetricChart.tsx';
import { MetricKey } from './MetricKey.tsx';

export function ChartsPage() {
  const [params, setParams] = useSearchParams();
  // Read once, so the page keeps one idea of today until it is reloaded.
  const [today] = useState(() => new Date());
  const urlKey = params.toString();
  const filters = readChartFilters(params, today);

  // The defaults go into the URL, so the link stays stable and a reload keeps the same range.
  useEffect(() => {
    if (needsChartDefaults(params)) {
      setParams(writeChartFilters(readChartFilters(params, new Date())), { replace: true });
    }
  }, [params, setParams]);

  const { userId, isLoading: isLoadingUser } = useCurrentUser();
  const types = useQuery({
    queryKey: ['activity-types', userId],
    queryFn: () => fetchActivityTypes(userId ?? ''),
    enabled: userId !== null,
  });
  // The metrics are not in the key, because they only choose which lines to draw.
  const { metrics, ...query } = filters;
  const list = useQuery({
    queryKey: ['activity-metrics', userId, query],
    queryFn: () => fetchActivityMetrics(userId ?? '', filters),
    placeholderData: keepPreviousData,
    enabled: userId !== null && !needsChartDefaults(params),
  });

  const apply = (next: ChartFilters) => setParams(writeChartFilters(next));
  const change = (patch: Partial<FilterValues>) => apply({ ...filters, ...patch });

  const items = list.data?.items ?? [];

  return (
    <Panel className="panel-fill">
      <h2 className="panel-title">Charts</h2>
      <ActivityFilterBar
        filters={filters}
        urlKey={urlKey}
        availableTypes={types.data?.types ?? []}
        onChange={change}
        onReset={() => apply(defaultChartFilters(new Date()))}
      />
      <div className="filter-bar filter-dates-row metric-bar">
        <div className="metric-list" role="group" aria-label="Metrics">
          {METRIC_IDS.map((id) => (
            <label className="metric-option" key={id}>
              <input
                type="checkbox"
                className="select-check"
                checked={metrics.includes(id)}
                onChange={() => apply({ ...filters, metrics: toggleMetric(metrics, id) })}
              />
              <MetricKey id={id} />
              {METRIC_LABELS[id]}
            </label>
          ))}
        </div>
      </div>
      <div className="filter-rule" />

      <div className="details-scroll chart-scroll">
        {isLoadingUser || (userId !== null && list.isPending) ? (
          <p className="empty-state">Loading...</p>
        ) : userId === null ? (
          <NoUserPicked />
        ) : items.length === 0 ? (
          <p className="empty-state">No activities found.</p>
        ) : (
          // A new range or type starts with no cursor.
          <MetricChart key={JSON.stringify(query)} items={items} metrics={metrics} />
        )}
      </div>
    </Panel>
  );
}
