import { useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from 'react';
import {
  METRIC_LABELS,
  activityTypeLabel,
  changeFromPrevious,
  formatLocalDateTime,
  formatMetricValue,
  type ActivityMetricItem,
  type Change,
  type MetricId,
} from '@gym-hero/shared';
import { Panel } from '../../ui/Panel.tsx';
import {
  CURSOR_KEYS,
  buildGeometry,
  cursorAfterKey,
  nearestIndex,
  tooltipSide,
  type ChartGeometry,
} from './chart-geometry.ts';
import { Marker, MetricKey } from './MetricKey.tsx';
import { METRIC_STYLE } from './metric-style.ts';
import { useElementSize } from './use-element-size.ts';

const MARKER_RADIUS = 4.5;
const CURSOR_MARKER_RADIUS = 6.5;
const TOOLTIP_GAP = 14;

// A pixel triangle for a higher or lower value, and a bar for the same.
const CHANGE_PATH: Record<Change, string> = {
  up: 'M3 0h1v1H3zM2 1h3v1H2zM1 2h5v1H1zM0 3h7v1H0z',
  down: 'M0 0h7v1H0zM1 1h5v1H1zM2 2h3v1H2zM3 3h1v1H3z',
  same: 'M0 1h7v2H0z',
  first: 'M0 1h7v2H0z',
};

const CHANGE_LABEL: Record<Change, (type: string) => string> = {
  up: (type) => `Higher than the previous ${type}`,
  down: (type) => `Lower than the previous ${type}`,
  same: (type) => `Same as the previous ${type}`,
  first: (type) => `First ${type} in this range`,
};

function ChangeIcon({ change, type }: { change: Change | null; type: string }) {
  if (change === null) {
    return <span className="tip-change-slot" />;
  }
  return (
    <span className="tip-change-slot">
      <svg
        className={`tip-change tip-change-${change === 'first' ? 'same' : change}`}
        width="14"
        height="8"
        viewBox="0 0 7 4"
        role="img"
        aria-label={CHANGE_LABEL[change](activityTypeLabel(type).toLowerCase())}
      >
        <path d={CHANGE_PATH[change]} />
      </svg>
    </span>
  );
}

type TooltipProps = {
  items: readonly ActivityMetricItem[];
  metrics: readonly MetricId[];
  index: number;
  geometry: ChartGeometry;
};

function Tooltip({ items, metrics, index, geometry }: TooltipProps) {
  const item = items[index];
  const x = geometry.xs[index];
  if (!item || x === undefined) {
    return null;
  }
  const side =
    tooltipSide(x, geometry.width) === 'left'
      ? { right: geometry.width - x + TOOLTIP_GAP }
      : { left: x + TOOLTIP_GAP };
  return (
    <div className="chart-tip" style={side}>
      <Panel as="div">
        <div className="tip-head">
          <span className="tip-date">{formatLocalDateTime(item.startLocal)}</span>
          <span className="tip-type">{activityTypeLabel(item.type)}</span>
        </div>
        <ul className="tip-table">
          {metrics.map((id) => (
            <li key={id}>
              <MetricKey id={id} />
              <span className="tip-name">{METRIC_LABELS[id]}</span>
              <span className="tip-value">{formatMetricValue(item, id)}</span>
              <ChangeIcon change={changeFromPrevious(items, index, id)} type={item.type} />
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

// What a screen reader hears when the cursor moves.
function spokenReadout(item: ActivityMetricItem, metrics: readonly MetricId[]): string {
  const values = metrics.map((id) => `${METRIC_LABELS[id]} ${formatMetricValue(item, id)}`);
  return `${formatLocalDateTime(item.startLocal)}, ${activityTypeLabel(item.type)}. ${values.join(', ')}.`;
}

type MetricChartProps = {
  items: readonly ActivityMetricItem[];
  metrics: readonly MetricId[];
};

// One line per metric over the activities, oldest first. The page remounts it when the filters change.
export function MetricChart({ items, metrics }: MetricChartProps) {
  const { ref, size } = useElementSize<HTMLDivElement>();
  const [cursor, setCursor] = useState<number | null>(null);
  const geometry = buildGeometry(items, metrics, size);
  const active = cursor !== null && cursor < items.length ? cursor : null;
  const activeItem = active === null ? undefined : items[active];
  const hasSize = size.width > 0;

  const moveTo = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setCursor(nearestIndex(geometry.xs, event.clientX - box.left));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (CURSOR_KEYS.includes(event.key)) {
      event.preventDefault();
      setCursor(cursorAfterKey(event.key, active, items.length));
    }
  };

  const onFocus = () => setCursor((current) => current ?? items.length - 1);
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setCursor(null);
    }
  };

  return (
    <>
      <div
        ref={ref}
        className="chart-box"
        tabIndex={0}
        role="group"
        aria-label={`Metric chart of ${items.length} activities. Use the left and right arrow keys to read each activity.`}
        onPointerMove={moveTo}
        onPointerDown={moveTo}
        onPointerLeave={(event) => {
          if (document.activeElement !== event.currentTarget) {
            setCursor(null);
          }
        }}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
      >
        {hasSize && (
          <svg
            className="chart-svg"
            viewBox={`0 0 ${geometry.width} ${geometry.height}`}
            width={geometry.width}
            height={geometry.height}
            aria-hidden="true"
          >
            {[0.25, 0.5, 0.75, 1].map((share) => {
              const y = geometry.bottom - (geometry.bottom - geometry.top) * share;
              return (
                <line
                  className="chart-grid"
                  key={share}
                  x1={geometry.left}
                  x2={geometry.right}
                  y1={y}
                  y2={y}
                />
              );
            })}
            <line
              className="chart-base"
              x1={geometry.left}
              x2={geometry.right}
              y1={geometry.bottom}
              y2={geometry.bottom}
            />
            <text x={geometry.left - 8} y={geometry.top + 14} textAnchor="end">
              High
            </text>
            <text x={geometry.left - 8} y={geometry.bottom - 4} textAnchor="end">
              Low
            </text>
            {geometry.ticks.map((tick) => (
              <text
                key={tick.label + tick.x}
                x={tick.x}
                y={geometry.height - 10}
                textAnchor="middle"
              >
                {tick.label}
              </text>
            ))}
            {geometry.series.map((series) =>
              series.runs
                .filter((run) => run.length > 1)
                .map((run, runIndex) => (
                  <path
                    className="chart-line"
                    key={`${series.id}-${runIndex}`}
                    d={run
                      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                      .join('')}
                    style={{ stroke: METRIC_STYLE[series.id].color }}
                  />
                )),
            )}
            {geometry.series.map((series) =>
              series.points.map((point, index) =>
                point ? (
                  <Marker
                    key={`${series.id}-${index}`}
                    id={series.id}
                    x={point.x}
                    y={point.y}
                    radius={MARKER_RADIUS}
                  />
                ) : null,
              ),
            )}
            {active !== null && geometry.xs[active] !== undefined && (
              <g>
                <line
                  className="chart-cursor"
                  x1={geometry.xs[active]}
                  x2={geometry.xs[active]}
                  y1={geometry.top}
                  y2={geometry.bottom}
                />
                {geometry.series.map((series) => {
                  const point = series.points[active];
                  return point ? (
                    <Marker
                      key={series.id}
                      id={series.id}
                      x={point.x}
                      y={point.y}
                      radius={CURSOR_MARKER_RADIUS}
                    />
                  ) : null;
                })}
              </g>
            )}
          </svg>
        )}
        {hasSize && active !== null && (
          <Tooltip items={items} metrics={metrics} index={active} geometry={geometry} />
        )}
      </div>
      <div className="visually-hidden" aria-live="polite">
        {activeItem ? spokenReadout(activeItem, metrics) : ''}
      </div>
    </>
  );
}
