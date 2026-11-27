import { describe, expect, it } from 'vitest';
import {
  DEFAULT_METRICS,
  activityMetricsQuerySchema,
  activityMetricsResponseSchema,
  axisTicks,
  changeFromPrevious,
  formatMetricValue,
  isMetricId,
  lineRuns,
  localTimeMs,
  metricValue,
  scaleSeries,
  timeDomain,
  timeFraction,
  type ActivityMetricItem,
} from './chart.ts';

const item = (overrides: Partial<ActivityMetricItem> = {}): ActivityMetricItem => ({
  id: '00000000-0000-4000-8000-000000000001',
  type: 'running',
  startLocal: '2026-10-29T19:00:59',
  durationS: 3574,
  calories: 497,
  activeCalories: 414,
  avgHr: 139,
  maxHr: 179,
  sweatLossMl: 917,
  aerobicEffect: 3.8,
  anaerobicEffect: 3,
  ...overrides,
});

describe('metric ids', () => {
  it('knows the ids and the defaults', () => {
    expect(isMetricId('avgHr')).toBe(true);
    expect(isMetricId('pace')).toBe(false);
    expect(DEFAULT_METRICS).toEqual(['duration', 'calories', 'avgHr', 'maxHr']);
  });
});

describe('metricValue', () => {
  it('reads each metric from the activity', () => {
    const a = item();
    expect([
      metricValue(a, 'duration'),
      metricValue(a, 'calories'),
      metricValue(a, 'activeCalories'),
      metricValue(a, 'avgHr'),
      metricValue(a, 'maxHr'),
      metricValue(a, 'sweatLoss'),
      metricValue(a, 'aerobicEffect'),
      metricValue(a, 'anaerobicEffect'),
    ]).toEqual([3574, 497, 414, 139, 179, 917, 3.8, 3]);
  });
});

describe('formatMetricValue', () => {
  it('formats as the details page does', () => {
    const a = item();
    expect(formatMetricValue(a, 'duration')).toBe('0:59:34');
    expect(formatMetricValue(a, 'calories')).toBe('497 kcal');
    expect(formatMetricValue(a, 'avgHr')).toBe('139 bpm');
    expect(formatMetricValue(a, 'sweatLoss')).toBe('917 ml');
    expect(formatMetricValue(a, 'aerobicEffect')).toBe('Improving');
  });

  it('shows a dash for a missing value', () => {
    expect(formatMetricValue(item({ avgHr: null }), 'avgHr')).toBe('-');
  });
});

describe('scaleSeries', () => {
  it('maps the lowest value to 0 and the highest to 1', () => {
    expect(scaleSeries([10, 20, 15])).toEqual([0, 1, 0.5]);
  });

  it('keeps a missing value null and ignores it in the range', () => {
    expect(scaleSeries([10, null, 30])).toEqual([0, null, 1]);
  });

  it('puts a single value or equal values in the middle', () => {
    expect(scaleSeries([7])).toEqual([0.5]);
    expect(scaleSeries([4, 4, 4])).toEqual([0.5, 0.5, 0.5]);
  });

  it('answers all null when nothing has a value', () => {
    expect(scaleSeries([null, null])).toEqual([null, null]);
  });
});

describe('lineRuns', () => {
  it('splits the points at a missing value', () => {
    expect(lineRuns([1, 2, null, 3, 4, 5, null, null, 6])).toEqual([[1, 2], [3, 4, 5], [6]]);
  });

  it('answers no run for no value', () => {
    expect(lineRuns([null, null])).toEqual([]);
    expect(lineRuns([])).toEqual([]);
  });
});

describe('time axis', () => {
  const day = (iso: string) => localTimeMs(`${iso}T10:00:00`);

  it('reads the wall-clock time without a zone', () => {
    expect(localTimeMs('2026-10-29T19:00:59')).toBe(Date.UTC(2026, 9, 29, 19, 0, 59));
  });

  it('runs from the first to the last time', () => {
    const domain = timeDomain([day('2026-10-10'), day('2026-10-30'), day('2026-10-20')]);
    expect(domain).toEqual({ start: day('2026-10-10'), end: day('2026-10-30') });
    expect(timeFraction(day('2026-10-20'), domain)).toBe(0.5);
    expect(timeFraction(day('2026-10-10'), domain)).toBe(0);
    expect(timeFraction(day('2026-10-30'), domain)).toBe(1);
  });

  it('puts a single time in the middle', () => {
    const domain = timeDomain([day('2026-10-10')]);
    expect(timeFraction(day('2026-10-10'), domain)).toBe(0.5);
  });

  it('labels evenly spaced dates as dd/mm', () => {
    const domain = timeDomain([day('2026-10-10'), day('2026-10-30')]);
    expect(axisTicks(domain, 2)).toEqual([
      { fraction: 0, label: '10/10' },
      { fraction: 0.5, label: '20/10' },
      { fraction: 1, label: '30/10' },
    ]);
  });
});

describe('changeFromPrevious', () => {
  const list = [
    item({ id: 'a', type: 'running', avgHr: 140, aerobicEffect: 3.1 }),
    item({ id: 'b', type: 'strength_training', avgHr: 100 }),
    item({ id: 'c', type: 'running', avgHr: 150, aerobicEffect: 3.9 }),
    item({ id: 'd', type: 'running', avgHr: 150, aerobicEffect: 2.5 }),
    item({ id: 'e', type: 'running', avgHr: null, aerobicEffect: 4 }),
    item({ id: 'f', type: 'running', avgHr: 120, aerobicEffect: 4.2 }),
  ];

  it('marks the first activity of a type', () => {
    expect(changeFromPrevious(list, 0, 'avgHr')).toBe('first');
    expect(changeFromPrevious(list, 1, 'avgHr')).toBe('first');
  });

  it('compares with the previous activity of the same type', () => {
    expect(changeFromPrevious(list, 2, 'avgHr')).toBe('up');
    expect(changeFromPrevious(list, 3, 'avgHr')).toBe('same');
  });

  it('has no icon when either value is missing', () => {
    expect(changeFromPrevious(list, 4, 'avgHr')).toBeNull();
    expect(changeFromPrevious(list, 5, 'avgHr')).toBeNull();
  });

  it('compares the effects by their text level', () => {
    expect(changeFromPrevious(list, 2, 'aerobicEffect')).toBe('same');
    expect(changeFromPrevious(list, 3, 'aerobicEffect')).toBe('down');
    expect(changeFromPrevious(list, 5, 'aerobicEffect')).toBe('same');
  });

  it('answers null for an index outside the list', () => {
    expect(changeFromPrevious(list, 9, 'avgHr')).toBeNull();
  });
});

describe('schemas', () => {
  it('shares the filters of the details query and rejects a reversed range', () => {
    expect(
      activityMetricsQuerySchema.safeParse({ from: '2026-10-02', to: '2026-10-01' }).success,
    ).toBe(false);
    expect(activityMetricsQuerySchema.parse({ types: 'running' }).types).toEqual(['running']);
  });

  it('accepts an item without the zones', () => {
    expect(activityMetricsResponseSchema.safeParse({ items: [item()] }).success).toBe(true);
  });
});
