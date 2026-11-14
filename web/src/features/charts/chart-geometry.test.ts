import { describe, expect, it } from 'vitest';
import type { ActivityMetricItem } from '@gym-hero/shared';
import { buildGeometry, cursorAfterKey, nearestIndex, tooltipSide } from './chart-geometry.ts';

const item = (
  startLocal: string,
  overrides: Partial<ActivityMetricItem> = {},
): ActivityMetricItem => ({
  id: startLocal,
  type: 'running',
  startLocal,
  durationS: 1000,
  calories: 100,
  activeCalories: 80,
  avgHr: 120,
  maxHr: 150,
  sweatLossMl: null,
  aerobicEffect: null,
  anaerobicEffect: null,
  ...overrides,
});

const size = { width: 600, height: 300 };

describe('buildGeometry', () => {
  const items = [
    item('2026-10-01T10:00:00', { calories: 100 }),
    item('2026-10-11T10:00:00', { calories: null }),
    item('2026-10-21T10:00:00', { calories: 300 }),
  ];
  const geometry = buildGeometry(items, ['calories'], size);

  it('spaces the activities by time with an inset at each end', () => {
    expect(geometry.xs[0]).toBe(56 + 16);
    expect(geometry.xs[2]).toBe(600 - 18 - 16);
    expect(geometry.xs[1]).toBeCloseTo((72 + 566) / 2);
  });

  it('fills the height with the lowest value at the bottom', () => {
    const [low, , high] = geometry.series[0]?.points ?? [];
    expect(low?.y).toBeGreaterThan(high?.y ?? 0);
    expect(low?.y).toBeLessThan(geometry.bottom);
    expect(high?.y).toBeGreaterThan(geometry.top);
  });

  it('leaves a gap for a missing value', () => {
    expect(geometry.series[0]?.points[1]).toBeNull();
    expect(geometry.series[0]?.runs.map((run) => run.length)).toEqual([1, 1]);
  });

  it('puts a single activity in the middle and a flat line halfway up', () => {
    const single = buildGeometry([item('2026-10-01T10:00:00')], ['calories'], size);
    expect(single.xs[0]).toBeCloseTo((56 + 16 + 600 - 18 - 16) / 2);
    const point = single.series[0]?.points[0];
    expect(point?.y).toBeCloseTo((single.top + single.bottom) / 2);
  });

  it('draws the dates as dd/mm, evenly spaced', () => {
    expect(geometry.ticks[0]).toEqual({ x: 72, label: '01/10' });
    expect(geometry.ticks.at(-1)?.label).toBe('21/10');
    expect(geometry.ticks.length).toBe(5);
  });

  it('keeps a minimum size', () => {
    const small = buildGeometry(items, ['calories'], { width: 10, height: 10 });
    expect(small.width).toBe(280);
    expect(small.height).toBe(200);
  });
});

describe('nearestIndex', () => {
  it('picks the closest x', () => {
    expect(nearestIndex([10, 50, 90], 60)).toBe(1);
    expect(nearestIndex([10, 50, 90], 1000)).toBe(2);
    expect(nearestIndex([10, 50, 90], -5)).toBe(0);
  });

  it('answers null for no activity', () => {
    expect(nearestIndex([], 5)).toBeNull();
  });
});

describe('tooltipSide', () => {
  it('flips to the left past 55% of the width', () => {
    expect(tooltipSide(300, 600)).toBe('right');
    expect(tooltipSide(331, 600)).toBe('left');
  });
});

describe('cursorAfterKey', () => {
  it('starts from the newest activity', () => {
    expect(cursorAfterKey('ArrowLeft', null, 5)).toBe(4);
    expect(cursorAfterKey('ArrowRight', null, 5)).toBe(4);
  });

  it('moves one step and stops at the ends', () => {
    expect(cursorAfterKey('ArrowLeft', 2, 5)).toBe(1);
    expect(cursorAfterKey('ArrowLeft', 0, 5)).toBe(0);
    expect(cursorAfterKey('ArrowRight', 2, 5)).toBe(3);
    expect(cursorAfterKey('ArrowRight', 4, 5)).toBe(4);
  });

  it('jumps to the first and last and clears with Escape', () => {
    expect(cursorAfterKey('Home', 3, 5)).toBe(0);
    expect(cursorAfterKey('End', 1, 5)).toBe(4);
    expect(cursorAfterKey('Escape', 3, 5)).toBeNull();
  });

  it('ignores other keys', () => {
    expect(cursorAfterKey('a', 3, 5)).toBe(3);
  });
});
