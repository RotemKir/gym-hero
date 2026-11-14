import { describe, expect, it } from 'vitest';
import {
  defaultChartFilters,
  needsChartDefaults,
  readChartFilters,
  toMetricsApiQuery,
  toggleMetric,
  writeChartFilters,
} from './chart-filters.ts';

const today = new Date(2026, 10, 14);
const read = (query: string) => readChartFilters(new URLSearchParams(query), today);

describe('readChartFilters', () => {
  it('uses the last 30 days, all types and the default metrics for an empty URL', () => {
    expect(read('')).toEqual({
      types: [],
      from: '2026-10-15',
      to: '2026-11-14',
      metrics: ['duration', 'calories', 'avgHr', 'maxHr'],
    });
  });

  it('reads the types, dates and metrics from the URL', () => {
    const query =
      'types=running&types=yoga&from=2026-10-01&to=2026-10-31&metrics=sweatLoss&metrics=duration';
    expect(read(query)).toEqual({
      types: ['running', 'yoga'],
      from: '2026-10-01',
      to: '2026-10-31',
      metrics: ['duration', 'sweatLoss'],
    });
  });

  it('keeps an empty metrics value empty', () => {
    expect(read('from=2026-10-01&to=2026-10-31&metrics=').metrics).toEqual([]);
  });

  it('drops unknown metric ids and repeats', () => {
    expect(read('metrics=pace&metrics=maxHr&metrics=maxHr').metrics).toEqual(['maxHr']);
  });
});

describe('needsChartDefaults', () => {
  it('asks for the defaults until from, to and metrics are all in the URL', () => {
    expect(needsChartDefaults(new URLSearchParams(''))).toBe(true);
    expect(needsChartDefaults(new URLSearchParams('from=&to='))).toBe(true);
    expect(needsChartDefaults(new URLSearchParams('from=&to=&metrics='))).toBe(false);
  });
});

describe('writeChartFilters', () => {
  it('repeats types and metrics', () => {
    const filters = { ...defaultChartFilters(today), types: ['running', 'yoga'] };
    expect(writeChartFilters(filters).toString()).toBe(
      'types=running&types=yoga&from=2026-10-15&to=2026-11-14&metrics=duration&metrics=calories&metrics=avgHr&metrics=maxHr',
    );
  });

  it('writes an empty metrics value for no metric and an empty date for no limit', () => {
    expect(writeChartFilters({ types: [], from: null, to: null, metrics: [] }).toString()).toBe(
      'from=&to=&metrics=',
    );
  });

  it('round-trips through the URL', () => {
    const filters = {
      types: ['running'],
      from: '2026-10-01',
      to: null,
      metrics: ['calories' as const],
    };
    expect(readChartFilters(writeChartFilters(filters), today)).toEqual(filters);
  });
});

describe('toMetricsApiQuery', () => {
  it('sends the types and dates but not the metrics', () => {
    const filters = {
      types: ['running'],
      from: '2026-10-01',
      to: null,
      metrics: ['maxHr' as const],
    };
    expect(toMetricsApiQuery(filters)).toBe('types=running&from=2026-10-01');
  });
});

describe('toggleMetric', () => {
  it('adds a metric in the order of the picker', () => {
    expect(toggleMetric(['calories', 'maxHr'], 'duration')).toEqual([
      'duration',
      'calories',
      'maxHr',
    ]);
  });

  it('removes a ticked metric', () => {
    expect(toggleMetric(['duration', 'calories'], 'duration')).toEqual(['calories']);
  });
});
