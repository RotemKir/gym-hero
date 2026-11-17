import { useId } from 'react';
import { Button } from './Button.tsx';
import { ModalDialog } from './ModalDialog.tsx';
import { Panel } from './Panel.tsx';

type RemoveDialogProps = {
  // The kind of thing removed, in lower case, such as "exercise".
  entity: string;
  name: string;
  // Starts the removal. The popup fades out while it runs.
  onConfirm: () => void;
  // Called when the fade out is over and the popup can go.
  onClosed: () => void;
};

// The confirmation of every removal (UC-10, UC-13). Cancel has focus, so Enter never removes by accident.
export function RemoveDialog({ entity, name, onConfirm, onClosed }: RemoveDialogProps) {
  const titleId = useId();
  return (
    <ModalDialog
      className="remove-dialog"
      labelledBy={titleId}
      focusSelector="button"
      onClosed={onClosed}
    >
      {(close, isClosing) => (
        <Panel className="picker-panel">
          <div className="picker-head">
            <h2 className="panel-title" id={titleId}>
              {`Remove ${entity}`}
            </h2>
          </div>
          <p className="remove-dialog-text">{`Remove "${name}"? This cannot be undone.`}</p>
          <div className="set-dialog-actions">
            <Button onClick={close}>Cancel</Button>
            <Button
              onClick={() => {
                if (!isClosing) {
                  onConfirm();
                  close();
                }
              }}
            >
              Remove
            </Button>
          </div>
        </Panel>
      )}
    </ModalDialog>
  );
}
