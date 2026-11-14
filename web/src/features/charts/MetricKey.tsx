import type { MetricId } from '@gym-hero/shared';
import { markerPath, METRIC_STYLE } from './metric-style.ts';

type MarkerProps = { id: MetricId; x: number; y: number; radius: number };

// The marker of a metric: its fixed shape in its fixed colour, with a ring in the chart colour.
export function Marker({ id, x, y, radius }: MarkerProps) {
  const { shape, color } = METRIC_STYLE[id];
  const { d, rotate } = markerPath(shape, x, y, radius);
  return (
    <path
      className="chart-mark"
      d={d}
      style={{ fill: color }}
      {...(rotate === 0 ? {} : { transform: `rotate(${rotate} ${x} ${y})` })}
    />
  );
}

// The line key of a metric: a short line with its marker, shown next to the name.
export function MetricKey({ id }: { id: MetricId }) {
  return (
    <svg className="metric-key" width="22" height="16" viewBox="0 0 22 16" aria-hidden="true">
      <path className="metric-key-line" d="M0 8h22" style={{ stroke: METRIC_STYLE[id].color }} />
      <Marker id={id} x={11} y={8} radius={4.5} />
    </svg>
  );
}
