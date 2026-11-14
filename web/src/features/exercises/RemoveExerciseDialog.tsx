import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../ui/Button.tsx';
import { Panel } from '../../ui/Panel.tsx';

type RemoveExerciseDialogProps = {
  name: string;
  // Starts the removal. The popup fades out while it runs.
  onConfirm: () => void;
  // Called when the fade out is over and the popup can go.
  onClosed: () => void;
};

// Longer than the fade in the CSS, so the popup still goes when no animation event arrives.
const FADE_FALLBACK_MS = 400;

// The only confirmation in the app (UC-10). Cancel has focus, so Enter never removes by accident.
export function RemoveExerciseDialog({ name, onConfirm, onClosed }: RemoveExerciseDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const titleId = useId();
  const close = useCallback(() => setIsClosing(true), []);

  useLayoutEffect(() => {
    const element = dialog.current;
    opener.current = document.activeElement;
    element?.showModal();
    cancel.current?.querySelector('button')?.focus();
    return () => {
      element?.close();
      if (opener.current instanceof HTMLElement && opener.current.isConnected) {
        opener.current.focus();
      }
    };
  }, []);

  useEffect(() => {
    if (!isClosing) {
      return undefined;
    }
    const timer = setTimeout(onClosed, FADE_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [isClosing, onClosed]);

  const confirm = () => {
    if (!isClosing) {
      onConfirm();
      close();
    }
  };

  return createPortal(
    <dialog
      ref={dialog}
      className={
        isClosing
          ? 'picker-dialog remove-dialog picker-dialog-closing'
          : 'picker-dialog remove-dialog'
      }
      onAnimationEnd={(event) => {
        if (isClosing && event.target === event.currentTarget) {
          onClosed();
        }
      }}
      aria-labelledby={titleId}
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
      <Panel className="picker-panel">
        <div className="picker-head">
          <h2 className="panel-title" id={titleId}>
            Remove exercise
          </h2>
        </div>
        <p className="remove-dialog-text">{`Remove "${name}"? This cannot be undone.`}</p>
        <div className="set-dialog-actions">
          <div ref={cancel}>
            <Button onClick={close}>Cancel</Button>
          </div>
          <Button onClick={confirm}>Remove</Button>
        </div>
      </Panel>
    </dialog>,
    document.body,
  );
}
