import { describe, expect, it } from 'vitest';
import {
  defaultFilters,
  detailsPath,
  gridPath,
  isRangeValid,
  lastPage,
  needsDefaults,
  pagerText,
  readFilters,
  toApiQuery,
  toDetailApiQuery,
  writeFilters,
} from './activity-filters.ts';

const today = new Date(2026, 10, 7);
const read = (query: string) => readFilters(new URLSearchParams(query), today);

describe('readFilters', () => {
  it('uses the last 30 days, all types and page 1 when the URL is empty', () => {
    expect(read('')).toEqual({ types: [], from: '2026-10-08', to: '2026-11-07', page: 1 });
  });

  it('reads types, dates and page from the URL', () => {
    expect(read('types=running&types=yoga&from=2026-10-01&to=2026-10-31&page=3')).toEqual({
      types: ['running', 'yoga'],
      from: '2026-10-01',
      to: '2026-10-31',
      page: 3,
    });
  });

  it('keeps an empty date empty instead of bringing the default back', () => {
    expect(read('from=&to=')).toMatchObject({ from: null, to: null });
  });

  it('defaults one side independently of the other', () => {
    expect(read('from=2026-01-01')).toMatchObject({ from: '2026-01-01', to: '2026-11-07' });
  });

  it.each(['page=0', 'page=-2', 'page=abc', 'page=1.5'])('falls back to page 1 for %s', (query) => {
    expect(read(query).page).toBe(1);
  });
});

describe('needsDefaults', () => {
  it('is true when from or to is missing', () => {
    expect(needsDefaults(new URLSearchParams(''))).toBe(true);
    expect(needsDefaults(new URLSearchParams('from=2026-01-01'))).toBe(true);
  });

  it('is false when both are present, even when empty', () => {
    expect(needsDefaults(new URLSearchParams('from=&to='))).toBe(false);
  });
});

describe('writeFilters', () => {
  it('writes every filter and leaves out page 1', () => {
    const params = writeFilters({
      types: ['running', 'yoga'],
      from: '2026-10-01',
      to: null,
      page: 1,
    });
    expect(params.toString()).toBe('types=running&types=yoga&from=2026-10-01&to=');
  });

  it('writes a later page', () => {
    expect(writeFilters({ types: [], from: null, to: null, page: 2 }).get('page')).toBe('2');
  });

  it('round-trips through readFilters', () => {
    const filters = { types: ['yoga'], from: null, to: '2026-11-01', page: 4 };
    expect(readFilters(writeFilters(filters), today)).toEqual(filters);
  });
});

describe('defaultFilters', () => {
  it('matches what an empty URL reads', () => {
    expect(defaultFilters(today)).toEqual(read(''));
  });
});

describe('isRangeValid', () => {
  it('accepts equal dates and open ends', () => {
    expect(isRangeValid('2026-10-01', '2026-10-01')).toBe(true);
    expect(isRangeValid(null, '2026-10-01')).toBe(true);
    expect(isRangeValid('2026-10-01', null)).toBe(true);
    expect(isRangeValid(null, null)).toBe(true);
  });

  it('rejects to before from', () => {
    expect(isRangeValid('2026-10-02', '2026-10-01')).toBe(false);
  });
});

describe('toApiQuery', () => {
  it('sends the page as limit and offset', () => {
    expect(toApiQuery({ types: ['yoga'], from: '2026-10-01', to: '2026-10-31', page: 3 })).toBe(
      'types=yoga&from=2026-10-01&to=2026-10-31&limit=10&offset=20',
    );
  });

  it('leaves out an empty date', () => {
    expect(toApiQuery({ types: [], from: null, to: null, page: 1 })).toBe('limit=10&offset=0');
  });
});

describe('lastPage', () => {
  it.each([
    [0, 1],
    [10, 1],
    [11, 2],
    [27, 3],
  ])('%s activities fill %s pages', (total, pages) => {
    expect(lastPage(total)).toBe(pages);
  });
});

describe('pagerText', () => {
  it('shows the range on the page', () => {
    expect(pagerText(1, 10, 27)).toBe('Showing 1-10 of 27');
    expect(pagerText(3, 7, 27)).toBe('Showing 21-27 of 27');
  });

  it('shows zero for a page with no rows', () => {
    expect(pagerText(9, 0, 27)).toBe('Showing 0 of 27');
    expect(pagerText(1, 0, 0)).toBe('Showing 0 of 0');
  });
});

describe('toDetailApiQuery', () => {
  it('keeps the types and the dates and drops the page', () => {
    const search = new URLSearchParams(
      'types=running&types=yoga&from=2026-10-01&to=2026-10-31&page=3',
    );
    expect(toDetailApiQuery(search)).toBe('types=running&types=yoga&from=2026-10-01&to=2026-10-31');
  });

  it('leaves out an empty date, which means no limit', () => {
    expect(toDetailApiQuery(new URLSearchParams('from=&to=2026-10-31'))).toBe('to=2026-10-31');
  });

  it('is empty without filters', () => {
    expect(toDetailApiQuery(new URLSearchParams())).toBe('');
  });
});

describe('detailsPath and gridPath', () => {
  const search = new URLSearchParams('types=yoga&from=2026-10-01&to=&page=2');

  it('carry the grid query string both ways', () => {
    expect(detailsPath('abc', search)).toBe(
      '/activities/abc?types=yoga&from=2026-10-01&to=&page=2',
    );
    expect(gridPath(search)).toBe('/activities?types=yoga&from=2026-10-01&to=&page=2');
  });

  it('use a bare path without a query string', () => {
    expect(detailsPath('abc', new URLSearchParams())).toBe('/activities/abc');
    expect(gridPath(new URLSearchParams())).toBe('/activities');
  });
});
