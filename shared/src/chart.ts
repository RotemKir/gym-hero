import { z } from 'zod';
import {
  activityDetailQuerySchema,
  activityDetailSchema,
  effectLabel,
  effectLevel,
  formatActivityDuration,
} from './activity.ts';

// The order of the picker, which fills rows of four. It is also the order of the tooltip rows.
export const METRIC_IDS = [
  'duration',
  'calories',
  'avgHr',
  'aerobicEffect',
  'sweatLoss',
  'activeCalories',
  'maxHr',
  'anaerobicEffect',
] as const;

export type MetricId = (typeof METRIC_IDS)[number];

// The first block of the list that the user chose.
export const DEFAULT_METRICS: readonly MetricId[] = ['duration', 'calories', 'avgHr', 'maxHr'];

export const METRIC_LABELS: Record<MetricId, string> = {
  duration: 'Duration',
  calories: 'Calories',
  activeCalories: 'Active calories',
  avgHr: 'Average heart rate',
  maxHr: 'Maximum heart rate',
  sweatLoss: 'Sweat loss',
  aerobicEffect: 'Aerobic effect',
  anaerobicEffect: 'Anaerobic effect',
};

export function isMetricId(value: string): value is MetricId {
  return (METRIC_IDS as readonly string[]).includes(value);
}

// The chart needs the numeric values only, so the heart rate zones are left out.
export const activityMetricItemSchema = activityDetailSchema.omit({ hrZonesS: true });

export type ActivityMetricItem = z.infer<typeof activityMetricItemSchema>;

export const activityMetricsResponseSchema = z.object({
  // Oldest first, with no paging.
  items: z.array(activityMetricItemSchema),
});

export type ActivityMetricsResponse = z.infer<typeof activityMetricsResponseSchema>;

// Query of GET /api/activities/metrics. The filters are those of the grid, without the paging.
export const activityMetricsQuerySchema = activityDetailQuerySchema;

// The value to plot, or null when the activity has none.
export function metricValue(item: ActivityMetricItem, id: MetricId): number | null {
  switch (id) {
    case 'duration':
      return item.durationS;
    case 'calories':
      return item.calories;
    case 'activeCalories':
      return item.activeCalories;
    case 'avgHr':
      return item.avgHr;
    case 'maxHr':
      return item.maxHr;
    case 'sweatLoss':
      return item.sweatLossMl;
    case 'aerobicEffect':
      return item.aerobicEffect;
    default:
      return item.anaerobicEffect;
  }
}

// Each line fills the chart height, so the lowest value is 0 and the highest is 1.
// A missing value stays null. A single value, or equal values, sit in the middle.
export function scaleSeries(values: readonly (number | null)[]): (number | null)[] {
  const present = values.filter((value): value is number => value !== null);
  const low = Math.min(...present);
  const high = Math.max(...present);
  return values.map((value) =>
    value === null ? null : high === low ? 0.5 : (value - low) / (high - low),
  );
}

// The line breaks at a missing value, so it is drawn as runs of consecutive points.
// A run of one point has no line, and its marker is drawn on its own.
export function lineRuns<T>(points: readonly (T | null)[]): T[][] {
  const runs: T[][] = [];
  let current: T[] = [];
  for (const point of points) {
    if (point === null) {
      if (current.length > 0) {
        runs.push(current);
      }
      current = [];
    } else {
      current.push(point);
    }
  }
  if (current.length > 0) {
    runs.push(current);
  }
  return runs;
}

const HALF_DAY_MS = 12 * 60 * 60 * 1000;

// Garmin's wall-clock start as milliseconds, read as UTC so the zone of the browser never shifts it.
export function localTimeMs(startLocal: string): number {
  return Date.parse(`${startLocal}Z`);
}

export interface TimeDomain {
  start: number;
  end: number;
}

// The x axis runs from the first to the last activity. A single time gets half a day on each side,
// so its activity sits in the middle.
export function timeDomain(times: readonly number[]): TimeDomain {
  const start = Math.min(...times);
  const end = Math.max(...times);
  return start === end ? { start: start - HALF_DAY_MS, end: end + HALF_DAY_MS } : { start, end };
}

// 0 at the start of the domain and 1 at its end.
export function timeFraction(time: number, domain: TimeDomain): number {
  return (time - domain.start) / (domain.end - domain.start);
}

const pad = (value: number) => String(value).padStart(2, '0');

// dd/mm of a time made by localTimeMs.
export function axisDateLabel(time: number): string {
  const date = new Date(time);
  return `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}`;
}

export interface AxisTick {
  fraction: number;
  label: string;
}

// Evenly spaced dates, from the start of the domain to its end.
export function axisTicks(domain: TimeDomain, intervals: number): AxisTick[] {
  return Array.from({ length: intervals + 1 }, (_, index) => {
    const fraction = index / intervals;
    return {
      fraction,
      label: axisDateLabel(domain.start + (domain.end - domain.start) * fraction),
    };
  });
}

// `first` is an activity with no earlier one of its type. It shows the same icon as `same`.
export type Change = 'up' | 'down' | 'same' | 'first';

// The effects compare by their text level, because that is what the readout shows.
function comparable(id: MetricId, value: number): number {
  return id === 'aerobicEffect' || id === 'anaerobicEffect' ? effectLevel(value) : value;
}

// Compares an activity with the previous one of the same type in the list, which is oldest first.
// Null when either value is missing. `first` when there is no earlier activity of the type.
export function changeFromPrevious(
  items: readonly ActivityMetricItem[],
  index: number,
  id: MetricId,
): Change | null {
  const current = items[index];
  if (!current) {
    return null;
  }
  const value = metricValue(current, id);
  const previous = items.slice(0, index).findLast((item) => item.type === current.type);
  if (value === null) {
    return null;
  }
  if (!previous) {
    return 'first';
  }
  const before = metricValue(previous, id);
  if (before === null) {
    return null;
  }
  const difference = comparable(id, value) - comparable(id, before);
  return difference > 0 ? 'up' : difference < 0 ? 'down' : 'same';
}

const DASH = '-';

// The value as the details page shows it. A missing value is a dash.
export function formatMetricValue(item: ActivityMetricItem, id: MetricId): string {
  const value = metricValue(item, id);
  if (value === null) {
    return DASH;
  }
  switch (id) {
    case 'duration':
      return formatActivityDuration(value);
    case 'avgHr':
    case 'maxHr':
      return `${value} bpm`;
    case 'sweatLoss':
      return `${value} ml`;
    case 'calories':
    case 'activeCalories':
      return `${value} kcal`;
    case 'aerobicEffect':
    case 'anaerobicEffect':
      return effectLabel(value) ?? DASH;
    default:
      return String(value);
  }
}
