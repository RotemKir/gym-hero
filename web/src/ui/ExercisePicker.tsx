import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { EXERCISE_NAME_MAX } from '@gym-hero/shared';
import { Button } from './Button.tsx';
import { InputFrame } from './InputFrame.tsx';
import { Panel } from './Panel.tsx';
import { moveActive, pickerRows, type PickerRow } from './picker-rows.ts';

type ExercisePickerProps = {
  // The current name, shown on the field. Empty for a set that is not added yet.
  value: string;
  names: readonly string[];
  onPick: (row: PickerRow) => void;
  // Gives the field its accessible name.
  label: string;
  // Plain text until hover or focus, for a field inside a list row.
  isInRow?: boolean;
};

const PLACEHOLDER = 'Choose an exercise';

// A field that opens a popup with every exercise, a search box and a scrolling list.
export function ExercisePicker({ value, names, onPick, label, isInRow }: ExercisePickerProps) {
  // The popup stays on screen while it fades out, so a closing phase sits between open and closed.
  const [phase, setPhase] = useState<'closed' | 'open' | 'closing'>('closed');
  const isShown = phase !== 'closed';
  const isOpen = phase === 'open';
  const onClosed = useCallback(() => setPhase('closed'), []);
  const field = useRef<HTMLButtonElement>(null);
  const wasShown = useRef(false);

  // Focus returns to the field when the popup closes, so the keyboard user keeps their place.
  // It happens before paint, so the field never flashes without focus.
  useLayoutEffect(() => {
    if (wasShown.current && !isShown) {
      field.current?.focus();
    }
    wasShown.current = isShown;
  }, [isShown]);

  return (
    <div
      className={[isInRow && 'picker-in-row', isShown && 'picker-is-open', 'picker']
        .filter(Boolean)
        .join(' ')}
    >
      <div className="input-wrap">
        <InputFrame>
          <button
            ref={field}
            type="button"
            className="picker-field"
            aria-haspopup="dialog"
            aria-label={value ? `${label}: ${value}` : label}
            onClick={() => setPhase('open')}
          >
            {value || <span className="picker-placeholder">{PLACEHOLDER}</span>}
          </button>
        </InputFrame>
        <span className="picker-caret" aria-hidden="true">
          &#9662;
        </span>
      </div>
      {isShown &&
        // In the page body, so the styles of the list row around the field never reach the dialog.
        createPortal(
          <PickerDialog
            value={value}
            names={names}
            isClosing={!isOpen}
            onClose={() => setPhase('closing')}
            onClosed={onClosed}
            onPick={(row) => {
              if (!isOpen) {
                return;
              }
              // The pick starts at once. The popup only fades out while it runs.
              setPhase('closing');
              onPick(row);
            }}
          />,
          document.body,
        )}
    </div>
  );
}

type PickerDialogProps = {
  value: string;
  names: readonly string[];
  onPick: (row: PickerRow) => void;
  // Starts the fade out.
  onClose: () => void;
  // Called when the fade out is over and the dialog can go.
  onClosed: () => void;
  isClosing: boolean;
};

// Longer than the fade in the CSS, so the dialog still goes when no animation event arrives,
// as with reduced motion.
const FADE_FALLBACK_MS = 400;

function PickerDialog({ value, names, onPick, onClose, onClosed, isClosing }: PickerDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const isKeyboardMove = useRef(false);
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const titleId = useId();
  const listId = useId();

  const rows = pickerRows(names, text);
  const rowId = (index: number) => `${listId}-${index}`;

  // A layout effect opens it before the browser paints, so the page never shows a frame without focus.
  // A modal dialog keeps focus inside and makes the page behind it inert.
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    search.current?.focus();
    return () => element?.close();
  }, []);

  useEffect(() => {
    if (!isClosing) {
      return undefined;
    }
    const timer = setTimeout(onClosed, FADE_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [isClosing, onClosed]);

  // Only a key press scrolls the list. A moving mouse must not make the list jump.
  useEffect(() => {
    if (isKeyboardMove.current) {
      isKeyboardMove.current = false;
      document.getElementById(rowId(active))?.scrollIntoView({ block: 'nearest' });
    }
  });

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      isKeyboardMove.current = true;
      setActive(moveActive(active, rows.length, event.key));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const row = rows[active];
      if (row) {
        onPick(row);
      }
    }
  };

  return (
    <dialog
      ref={dialog}
      className={isClosing ? 'picker-dialog picker-dialog-closing' : 'picker-dialog'}
      onAnimationEnd={(event) => {
        // The fade in also ends with an event, and only the fade out must remove the dialog.
        if (isClosing && event.target === event.currentTarget) {
          onClosed();
        }
      }}
      aria-labelledby={titleId}
      // Escape cancels the dialog. State decides when it closes, so the default close is stopped.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // A press on the backdrop lands on the dialog itself, never on its content.
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <Panel className="panel-fill picker-panel">
        <div className="picker-head">
          <h2 className="panel-title" id={titleId}>
            Choose an exercise
          </h2>
          <Button onClick={onClose}>Close</Button>
        </div>
        <div className="picker-search">
          <InputFrame>
            <input
              ref={search}
              className="picker-search-input"
              type="text"
              role="combobox"
              autoComplete="off"
              maxLength={EXERCISE_NAME_MAX}
              aria-label="Search exercises"
              aria-autocomplete="list"
              aria-expanded="true"
              aria-controls={rows.length > 0 ? listId : undefined}
              aria-activedescendant={rows.length > 0 ? rowId(active) : undefined}
              placeholder="Type to search"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setActive(0);
                if (results.current) {
                  results.current.scrollTop = 0;
                }
              }}
              onKeyDown={onKeyDown}
            />
          </InputFrame>
        </div>
        <div className="picker-results" ref={results}>
          {rows.length === 0 ? (
            <p className="empty-state">No exercises yet. Type a name to add one.</p>
          ) : (
            <div className="picker-list" role="listbox" id={listId} aria-label="Exercises">
              {rows.map((row, index) => (
                // The search box keeps focus, so a press picks the row and never moves focus.
                <div
                  key={row.isNew ? `new-${row.name}` : row.name}
                  id={rowId(index)}
                  role="option"
                  aria-selected={!row.isNew && row.name === value}
                  className={optionClass(row, index === active)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onPick(row)}
                  onMouseMove={() => active !== index && setActive(index)}
                >
                  {row.label}
                </div>
              ))}
            </div>
          )}
        </div>
      </Panel>
    </dialog>
  );
}

function optionClass(row: PickerRow, isActive: boolean): string {
  return ['picker-option', row.isNew && 'picker-option-new', isActive && 'picker-option-active']
    .filter(Boolean)
    .join(' ');
}
