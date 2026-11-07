import { PAGE_SIZE, defaultDateRange } from '@gym-hero/shared';

export interface ActivityFilters {
  types: string[];
  // Inclusive local dates as yyyy-mm-dd. Null means no limit on that side.
  from: string | null;
  to: string | null;
  page: number;
}

// A missing `from` or `to` takes the default. An empty one is a deliberate "no limit" and stays empty.
export function readFilters(params: URLSearchParams, today: Date): ActivityFilters {
  const defaults = defaultDateRange(today);
  const page = Number(params.get('page') ?? 1);
  return {
    types: params.getAll('types'),
    from: params.has('from') ? params.get('from') || null : defaults.from,
    to: params.has('to') ? params.get('to') || null : defaults.to,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

export function needsDefaults(params: URLSearchParams): boolean {
  return !params.has('from') || !params.has('to');
}

export function writeFilters({ types, from, to, page }: ActivityFilters): URLSearchParams {
  const params = new URLSearchParams();
  for (const type of types) {
    params.append('types', type);
  }
  params.set('from', from ?? '');
  params.set('to', to ?? '');
  if (page > 1) {
    params.set('page', String(page));
  }
  return params;
}

export function defaultFilters(today: Date): ActivityFilters {
  return { types: [], ...defaultDateRange(today), page: 1 };
}

export function isRangeValid(from: string | null, to: string | null): boolean {
  return from === null || to === null || to >= from;
}

// The query string of GET /api/activities.
export function toApiQuery({ types, from, to, page }: ActivityFilters): string {
  const params = new URLSearchParams();
  for (const type of types) {
    params.append('types', type);
  }
  if (from) {
    params.set('from', from);
  }
  if (to) {
    params.set('to', to);
  }
  params.set('limit', String(PAGE_SIZE));
  params.set('offset', String((page - 1) * PAGE_SIZE));
  return params.toString();
}

export function lastPage(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

// "Showing 1-10 of 27", or "Showing 0 of 27" for a page past the end.
export function pagerText(page: number, shown: number, total: number): string {
  if (shown === 0) {
    return `Showing 0 of ${total}`;
  }
  const first = (page - 1) * PAGE_SIZE + 1;
  return `Showing ${first}-${first + shown - 1} of ${total}`;
}

// The query string of GET /api/activities/:id, taken from the grid's query string on the details URL.
// An empty or missing date means no limit on that side.
export function toDetailApiQuery(search: URLSearchParams): string {
  const params = new URLSearchParams();
  for (const type of search.getAll('types')) {
    params.append('types', type);
  }
  for (const key of ['from', 'to']) {
    const value = search.get(key);
    if (value) {
      params.set(key, value);
    }
  }
  return params.toString();
}

// The grid's query string without the leading question mark, or an empty string.
export function detailsPath(id: string, search: URLSearchParams): string {
  const query = search.toString();
  return query ? `/activities/${id}?${query}` : `/activities/${id}`;
}

export function gridPath(search: URLSearchParams): string {
  const query = search.toString();
  return query ? `/activities?${query}` : '/activities';
}
