import {
  axisTicks,
  lineRuns,
  localTimeMs,
  metricValue,
  scaleSeries,
  timeDomain,
  timeFraction,
  type ActivityMetricItem,
  type MetricId,
} from '@gym-hero/shared';

export interface ChartSize {
  width: number;
  height: number;
}

// Room around the plot for the High and Low labels and for the dates.
const MARGIN = { left: 56, right: 18, top: 14, bottom: 36 };
// Keeps the first and last markers off the edges of the plot.
const INSET = 16;
// A line never touches the top or the bottom of the plot.
const Y_PAD = 0.06;
const TICK_SPACING = 120;
const MIN_WIDTH = 280;
const MIN_HEIGHT = 200;

export interface Point {
  x: number;
  y: number;
}

export interface SeriesGeometry {
  id: MetricId;
  // One entry per activity, null for a missing value.
  points: (Point | null)[];
  // The line is drawn per run, because a missing value breaks it.
  runs: Point[][];
}

export interface ChartGeometry {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  // x of each activity.
  xs: number[];
  series: SeriesGeometry[];
  ticks: { x: number; label: string }[];
}

export function buildGeometry(
  items: readonly ActivityMetricItem[],
  metrics: readonly MetricId[],
  size: ChartSize,
): ChartGeometry {
  const width = Math.max(MIN_WIDTH, size.width);
  const height = Math.max(MIN_HEIGHT, size.height);
  const left = MARGIN.left;
  const right = width - MARGIN.right;
  const top = MARGIN.top;
  const bottom = height - MARGIN.bottom;
  const plotWidth = right - left - 2 * INSET;
  const plotHeight = bottom - top;

  const times = items.map((item) => localTimeMs(item.startLocal));
  const domain = timeDomain(times);
  const xAt = (fraction: number) => left + INSET + fraction * plotWidth;
  const xs = times.map((time) => xAt(timeFraction(time, domain)));
  const yAt = (scaled: number) => bottom - (Y_PAD + (1 - 2 * Y_PAD) * scaled) * plotHeight;

  const series = metrics.map((id) => {
    const scaled = scaleSeries(items.map((item) => metricValue(item, id)));
    const points = scaled.map((value, index) =>
      value === null ? null : { x: xs[index] ?? 0, y: yAt(value) },
    );
    return { id, points, runs: lineRuns(points) };
  });

  const intervals = Math.max(2, Math.min(6, Math.floor((right - left) / TICK_SPACING)));
  const ticks = axisTicks(domain, intervals).map((tick) => ({
    x: xAt(tick.fraction),
    label: tick.label,
  }));
  return { width, height, left, right, top, bottom, xs, series, ticks };
}

// The index of the activity closest to x. Null for an empty list.
export function nearestIndex(xs: readonly number[], x: number): number | null {
  let best: number | null = null;
  xs.forEach((candidate, index) => {
    const current = best === null ? undefined : xs[best];
    if (current === undefined || Math.abs(candidate - x) < Math.abs(current - x)) {
      best = index;
    }
  });
  return best;
}

// The tooltip flips to the left of the cursor past 55% of the width.
export function tooltipSide(x: number, width: number): 'left' | 'right' {
  return x > width * 0.55 ? 'left' : 'right';
}

export const CURSOR_KEYS = ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape'];

// Where a key moves the cursor. Null clears it. With no cursor yet, the arrows start from the
// newest activity. Any other key leaves the cursor where it is.
export function cursorAfterKey(key: string, cursor: number | null, count: number): number | null {
  const last = count - 1;
  switch (key) {
    case 'ArrowLeft':
      return cursor === null ? last : Math.max(0, cursor - 1);
    case 'ArrowRight':
      return cursor === null ? last : Math.min(last, cursor + 1);
    case 'Home':
      return 0;
    case 'End':
      return last;
    case 'Escape':
      return null;
    default:
      return cursor;
  }
}
