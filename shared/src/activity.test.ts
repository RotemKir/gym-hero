import { describe, expect, it } from 'vitest';
import {
  activeCalories,
  activityQuerySchema,
  activityTypeLabel,
  defaultDateRange,
  effectLabel,
  formatActivityDuration,
  formatZoneTime,
  fromIsoDate,
  formatIsoDate,
  formatLocalDateTime,
  parseDisplayDate,
  zoneShares,
} from './activity.ts';

describe('activityQuerySchema', () => {
  it('applies the defaults', () => {
    expect(activityQuerySchema.parse({})).toEqual({ types: [], limit: 10, offset: 0 });
  });

  it('accepts one type or many', () => {
    expect(activityQuerySchema.parse({ types: 'running' }).types).toEqual(['running']);
    expect(activityQuerySchema.parse({ types: ['running', 'yoga'] }).types).toEqual([
      'running',
      'yoga',
    ]);
  });

  it('accepts inclusive dates where to equals from', () => {
    expect(activityQuerySchema.safeParse({ from: '2026-10-01', to: '2026-10-01' }).success).toBe(
      true,
    );
  });

  it('rejects to before from', () => {
    expect(activityQuerySchema.safeParse({ from: '2026-10-02', to: '2026-10-01' }).success).toBe(
      false,
    );
  });

  it('accepts a single open end', () => {
    expect(activityQuerySchema.safeParse({ to: '2026-10-01' }).success).toBe(true);
    expect(activityQuerySchema.safeParse({ from: '2026-10-01' }).success).toBe(true);
  });

  it.each([
    ['a malformed date', { from: '1/10/2026' }],
    ['a month above 12', { from: '2026-13-01' }],
    ['a day that does not exist', { to: '2026-02-30' }],
    ['a zero limit', { limit: '0' }],
    ['a limit above 200', { limit: '201' }],
    ['a negative offset', { offset: '-1' }],
    ['a fractional offset', { offset: '1.5' }],
  ])('rejects %s', (_label, query) => {
    expect(activityQuerySchema.safeParse(query).success).toBe(false);
  });
});

describe('activeCalories', () => {
  it('subtracts the resting calories from the total', () => {
    expect(activeCalories(497, 83)).toBe(414);
  });

  it('is zero when the activity burned only resting calories', () => {
    expect(activeCalories(83, 83)).toBe(0);
  });

  it.each([
    ['total calories are missing', null, 83],
    ['resting calories are missing', 497, null],
    ['both are missing', null, null],
    ['the result would be negative', 50, 83],
  ])('is null when %s', (_label, calories, bmr) => {
    expect(activeCalories(calories, bmr)).toBeNull();
  });
});

describe('effectLabel', () => {
  it.each([
    [0, 'No benefit'],
    [0.9, 'No benefit'],
    [1, 'Minor'],
    [2.8, 'Maintaining'],
    [3, 'Improving'],
    [4.9, 'Highly improving'],
    [5, 'Overreaching'],
  ])('maps %s to %s', (value, label) => {
    expect(effectLabel(value)).toBe(label);
  });

  it('returns null for a missing value', () => {
    expect(effectLabel(null)).toBeNull();
  });

  it('returns null for a value that is not a number', () => {
    expect(effectLabel(Number.NaN)).toBeNull();
  });

  it('clamps values outside the scale', () => {
    expect(effectLabel(7)).toBe('Overreaching');
    expect(effectLabel(-1)).toBe('No benefit');
  });
});

describe('activityTypeLabel', () => {
  it('turns a type key into readable words', () => {
    expect(activityTypeLabel('strength_training')).toBe('Strength training');
    expect(activityTypeLabel('running')).toBe('Running');
  });
});

describe('zoneShares', () => {
  it('gives each zone its percent of the total', () => {
    expect(zoneShares([250, 1292, 1445, 648, 99])).toEqual([7, 35, 39, 17, 3]);
  });

  it('is all zeros when nothing was recorded', () => {
    expect(zoneShares([0, 0, 0, 0, 0])).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('formatActivityDuration', () => {
  it.each([
    [3734, '1:02:14'],
    [2469, '0:41:09'],
    [0, '0:00:00'],
    [36000, '10:00:00'],
  ])('formats %s seconds as %s', (seconds, text) => {
    expect(formatActivityDuration(seconds)).toBe(text);
  });
});

describe('formatZoneTime', () => {
  it.each([
    [330, '5:30'],
    [937, '15:37'],
    [45, '0:45'],
    [0, '0:00'],
    [600, '10:00'],
    [3734, '1:02:14'],
  ])('formats %s seconds as %s', (seconds, text) => {
    expect(formatZoneTime(seconds)).toBe(text);
  });
});

describe('formatLocalDateTime', () => {
  it('formats as dd/mm/yyyy with a 24-hour time and no seconds', () => {
    expect(formatLocalDateTime('2026-10-29T19:00:59')).toBe('29/10/2026 19:00');
  });
});

describe('fromIsoDate', () => {
  it('reads a local date at midnight', () => {
    const date = fromIsoDate('2026-11-07');
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([
      2026, 10, 7, 0,
    ]);
  });
});

describe('formatIsoDate', () => {
  it('formats as dd/mm/yyyy', () => {
    expect(formatIsoDate('2026-01-05')).toBe('05/01/2026');
  });
});

describe('defaultDateRange', () => {
  it('spans the 30 days up to today', () => {
    expect(defaultDateRange(new Date(2026, 10, 7, 23, 59))).toEqual({
      from: '2026-10-08',
      to: '2026-11-07',
    });
  });

  it('crosses a year boundary', () => {
    expect(defaultDateRange(new Date(2026, 0, 10))).toEqual({
      from: '2025-12-11',
      to: '2026-01-10',
    });
  });
});

describe('parseDisplayDate', () => {
  it('reads dd/mm/yyyy', () => {
    expect(parseDisplayDate('07/11/2026')).toBe('2026-11-07');
  });

  it('accepts a leap day only in a leap year', () => {
    expect(parseDisplayDate('29/02/2028')).toBe('2028-02-29');
    expect(parseDisplayDate('29/02/2027')).toBeNull();
  });

  it.each(['', '7/11/2026', '31/04/2026', '2026-11-07', '07/13/2026', 'aa/bb/cccc'])(
    'rejects %j',
    (text) => {
      expect(parseDisplayDate(text)).toBeNull();
    },
  );
});
