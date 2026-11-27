import { useId, useState } from 'react';
import { Button } from '../../ui/Button.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { ModalDialog } from '../../ui/ModalDialog.tsx';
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

const FIELDS: readonly { field: SupersetField; label: string }[] = [
  { field: 'rounds', label: 'Rounds:' },
  { field: 'durationSeconds', label: 'Time (s):' },
];

// A modal dialog for the rounds and the time of a superset. Nothing is saved until Save.
export function SupersetDialog({ values, onSave, onClosed }: SupersetDialogProps) {
  const titleId = useId();
  return (
    <ModalDialog
      className="superset-dialog"
      labelledBy={titleId}
      focusSelector=".set-field-input"
      onClosed={onClosed}
    >
      {(close, isClosing) => (
        <SupersetDialogContent
          values={values}
          onSave={onSave}
          titleId={titleId}
          close={close}
          isClosing={isClosing}
        />
      )}
    </ModalDialog>
  );
}

type SupersetDialogContentProps = Omit<SupersetDialogProps, 'onClosed'> & {
  titleId: string;
  // Starts the fade out. isClosing is true until the dialog goes, and a closing dialog ignores Save.
  close: () => void;
  isClosing: boolean;
};

function SupersetDialogContent({
  values,
  onSave,
  titleId,
  close,
  isClosing,
}: SupersetDialogContentProps) {
  const [form, setForm] = useState<SupersetFormText>(() => initialSupersetForm(values));
  const [error, setError] = useState('');
  const [badField, setBadField] = useState<SupersetField | null>(null);
  const errorId = useId();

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

  return (
    <Panel className="picker-panel">
      <div className="picker-head">
        <h2 className="panel-title" id={titleId}>
          Edit superset
        </h2>
      </div>
      <div className="superset-dialog-fields">
        {FIELDS.map(({ field, label }) => (
          <label className="set-field" key={field}>
            <span className="set-field-label">{label}</span>
            <InputFrame>
              <input
                className="text-input set-field-input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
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
  );
}
