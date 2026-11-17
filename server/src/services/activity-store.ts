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
  list(userId: string, filter: ActivityFilter): Promise<ActivityPage>;
  types(userId: string): Promise<string[]>;
  // Every match of the filters, oldest first, with no paging.
  metrics(userId: string, match: ActivityMatch): Promise<ActivityRow[]>;
  // Null when the activity does not exist or belongs to another user.
  find(userId: string, id: string): Promise<ActivityRow | null>;
  // The grid order is start time then id, both descending. The open activity need not match the filters.
  neighbours(
    userId: string,
    current: Pick<ActivityRow, 'startAt' | 'id'>,
    match: ActivityMatch,
  ): Promise<Neighbours>;
}
