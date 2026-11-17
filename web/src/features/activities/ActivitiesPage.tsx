import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  PAGE_SIZE,
  activityTypeLabel,
  formatActivityDuration,
  formatLocalDateTime,
} from '@gym-hero/shared';
import { Button } from '../../ui/Button.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { NoUserPicked } from '../users/NoUserPicked.tsx';
import { useCurrentUser } from '../users/use-current-user.ts';
import { fetchActivities, fetchActivityTypes } from './activities-api.ts';
import {
  defaultFilters,
  detailsPath,
  lastPage,
  needsDefaults,
  pagerText,
  readFilters,
  writeFilters,
  type ActivityFilters,
} from './activity-filters.ts';
import { ActivityFilterBar, type FilterValues } from './ActivityFilterBar.tsx';

export function ActivitiesPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  // Read once, so the page keeps one idea of today until it is reloaded.
  const [today] = useState(() => new Date());
  const urlKey = params.toString();
  const filters = readFilters(params, today);

  // The defaults go into the URL, so the link stays stable and a reload keeps the same range.
  useEffect(() => {
    if (needsDefaults(params)) {
      setParams(writeFilters(readFilters(params, new Date())), { replace: true });
    }
  }, [params, setParams]);

  const { userId, isLoading: isLoadingUser } = useCurrentUser();
  const types = useQuery({
    queryKey: ['activity-types', userId],
    queryFn: () => fetchActivityTypes(userId ?? ''),
    enabled: userId !== null,
  });
  const list = useQuery({
    queryKey: ['activities', userId, filters],
    queryFn: () => fetchActivities(userId ?? '', filters),
    placeholderData: keepPreviousData,
    enabled: userId !== null && !needsDefaults(params),
  });

  // A change of filter goes back to page 1. Only the Previous and Next buttons keep the page.
  const apply = (next: ActivityFilters) => setParams(writeFilters(next));
  const change = (patch: Partial<FilterValues>) => apply({ ...filters, ...patch, page: 1 });

  const open = (id: string) => {
    void navigate(detailsPath(id, params));
  };

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;

  return (
    <Panel className="panel-fill">
      <h2 className="panel-title">Activities</h2>
      <ActivityFilterBar
        filters={filters}
        urlKey={urlKey}
        availableTypes={types.data?.types ?? []}
        onChange={change}
        onReset={() => apply(defaultFilters(new Date()))}
      />
      <div className="filter-rule" />

      {isLoadingUser || (userId !== null && list.isPending) ? (
        <p className="empty-state">Loading...</p>
      ) : userId === null ? (
        <NoUserPicked />
      ) : items.length === 0 ? (
        <p className="empty-state">No activities found.</p>
      ) : (
        <div className="grid-scroll">
          <table className="data-table">
            <thead>
              <tr className="data-table-header-row">
                <th className="data-table-header-cell">Date</th>
                <th className="data-table-header-cell">Type</th>
                <th className="data-table-header-cell data-table-header-cell-number">Duration</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  className="data-table-row data-table-row-link"
                  key={item.id}
                  tabIndex={0}
                  onClick={() => open(item.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      open(item.id);
                    }
                  }}
                >
                  <td className="data-table-cell">{formatLocalDateTime(item.startLocal)}</td>
                  <td className="data-table-cell">{activityTypeLabel(item.type)}</td>
                  <td className="data-table-cell data-table-cell-number">
                    {formatActivityDuration(item.durationS)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {list.data && (
        <div className="pager">
          <span className="pager-info">{pagerText(filters.page, items.length, total)}</span>
          <div className="pager-buttons">
            <Button
              disabled={filters.page <= 1}
              onClick={() =>
                apply({ ...filters, page: Math.min(filters.page - 1, lastPage(total)) })
              }
            >
              Previous
            </Button>
            <Button
              disabled={filters.page * PAGE_SIZE >= total}
              onClick={() => apply({ ...filters, page: filters.page + 1 })}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
