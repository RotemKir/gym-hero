import { describe, expect, it } from 'vitest';
import { nextTabIndex } from './tabs.ts';

describe('nextTabIndex', () => {
  it('moves right and left, wrapping around', () => {
    expect(nextTabIndex(0, 2, 'ArrowRight')).toBe(1);
    expect(nextTabIndex(1, 2, 'ArrowRight')).toBe(0);
    expect(nextTabIndex(0, 2, 'ArrowLeft')).toBe(1);
  });

  it('ignores other keys and a single tab', () => {
    expect(nextTabIndex(0, 2, 'Enter')).toBeNull();
    expect(nextTabIndex(0, 1, 'ArrowRight')).toBeNull();
  });
});
