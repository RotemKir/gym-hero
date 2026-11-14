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

export interface ActivityPage {
  rows: ActivityRow[];
  total: number;
}

export interface Neighbours {
  // The nearest newer activity that matches the filters.
  previousId: string | null;
  // The nearest older activity that matches the filters.
  nextId: string | null;
}

export interface ActivityStore {
  list(filter: ActivityFilter): Promise<ActivityPage>;
  types(): Promise<string[]>;
  // Every match of the filters, oldest first, with no paging.
  metrics(match: ActivityMatch): Promise<ActivityRow[]>;
  find(id: string): Promise<ActivityRow | null>;
  // The grid order is start time then id, both descending. The open activity need not match the filters.
  neighbours(
    current: Pick<ActivityRow, 'startAt' | 'id'>,
    match: ActivityMatch,
  ): Promise<Neighbours>;
}
