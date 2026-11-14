import { describe, expect, it } from 'vitest';
import { METRIC_IDS } from '@gym-hero/shared';
import { METRIC_STYLE, markerPath, type MarkerShape } from './metric-style.ts';

describe('METRIC_STYLE', () => {
  it('gives every metric its own colour and its own shape', () => {
    const styles = METRIC_IDS.map((id) => METRIC_STYLE[id]);
    expect(new Set(styles.map((style) => style.color)).size).toBe(METRIC_IDS.length);
    expect(new Set(styles.map((style) => style.shape)).size).toBe(METRIC_IDS.length);
  });

  it('uses only role tokens for colour', () => {
    for (const id of METRIC_IDS) {
      expect(METRIC_STYLE[id].color).toMatch(/^var\(--metric-[a-z-]+-color\)$/);
    }
  });
});

describe('markerPath', () => {
  const shapes: MarkerShape[] = [
    'circle',
    'square',
    'diamond',
    'triangle-up',
    'triangle-down',
    'plus',
    'cross',
    'hexagon',
  ];

  it('draws a closed outline for every shape', () => {
    for (const shape of shapes) {
      const { d } = markerPath(shape, 10, 20, 4.5);
      expect(d.startsWith('M')).toBe(true);
      expect(d.endsWith('z')).toBe(true);
    }
  });

  it('turns only the cross', () => {
    expect(markerPath('cross', 0, 0, 4).rotate).toBe(45);
    expect(markerPath('plus', 0, 0, 4).rotate).toBe(0);
    expect(markerPath('plus', 0, 0, 4).d).toBe(markerPath('cross', 0, 0, 4).d);
  });

  it('centres a square on the point', () => {
    expect(markerPath('square', 10, 20, 4).d).toBe('M6 16h8v8h-8z');
  });
});
