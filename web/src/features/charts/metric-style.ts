import type { MetricId } from '@gym-hero/shared';

export type MarkerShape =
  | 'circle'
  | 'square'
  | 'diamond'
  | 'triangle-up'
  | 'triangle-down'
  | 'plus'
  | 'cross'
  | 'hexagon';

// One fixed colour and one fixed marker per metric. The shape is the second cue next to the colour.
export const METRIC_STYLE: Record<MetricId, { shape: MarkerShape; color: string }> = {
  duration: { shape: 'circle', color: 'var(--metric-duration-color)' },
  calories: { shape: 'square', color: 'var(--metric-calories-color)' },
  activeCalories: { shape: 'diamond', color: 'var(--metric-active-calories-color)' },
  avgHr: { shape: 'triangle-up', color: 'var(--metric-avg-hr-color)' },
  maxHr: { shape: 'triangle-down', color: 'var(--metric-max-hr-color)' },
  sweatLoss: { shape: 'plus', color: 'var(--metric-sweat-loss-color)' },
  aerobicEffect: { shape: 'cross', color: 'var(--metric-aerobic-effect-color)' },
  anaerobicEffect: { shape: 'hexagon', color: 'var(--metric-anaerobic-effect-color)' },
};

export interface MarkerPath {
  d: string;
  // Degrees around the centre. The cross is the plus turned by 45.
  rotate: number;
}

const round = (value: number) => Number(value.toFixed(2));

// The outline of a marker of radius `r` centred on (x, y).
export function markerPath(shape: MarkerShape, x: number, y: number, r: number): MarkerPath {
  const arm = r * 0.6;
  const rest = r - arm;
  switch (shape) {
    case 'circle':
      return {
        d: `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`,
        rotate: 0,
      };
    case 'square':
      return { d: `M${x - r} ${y - r}h${2 * r}v${2 * r}h${-2 * r}z`, rotate: 0 };
    case 'diamond': {
      const reach = r * 1.3;
      return {
        d: `M${x} ${y - reach}L${x + reach} ${y}L${x} ${y + reach}L${x - reach} ${y}z`,
        rotate: 0,
      };
    }
    case 'triangle-up':
      return {
        d: `M${x} ${y - r * 1.2}L${x + r * 1.2} ${y + r}L${x - r * 1.2} ${y + r}z`,
        rotate: 0,
      };
    case 'triangle-down':
      return {
        d: `M${x} ${y + r * 1.2}L${x + r * 1.2} ${y - r}L${x - r * 1.2} ${y - r}z`,
        rotate: 0,
      };
    case 'plus':
    case 'cross':
      return {
        d: `M${x - arm} ${y - r}h${2 * arm}v${rest}h${rest}v${2 * arm}h${-rest}v${rest}h${-2 * arm}v${-rest}h${-rest}v${-2 * arm}h${rest}z`,
        rotate: shape === 'cross' ? 45 : 0,
      };
    default: {
      const corners = Array.from({ length: 6 }, (_, i) => {
        const angle = (Math.PI / 3) * i;
        const px = round(x + r * 1.15 * Math.cos(angle));
        const py = round(y + r * 1.15 * Math.sin(angle));
        return `${i === 0 ? 'M' : 'L'}${px} ${py}`;
      });
      return { d: `${corners.join('')}z`, rotate: 0 };
    }
  }
}
