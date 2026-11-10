import type { ReactNode } from 'react';
import { IconButton } from '../../ui/IconButton.tsx';
import { Panel } from '../../ui/Panel.tsx';

type SupersetPanelProps = {
  setCount: number;
  // Edit mode: the user is choosing which sets the panel holds.
  isDraft: boolean;
  // Edit mode of a superset that already exists.
  isExisting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onEdit: () => void;
  onUngroup: () => void;
  children: ReactNode;
};

// The group control. In edit mode the header holds cancel and confirm, otherwise ungroup and edit.
export function SupersetPanel({
  setCount,
  isDraft,
  isExisting,
  onConfirm,
  onCancel,
  onEdit,
  onUngroup,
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
        <span className="superset-text">
          <span className="superset-name">Superset</span>
          <span className="superset-summary" />
        </span>
      </div>
      <ul className="superset-sets">{children}</ul>
    </Panel>
  );
}
