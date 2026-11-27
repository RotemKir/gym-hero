import type { ActivityRow } from '../db/schema.ts';

export interface ActivityMatch {
  types: string[];
  // Inclusive local dates as yyyy-mm-dd.
  from?: string | undefined;
  to?: string | undefined;
}

export interface ActivityFilter extends ActivityMatch {
  limit: number;
  offset: number;
}

// The stored rows carry the raw Garmin JSON, which no response reads. The store returns only the
// columns each response needs.
export type ActivityListRow = Pick<ActivityRow, 'id' | 'type' | 'startLocal' | 'durationS'>;

export type ActivityMetricRow = ActivityListRow &
  Pick<
    ActivityRow,
    | 'calories'
    | 'activeCalories'
    | 'avgHr'
    | 'maxHr'
    | 'sweatLossMl'
    | 'aerobicEffect'
    | 'anaerobicEffect'
  >;

// The start time is for the neighbours, and the zones are for the detail.
export type ActivityDetailRow = ActivityMetricRow &
  Pick<ActivityRow, 'startAt' | 'hrZone1S' | 'hrZone2S' | 'hrZone3S' | 'hrZone4S' | 'hrZone5S'>;

export interface ActivityPage {
  rows: ActivityListRow[];
  total: number;
}

export interface Neighbours {
  // The nearest newer activity that matches the filters.
  previousId: string | null;
  // The nearest older activity that matches the filters.
  nextId: string | null;
}

export interface ActivityStore {
  list(userId: string, filter: ActivityFilter): Promise<ActivityPage>;
  types(userId: string): Promise<string[]>;
  // Every match of the filters, oldest first, with no paging.
  metrics(userId: string, match: ActivityMatch): Promise<ActivityMetricRow[]>;
  // Null when the activity does not exist or belongs to another user.
  find(userId: string, id: string): Promise<ActivityDetailRow | null>;
  // The grid order is start time then id, both descending. The open activity need not match the filters.
  neighbours(
    userId: string,
    current: Pick<ActivityRow, 'startAt' | 'id'>,
    match: ActivityMatch,
  ): Promise<Neighbours>;
}
