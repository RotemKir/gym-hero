import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { EXERCISE_NAME_MAX, type WorkoutSet, type Exercise } from '@gym-hero/shared';
import { Button } from '../../ui/Button.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { canAddExercise, moveActive, newExerciseName, pickerRows } from '../../ui/picker-rows.ts';
import {
  editForm,
  initialForm,
  parseForm,
  toggleWeightCount,
  type SetFormField,
  type SetFormText,
  type SetFormValues,
} from './set-form.ts';

// A value the superset holds is left out, so the save never sends it.
export interface SetDraft extends Omit<SetFormValues, 'rounds' | 'durationSeconds'> {
  exerciseId: string;
  rounds?: number | null;
  durationSeconds?: number | null;
}

// The rounds and time of the superset the set is in, each null when the superset has none.
export type LockedValues = { rounds: number | null; durationSeconds: number | null };

type SetDialogProps = {
  // The set to edit, or null to add one.
  set: WorkoutSet | null;
  // Set when the set is inside a superset. A value it holds shows locked.
  locked: LockedValues | null;
  exercises: readonly Exercise[];
  // Saves a new exercise at once, even if the user then cancels.
  onCreateExercise: (name: string) => Promise<Exercise>;
  // Starts the save. The popup fades out while it runs.
  onSave: (draft: SetDraft) => void;
  // Called when the fade out is over and the popup can go.
  onClosed: () => void;
};

// Longer than the fade in the CSS, so the popup still goes when no animation event arrives,
// as with reduced motion.
const FADE_FALLBACK_MS = 400;

const FIELD_LABELS: readonly {
  field: SetFormField;
  label: string;
  name: string;
  inputMode: 'numeric' | 'decimal';
}[] = [
  { field: 'rounds', label: 'Rounds:', name: 'Rounds', inputMode: 'numeric' },
  { field: 'repetitions', label: 'Reps:', name: 'Repetitions', inputMode: 'numeric' },
  { field: 'durationSeconds', label: 'Time (s):', name: 'Time in seconds', inputMode: 'numeric' },
  { field: 'weightKg', label: 'Weight (kg):', name: 'Weight in kg', inputMode: 'decimal' },
];

// A modal dialog to choose the exercise of a set and set its rounds, repetitions, time or weight.
// Nothing is saved until Save, except a new exercise.
export function SetDialog({
  set,
  locked,
  exercises,
  onCreateExercise,
  onSave,
  onClosed,
}: SetDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const isKeyboardMove = useRef(false);
  const [isClosing, setIsClosing] = useState(false);
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const [chosen, setChosen] = useState<Exercise | null>(
    set ? { id: set.exerciseId, name: set.exerciseName } : null,
  );
  const [form, setForm] = useState<SetFormText>(() => initialForm(set));
  const [error, setError] = useState('');
  // The field the error is about, which shows a red border. Empty for an error about the exercise.
  const [badField, setBadField] = useState<SetFormField | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const titleId = useId();
  const listId = useId();
  const errorId = useId();
  const countLabelId = useId();

  const names = exercises.map((exercise) => exercise.name);
  const rows = pickerRows(names, text);
  const canAdd = canAddExercise(names, text);
  const rowId = (index: number) => `${listId}-${index}`;
  const close = useCallback(() => setIsClosing(true), []);

  // A layout effect opens it before the browser paints, so the page never shows a frame without focus.
  // A modal dialog keeps focus inside and makes the page behind it inert.
  useLayoutEffect(() => {
    const element = dialog.current;
    opener.current = document.activeElement;
    element?.showModal();
    search.current?.focus();
    return () => {
      element?.close();
      // Focus returns to the button that opened the popup, so the keyboard user keeps their place.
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

  // Only a key press scrolls the list. A moving mouse must not make the list jump.
  useEffect(() => {
    if (isKeyboardMove.current) {
      isKeyboardMove.current = false;
      document.getElementById(rowId(active))?.scrollIntoView({ block: 'nearest' });
    }
  });

  // Choosing a row only selects it.
  const choose = (name: string) => {
    if (isClosing || isBusy) {
      return;
    }
    setError('');
    setBadField(null);
    const known = exercises.find((exercise) => exercise.name === name);
    if (known) {
      setChosen(known);
    }
  };

  // Add saves the typed name as an exercise at once and selects it.
  const addExercise = async () => {
    if (isClosing || isBusy || !canAdd) {
      return;
    }
    setError('');
    setBadField(null);
    setIsBusy(true);
    try {
      setChosen(await onCreateExercise(newExerciseName(text)));
      setText('');
      setActive(0);
    } catch {
      // The error toast tells the user. The popup stays as it was.
    } finally {
      setIsBusy(false);
    }
  };

  const save = () => {
    if (isClosing || isBusy) {
      return;
    }
    const parsed = parseForm(form);
    if (!parsed.ok) {
      setError(parsed.error);
      setBadField(parsed.field);
      return;
    }
    if (!chosen) {
      setError('Choose an exercise.');
      setBadField(null);
      return;
    }
    const { rounds, durationSeconds, ...rest } = parsed.values;
    onSave({
      exerciseId: chosen.id,
      ...rest,
      ...(locked?.rounds == null ? { rounds } : {}),
      ...(locked?.durationSeconds == null ? { durationSeconds } : {}),
    });
    close();
  };

  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      isKeyboardMove.current = true;
      setActive(moveActive(active, rows.length, event.key));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const name = rows[active];
      if (name !== undefined) {
        choose(name);
      } else {
        void addExercise();
      }
    }
  };

  return createPortal(
    <dialog
      ref={dialog}
      className={
        isClosing ? 'picker-dialog set-dialog picker-dialog-closing' : 'picker-dialog set-dialog'
      }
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
        close();
      }}
      // A press on the backdrop lands on the dialog itself, never on its content.
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          close();
        }
      }}
    >
      <Panel className="panel-fill picker-panel">
        <div className="picker-head">
          <h2 className="panel-title" id={titleId}>
            {set ? 'Edit set' : 'Add a set'}
          </h2>
        </div>
        <div className="set-dialog-main">
          <div className="set-dialog-list">
            <div className="picker-search">
              <InputFrame>
                <input
                  ref={search}
                  className="text-input picker-search-input"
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
                  onKeyDown={onSearchKeyDown}
                />
              </InputFrame>
              <Button disabled={!canAdd} isBusy={isBusy} onClick={() => void addExercise()}>
                Add
              </Button>
            </div>
            <div className="picker-results" ref={results}>
              {rows.length === 0 ? (
                <p className="empty-state">
                  {text.trim() === ''
                    ? 'No exercises yet. Type a name to add one.'
                    : 'No exercise matches.'}
                </p>
              ) : (
                <div className="picker-list" role="listbox" id={listId} aria-label="Exercises">
                  {rows.map((name, index) => (
                    // The search box keeps focus, so a press picks the row and never moves focus.
                    <div
                      key={name}
                      id={rowId(index)}
                      role="option"
                      aria-selected={name === chosen?.name}
                      className={
                        index === active ? 'picker-option picker-option-active' : 'picker-option'
                      }
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => choose(name)}
                      onMouseMove={() => active !== index && setActive(index)}
                    >
                      {name}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="set-dialog-fields">
            {FIELD_LABELS.map(({ field, label, name, inputMode }) => {
              const lockedValue =
                field === 'rounds' || field === 'durationSeconds'
                  ? (locked?.[field] ?? null)
                  : null;
              const isLocked = lockedValue !== null;
              return (
                <label className="set-field" key={field}>
                  <span className="set-field-label">{label}</span>
                  <InputFrame>
                    <input
                      className="text-input set-field-input"
                      type="text"
                      inputMode={inputMode}
                      autoComplete="off"
                      aria-label={name}
                      aria-invalid={badField === field ? true : undefined}
                      aria-describedby={error ? errorId : undefined}
                      disabled={isLocked}
                      value={isLocked ? String(lockedValue) : form[field]}
                      onChange={(event) => {
                        setForm(editForm(form, field, event.target.value));
                        setError('');
                        setBadField(null);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          save();
                        }
                      }}
                    />
                  </InputFrame>
                </label>
              );
            })}
            <div className="set-field">
              <span className="set-field-label" id={countLabelId}>
                Weights:
              </span>
              <InputFrame>
                {/* A switch with 1 on the left and 2 on the right. The count needs a weight. */}
                <button
                  type="button"
                  role="switch"
                  className="pill"
                  aria-checked={form.weightCount === 2}
                  aria-labelledby={countLabelId}
                  disabled={form.weightKg.trim() === ''}
                  onClick={() => setForm(toggleWeightCount(form))}
                >
                  <span className="pill-knob" />
                  <span className="pill-label">1</span>
                  <span className="pill-label">2</span>
                </button>
              </InputFrame>
            </div>
          </div>
        </div>
        <p className="set-dialog-error" id={errorId} role="alert">
          {error}
        </p>
        <div className="set-dialog-actions">
          <Button onClick={close}>Cancel</Button>
          <Button onClick={save}>{set ? 'Save' : 'Add set'}</Button>
        </div>
      </Panel>
    </dialog>,
    // In the page body, so the styles of the list row around the button never reach the dialog.
    document.body,
  );
}
