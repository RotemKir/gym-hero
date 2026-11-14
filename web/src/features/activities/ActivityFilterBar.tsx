import { useState } from 'react';
import { activityTypeLabel, parseDisplayDate } from '@gym-hero/shared';
import { Button } from '../../ui/Button.tsx';
import { isRangeValid } from './activity-filters.ts';
import { DateFilter, dateText } from './DateFilter.tsx';
import { TypeFilter } from './TypeFilter.tsx';

interface DateDraft {
  url: string;
  from?: string | undefined;
  to?: string | undefined;
  hasRangeError: boolean;
}

export interface FilterValues {
  types: string[];
  // Inclusive local dates as yyyy-mm-dd. Null means no limit on that side.
  from: string | null;
  to: string | null;
}

type ActivityFilterBarProps = {
  filters: FilterValues;
  // The query string the filters were read from. A typed date is dropped when it changes.
  urlKey: string;
  availableTypes: string[];
  onChange: (patch: Partial<FilterValues>) => void;
  onReset: () => void;
};

const RANGE_ERROR_ID = 'range-error';
const RANGE_ERROR_TEXT = 'To must be on or after From.';

// The reset button, the type dropdown with its chips, and the From and To dates.
// The activities page and the charts page share it.
export function ActivityFilterBar({
  filters,
  urlKey,
  availableTypes,
  onChange,
  onReset,
}: ActivityFilterBarProps) {
  // What the user typed into the date fields, kept only while the URL is the one it was typed against.
  // That way Back, Reset and the calendar replace it without an effect.
  const [draft, setDraft] = useState<DateDraft | null>(null);
  const current = draft?.url === urlKey ? draft : null;
  const fromText = current?.from ?? dateText(filters.from);
  const toText = current?.to ?? dateText(filters.to);
  const hasRangeError = current?.hasRangeError ?? false;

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
    onChange({ [side]: date });
  };

  return (
    <>
      <div className="filter-bar">
        <div className="filter-field">
          <Button onClick={onReset}>Reset filters</Button>
        </div>
        <TypeFilter
          available={availableTypes}
          selected={filters.types}
          onChange={(selected) => onChange({ types: selected })}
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
          onPick={(date) => onChange({ from: date })}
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
          onPick={(date) => onChange({ to: date })}
        />
        {hasRangeError && (
          <p className="filter-error" id={RANGE_ERROR_ID} role="alert">
            {RANGE_ERROR_TEXT}
          </p>
        )}
      </div>
    </>
  );
}
