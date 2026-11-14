import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../ui/Button.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { Panel } from '../../ui/Panel.tsx';
import {
  initialSupersetForm,
  parseSupersetForm,
  type SupersetField,
  type SupersetFormText,
  type SupersetValues,
} from './superset-form.ts';

type SupersetDialogProps = {
  values: SupersetValues;
  // Starts the save. The popup fades out while it runs.
  onSave: (values: SupersetValues) => void;
  // Called when the fade out is over and the popup can go.
  onClosed: () => void;
};

// Longer than the fade in the CSS, so the popup still goes when no animation event arrives.
const FADE_FALLBACK_MS = 400;

const FIELDS: readonly { field: SupersetField; label: string; name: string }[] = [
  { field: 'rounds', label: 'Rounds:', name: 'Rounds' },
  { field: 'durationSeconds', label: 'Time (s):', name: 'Time in seconds' },
];

// A modal dialog for the rounds and the time of a superset. Nothing is saved until Save.
export function SupersetDialog({ values, onSave, onClosed }: SupersetDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const firstInput = useRef<HTMLInputElement>(null);
  const opener = useRef<Element | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [form, setForm] = useState<SupersetFormText>(() => initialSupersetForm(values));
  const [error, setError] = useState('');
  const [badField, setBadField] = useState<SupersetField | null>(null);
  const titleId = useId();
  const errorId = useId();
  const close = useCallback(() => setIsClosing(true), []);

  // A layout effect opens it before the browser paints, so the page never shows a frame without focus.
  useLayoutEffect(() => {
    const element = dialog.current;
    opener.current = document.activeElement;
    element?.showModal();
    firstInput.current?.focus();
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

  const parsed = parseSupersetForm(form);
  const save = () => {
    if (isClosing) {
      return;
    }
    if (!parsed.ok) {
      setError(parsed.error);
      setBadField(parsed.field);
      return;
    }
    onSave(parsed.values);
    close();
  };

  return createPortal(
    <dialog
      ref={dialog}
      className={
        isClosing
          ? 'picker-dialog superset-dialog picker-dialog-closing'
          : 'picker-dialog superset-dialog'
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
      <Panel className="picker-panel">
        <div className="picker-head">
          <h2 className="panel-title" id={titleId}>
            Edit superset
          </h2>
        </div>
        <div className="superset-dialog-fields">
          {FIELDS.map(({ field, label, name }, index) => (
            <label className="set-field" key={field}>
              <span className="set-field-label">{label}</span>
              <InputFrame>
                <input
                  ref={index === 0 ? firstInput : undefined}
                  className="text-input set-field-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  aria-label={name}
                  aria-invalid={badField === field ? true : undefined}
                  aria-describedby={error ? errorId : undefined}
                  value={form[field]}
                  onChange={(event) => {
                    setForm({ ...form, [field]: event.target.value });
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
          ))}
        </div>
        <p className="set-dialog-error" id={errorId} role="alert">
          {error}
        </p>
        <div className="set-dialog-actions">
          <Button onClick={close}>Cancel</Button>
          <Button onClick={save}>Save</Button>
        </div>
      </Panel>
    </dialog>,
    document.body,
  );
}
