import type { WorkoutItem } from '@gym-hero/shared';

// What the menu of an item may do. A set inside a superset can always move, because it can leave.
export interface MoveAvailability {
  canMoveUp: boolean;
  canMoveDown: boolean;
}

export function moveAvailability(items: readonly WorkoutItem[], id: string): MoveAvailability {
  const index = items.findIndex((item) => (item.type === 'set' ? item.set.id : item.id) === id);
  if (index < 0) {
    return { canMoveUp: true, canMoveDown: true };
  }
  return { canMoveUp: index > 0, canMoveDown: index < items.length - 1 };
}

const GAP = 4;
const MARGIN = 8;

interface Box {
  left: number;
  top: number;
  bottom: number;
}

export interface MenuPosition {
  left: number;
  top: number;
}

// The menu sits under its button, or above it when there is no room below. It stays inside the window.
export function placeMenu(
  anchor: Box,
  menu: { width: number; height: number },
  viewport: { width: number; height: number },
): MenuPosition {
  const left = Math.max(MARGIN, Math.min(anchor.left, viewport.width - menu.width - MARGIN));
  const below = anchor.bottom + GAP;
  const top = below + menu.height > viewport.height ? anchor.top - menu.height - GAP : below;
  return { left, top: Math.max(MARGIN, top) };
}
