import { describe, expect, it } from 'vitest';
import { stepIndex } from './use-menu-keyboard.ts';

describe('stepIndex', () => {
  it('moves down and up by one', () => {
    expect(stepIndex(4, 1, 1)).toBe(2);
    expect(stepIndex(4, 2, -1)).toBe(1);
  });

  it('wraps round at both ends', () => {
    expect(stepIndex(4, 3, 1)).toBe(0);
    expect(stepIndex(4, 0, -1)).toBe(3);
  });

  it('starts at the first on ArrowDown and the last on ArrowUp when nothing has focus', () => {
    expect(stepIndex(4, -1, 1)).toBe(0);
    expect(stepIndex(4, -1, -1)).toBe(3);
  });

  it('has no index in an empty list', () => {
    expect(stepIndex(0, -1, 1)).toBeNull();
  });
});
