import { useEffect, useRef, useState } from 'react';

export type SaveState = 'idle' | 'saving' | 'saved' | 'retrying';

// What the status line shows. The key changes with the state, so the fade starts again.
export interface StatusLine {
  text: string;
  className: string;
  key: string;
  // A failed save is announced at once. The other messages wait for the reader to finish.
  isUrgent: boolean;
}

// Saving stays at least this long, so a fast save does not flash between two messages.
export const SAVING_MIN_MS = 700;
// Saved fades out by itself after about two seconds, which the CSS animation does too.
export const SAVED_MS = 2250;
// Saving fades out for this long before the next message fades in.
export const LEAVE_MS = 300;

const LINES: Record<SaveState, Omit<StatusLine, 'key'>> = {
  idle: { text: '', className: 'status-message status-message-idle', isUrgent: false },
  saving: { text: 'Saving...', className: 'status-message status-message-saving', isUrgent: false },
  saved: { text: 'Saved', className: 'status-message status-message-saved', isUrgent: false },
  retrying: {
    text: 'Not saved, retrying',
    className: 'status-message status-message-warn',
    isUrgent: true,
  },
};

// Turns the state of the saver into the line to show. Leaving Saving waits until it has been
// visible for SAVING_MIN_MS, and Saved goes away after SAVED_MS.
export function useStatusLine(state: SaveState): StatusLine {
  const [shown, setShown] = useState<SaveState>('idle');
  const [isLeaving, setIsLeaving] = useState(false);
  const since = useRef(0);
  const current = useRef<SaveState>('idle');

  useEffect(() => {
    const isLeavingSaving = current.current === 'saving' && state !== 'saving';
    const wait = isLeavingSaving ? Math.max(0, SAVING_MIN_MS - (Date.now() - since.current)) : 0;
    const show = () => {
      since.current = Date.now();
      current.current = state;
      setIsLeaving(false);
      setShown(state);
    };
    let fadeTimer: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      if (isLeavingSaving) {
        setIsLeaving(true);
        fadeTimer = setTimeout(show, LEAVE_MS);
      } else {
        show();
      }
    }, wait);
    return () => {
      clearTimeout(timer);
      clearTimeout(fadeTimer);
    };
  }, [state]);

  useEffect(() => {
    if (shown !== 'saved') {
      return undefined;
    }
    const timer = setTimeout(() => {
      current.current = 'idle';
      setShown('idle');
    }, SAVED_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  const line = LINES[shown];
  return isLeaving
    ? {
        ...line,
        className: `${line.className} status-message-leaving`,
        key: `${shown}-leaving`,
      }
    : { ...line, key: shown };
}
