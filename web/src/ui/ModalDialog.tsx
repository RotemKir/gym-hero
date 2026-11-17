import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

type ModalDialogProps = {
  className: string;
  // The id of the heading inside, for the accessible name.
  labelledBy: string;
  // The element that gets focus when the dialog opens.
  focusSelector: string;
  // Called when the fade out is over and the dialog can go.
  onClosed: () => void;
  // The children start the fade out with `close`. The dialog stays until it ends.
  children: (close: () => void, isClosing: boolean) => ReactNode;
};

// Longer than the fade in the CSS, so the dialog still goes when no animation event arrives.
const FADE_FALLBACK_MS = 400;

// A modal dialog in the picker dialog style. Escape and a click on the backdrop close it.
export function ModalDialog({
  className,
  labelledBy,
  focusSelector,
  onClosed,
  children,
}: ModalDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const close = useCallback(() => setIsClosing(true), []);

  useLayoutEffect(() => {
    const element = dialog.current;
    opener.current = document.activeElement;
    element?.showModal();
    element?.querySelector<HTMLElement>(focusSelector)?.focus();
    return () => {
      element?.close();
      if (opener.current instanceof HTMLElement && opener.current.isConnected) {
        opener.current.focus();
      }
    };
  }, [focusSelector]);

  useEffect(() => {
    if (!isClosing) {
      return undefined;
    }
    const timer = setTimeout(onClosed, FADE_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [isClosing, onClosed]);

  return createPortal(
    <dialog
      ref={dialog}
      className={
        isClosing
          ? `picker-dialog ${className} picker-dialog-closing`
          : `picker-dialog ${className}`
      }
      onAnimationEnd={(event) => {
        if (isClosing && event.target === event.currentTarget) {
          onClosed();
        }
      }}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          close();
        }
      }}
    >
      {children(close, isClosing)}
    </dialog>,
    document.body,
  );
}
