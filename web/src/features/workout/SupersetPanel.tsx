import type { ReactNode } from 'react';
import { IconButton } from '../../ui/IconButton.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { Panel } from '../../ui/Panel.tsx';

type SupersetPanelProps = {
  // The running number of the superset in the list. It counts supersets only, not sets.
  number: number;
  setCount: number;
  // The rounds and time as text, such as "3 rounds x 360 s". Empty when the superset has neither.
  summary: string;
  // Edit mode: the user is choosing which sets the panel holds.
  isDraft: boolean;
  // Edit mode of a superset that already exists.
  isExisting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onEdit: () => void;
  onUngroup: () => void;
  onOpenData: () => void;
  children: ReactNode;
};

// The group control. In edit mode the header holds cancel and confirm, otherwise ungroup and edit.
export function SupersetPanel({
  number,
  setCount,
  summary,
  isDraft,
  isExisting,
  onConfirm,
  onCancel,
  onEdit,
  onUngroup,
  onOpenData,
  children,
}: SupersetPanelProps) {
  return (
    <Panel
      as="div"
      className={isDraft ? 'superset superset-draft' : 'superset'}
      label={`Superset of ${setCount} sets`}
    >
      <div className="superset-head">
        {isDraft ? (
          <>
            <IconButton
              kind="remove"
              label={isExisting ? 'Cancel editing' : 'Cancel grouping'}
              onClick={onCancel}
            />
            <IconButton
              kind="confirm"
              label={isExisting ? 'Save superset' : 'Group the selected sets'}
              disabled={setCount < 2}
              onClick={onConfirm}
            />
          </>
        ) : (
          <>
            <IconButton kind="remove" label="Ungroup superset" onClick={onUngroup} />
            <IconButton kind="edit" label="Edit superset" onClick={onEdit} />
          </>
        )}
        {/* The same number column as a set row, so the title lines up with the exercise names. */}
        <span className="set-number">#{number}</span>
        {isDraft ? (
          // The same frame as the button, with no hover, so the header keeps its height.
          <span className="set-exercise superset-static">
            <InputFrame>
              <span className="set-exercise-text">
                <span className="superset-name">Superset</span>
                {/* A superset that is being grouped for the first time has no data to show yet. */}
                {(summary || isExisting) && (
                  <span
                    className={
                      summary ? 'superset-summary' : 'superset-summary summary-placeholder'
                    }
                  >
                    {summary || 'Enter superset data'}
                  </span>
                )}
              </span>
            </InputFrame>
          </span>
        ) : (
          <button
            type="button"
            className="set-exercise superset-button"
            aria-haspopup="dialog"
            aria-label={`Edit superset data${summary ? `: ${summary}` : ''}`}
            onClick={onOpenData}
          >
            <InputFrame>
              <span className="set-exercise-text">
                <span className="superset-name">Superset</span>
                <span
                  className={summary ? 'superset-summary' : 'superset-summary summary-placeholder'}
                >
                  {summary || 'Enter superset data'}
                </span>
              </span>
            </InputFrame>
          </button>
        )}
      </div>
      <ul className="superset-sets">{children}</ul>
    </Panel>
  );
}
