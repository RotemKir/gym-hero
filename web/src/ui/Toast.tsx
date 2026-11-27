import { useEffect, useState, useSyncExternalStore, type AnimationEvent } from 'react';
import { IconButton } from './IconButton.tsx';
import { dismissToast, getToast, subscribeToast } from './toast-store.ts';

// Shows the current error toast. The toast has role="alert" and never takes focus.
export function ToastRegion() {
  const toast = useSyncExternalStore(subscribeToast, getToast);
  // The toast stays until its fade-out ends. A new error has a new id, so it is never leaving.
  const [leavingId, setLeavingId] = useState<number | null>(null);
  const id = toast?.id;

  useEffect(() => {
    if (id === undefined) {
      return undefined;
    }
    // An open dialog or popup takes the Escape press and closes. The toast waits for the next one.
    // The listener runs in the capture phase, so it looks before those layers close themselves.
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open], .popup')) {
        setLeavingId(id);
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [id]);

  if (!toast) {
    return null;
  }
  const isLeaving = leavingId === toast.id;
  const onAnimationEnd = (event: AnimationEvent<HTMLDivElement>) => {
    if (isLeaving && event.target === event.currentTarget) {
      dismissToast();
    }
  };

  return (
    <div className="toast-region">
      <div
        key={toast.id}
        className={isLeaving ? 'toast toast-leaving' : 'toast'}
        role="alert"
        onAnimationEnd={onAnimationEnd}
      >
        <div className="toast-ring-middle">
          <div className="toast-ring-inner">
            <div className="toast-body">
              <p className="toast-message">{toast.message}</p>
              <IconButton
                kind="remove"
                label="Close error message"
                className="toast-close"
                onClick={() => setLeavingId(toast.id)}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
