import { useEffect, type RefObject } from 'react';

// Closes a popup on a press outside its container or on Escape. onEscape runs after an Escape close,
// for example to put focus back on the control that opened the popup.
export function useDismiss(
  ref: RefObject<HTMLElement | null>,
  isOpen: boolean,
  close: () => void,
  onEscape?: () => void,
) {
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const onPress = (event: MouseEvent) => {
      if (ref.current && event.target instanceof Node && !ref.current.contains(event.target)) {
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
  }, [ref, isOpen, close, onEscape]);
}
