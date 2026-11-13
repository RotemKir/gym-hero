import { describe, expect, it } from 'vitest';
import type { WorkoutItem } from '@gym-hero/shared';
import { moveAvailability, placeMenu } from './item-menu.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const set = (n: number) => ({
  id: id(n),
  exerciseId: id(900),
  exerciseName: 'Squat',
  repetitions: null,
  durationSeconds: null,
  rounds: null,
  weightKg: null,
  weightCount: null,
});

const items: WorkoutItem[] = [
  { type: 'set', set: set(1) },
  { type: 'superset', id: id(10), rounds: null, durationSeconds: null, sets: [set(2), set(3)] },
  { type: 'set', set: set(4) },
];

describe('moveAvailability', () => {
  it('disables Move up on the first item', () => {
    expect(moveAvailability(items, id(1))).toEqual({ canMoveUp: false, canMoveDown: true });
  });

  it('disables Move down on the last item', () => {
    expect(moveAvailability(items, id(4))).toEqual({ canMoveUp: true, canMoveDown: false });
  });

  it('enables both in the middle, for a superset', () => {
    expect(moveAvailability(items, id(10))).toEqual({ canMoveUp: true, canMoveDown: true });
  });

  it('enables both for a set inside a superset, even in a one-item list', () => {
    expect(moveAvailability(items, id(2))).toEqual({ canMoveUp: true, canMoveDown: true });
    const only = items.slice(1, 2);
    expect(moveAvailability(only, id(3))).toEqual({ canMoveUp: true, canMoveDown: true });
  });

  it('disables both for the only item', () => {
    expect(moveAvailability(items.slice(0, 1), id(1))).toEqual({
      canMoveUp: false,
      canMoveDown: false,
    });
  });
});

describe('placeMenu', () => {
  const menu = { width: 240, height: 200 };
  const viewport = { width: 1000, height: 800 };

  it('opens under the button', () => {
    expect(placeMenu({ left: 100, top: 50, bottom: 86 }, menu, viewport)).toEqual({
      left: 100,
      top: 90,
    });
  });

  it('opens above the button when there is no room below', () => {
    expect(placeMenu({ left: 100, top: 700, bottom: 736 }, menu, viewport)).toEqual({
      left: 100,
      top: 496,
    });
  });

  it('stays inside the window on the right', () => {
    expect(placeMenu({ left: 900, top: 50, bottom: 86 }, menu, viewport).left).toBe(752);
  });

  it('keeps a margin on the left and the top', () => {
    expect(placeMenu({ left: 0, top: 10, bottom: 46 }, menu, { width: 1000, height: 100 })).toEqual(
      { left: 8, top: 8 },
    );
  });
});
