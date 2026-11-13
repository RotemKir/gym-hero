import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  PAGE_SIZE,
  activityTypeLabel,
  formatActivityDuration,
  formatLocalDateTime,
  parseDisplayDate,
} from '@gym-hero/shared';
import { Button } from '../../ui/Button.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { fetchActivities, fetchActivityTypes } from './activities-api.ts';
import {
  defaultFilters,
  detailsPath,
  isRangeValid,
  lastPage,
  needsDefaults,
  pagerText,
  readFilters,
  writeFilters,
  type ActivityFilters,
} from './activity-filters.ts';
import { DateFilter, dateText } from './DateFilter.tsx';
import { TypeFilter } from './TypeFilter.tsx';

interface DateDraft {
  url: string;
  from?: string | undefined;
  to?: string | undefined;
  hasRangeError: boolean;
}

const RANGE_ERROR_ID = 'range-error';
const RANGE_ERROR_TEXT = 'To must be on or after From.';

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

  // What the user typed into the date fields, kept only while the URL is the one it was typed against.
  // That way Back, Reset and the calendar replace it without an effect.
  const [draft, setDraft] = useState<DateDraft | null>(null);
  const current = draft?.url === urlKey ? draft : null;
  const fromText = current?.from ?? dateText(filters.from);
  const toText = current?.to ?? dateText(filters.to);
  const hasRangeError = current?.hasRangeError ?? false;

  const types = useQuery({ queryKey: ['activity-types'], queryFn: fetchActivityTypes });
  const list = useQuery({
    queryKey: ['activities', filters],
    queryFn: () => fetchActivities(filters),
    placeholderData: keepPreviousData,
    enabled: !needsDefaults(params),
  });

  // A change of filter goes back to page 1. Only the Previous and Next buttons keep the page.
  const apply = (next: ActivityFilters) => setParams(writeFilters(next));
  const change = (patch: Partial<ActivityFilters>) => apply({ ...filters, ...patch, page: 1 });

  const setDateText = (side: 'from' | 'to', text: string) => {
    const typed = { url: urlKey, from: current?.from, to: current?.to, [side]: text };
    const isEmpty = text.trim() === '';
    const date = isEmpty ? null : parseDisplayDate(text);
    // A half-typed date waits until it is a real one.
    if (!isEmpty && date === null) {
      setDraft({ ...typed, hasRangeError: false });
      return;
    }
    const next = { from: filters.from, to: filters.to, [side]: date };
    if (!isRangeValid(next.from, next.to)) {
      setDraft({ ...typed, hasRangeError: true });
      return;
    }
    setDraft({ ...typed, hasRangeError: false });
    change({ [side]: date });
  };

  const open = (id: string) => {
    void navigate(detailsPath(id, params));
  };

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;

  return (
    <Panel className="panel-fill">
      <h2 className="panel-title">Activities</h2>
      <div className="filter-bar">
        <div className="filter-field">
          <Button onClick={() => apply(defaultFilters(new Date()))}>Reset filters</Button>
        </div>
      </div>
      <div className="filter-bar filter-dates-row">
        <DateFilter
          id="from"
          label="From"
          text={fromText}
          value={filters.from}
          disabledAfter={filters.to}
          rangeFrom={filters.from}
          rangeTo={filters.to}
          isInvalid={hasRangeError}
          errorId={RANGE_ERROR_ID}
          onText={(text) => setDateText('from', text)}
          onPick={(date) => change({ from: date })}
        />
        <DateFilter
          id="to"
          label="To"
          text={toText}
          value={filters.to}
          disabledBefore={filters.from}
          rangeFrom={filters.from}
          rangeTo={filters.to}
          isInvalid={hasRangeError}
          errorId={RANGE_ERROR_ID}
          onText={(text) => setDateText('to', text)}
          onPick={(date) => change({ to: date })}
        />
        {hasRangeError && (
          <p className="filter-error" id={RANGE_ERROR_ID} role="alert">
            {RANGE_ERROR_TEXT}
          </p>
        )}
      </div>
      <div className="filter-types-row">
        <TypeFilter
          available={types.data?.types ?? []}
          selected={filters.types}
          onChange={(selected) => change({ types: selected })}
        />
        <div className="filter-chips-row">
          {filters.types.length === 0 ? (
            <span className="filter-chip filter-chip-all">All types</span>
          ) : (
            filters.types.map((type) => (
              <span className="filter-chip" key={type}>
                {activityTypeLabel(type)}
              </span>
            ))
          )}
        </div>
      </div>
      <div className="filter-rule" />

      {list.isPending ? (
        <p className="empty-state">Loading...</p>
      ) : list.error ? (
        <p className="error-message" role="alert">
          Could not load the activities: {list.error.message}
        </p>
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
