import { useEffect, type RefObject } from 'react';

// Closes a popup on a press outside its container or on Escape. Pass several refs when the popup is
// rendered elsewhere in the page, such as in a portal. onEscape runs after an Escape close,
// for example to put focus back on the control that opened the popup.
export function useDismiss(
  refs: RefObject<HTMLElement | null> | RefObject<HTMLElement | null>[],
  isOpen: boolean,
  close: () => void,
  onEscape?: () => void,
) {
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const onPress = (event: MouseEvent) => {
      const { target } = event;
      if (target instanceof Node && ![refs].flat().some((ref) => ref.current?.contains(target))) {
        close();
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        onEscape?.();
      }
    };
    document.addEventListener('mousedown', onPress);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPress);
      document.removeEventListener('keydown', onKey);
    };
  }, [refs, isOpen, close, onEscape]);
}
