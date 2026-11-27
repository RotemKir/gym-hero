import { useLayoutEffect, type KeyboardEvent, type RefObject } from 'react';

const ENABLED = 'button:enabled';

// The index after a step of 1 or -1 in a list that wraps round. Without a current index (-1) a
// step down gives the first one and a step up the last one. A list with nothing in it has none.
export function stepIndex(length: number, current: number, step: 1 | -1): number | null {
  if (length === 0) {
    return null;
  }
  if (current < 0) {
    return step === 1 ? 0 : length - 1;
  }
  return (current + step + length) % length;
}

// Keyboard use of a popup menu, shared by the menus of the page. When the menu is ready, focus moves
// to its checked option or else its first one. ArrowDown and ArrowUp move between the options and
// wrap round. Tab and Escape close the menu, and closeAndRefocus puts focus back on its opener.
// Put the returned handler on the menu, or on an element around it.
export function useMenuKeyboard(
  menu: RefObject<HTMLElement | null>,
  isReady: boolean,
  closeAndRefocus: () => void,
) {
  // A hidden element cannot take focus, so this waits until the menu is placed and shows.
  useLayoutEffect(() => {
    if (isReady) {
      const root = menu.current;
      (
        root?.querySelector<HTMLButtonElement>(`[aria-checked='true']:enabled`) ??
        root?.querySelector<HTMLButtonElement>(ENABLED)
      )?.focus({ preventScroll: true });
    }
  }, [menu, isReady]);

  return (event: KeyboardEvent) => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      closeAndRefocus();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
      return;
    }
    event.preventDefault();
    const enabled = [...(menu.current?.querySelectorAll<HTMLButtonElement>(ENABLED) ?? [])];
    const current = enabled.findIndex((button) => button === document.activeElement);
    const next = stepIndex(enabled.length, current, event.key === 'ArrowDown' ? 1 : -1);
    if (next !== null) {
      enabled[next]?.focus();
    }
  };
}
