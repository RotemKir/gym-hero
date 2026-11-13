import type { ReactNode } from 'react';
import { IconButton } from '../../ui/IconButton.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { Panel } from '../../ui/Panel.tsx';

type SupersetPanelProps = {
  // The running number of the superset in the list. It counts supersets only, not sets.
  number: number;
  // The id of the superset, or null for a draft that holds the ticked sets of a new superset.
  supersetId: string | null;
  setCount: number;
  // The rounds and time as text, such as "3 rounds x 360 s". Empty when the superset has neither.
  summary: string;
  // Edit mode: the user is choosing which sets the panel holds.
  isDraft: boolean;
  // Edit mode of a superset that already exists.
  isExisting: boolean;
  isMenuOpen: boolean;
  // While sets are selected the menu is disabled.
  isMenuDisabled: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onOpenMenu: (button: HTMLElement) => void;
  children: ReactNode;
};

// The group control. In edit mode the header holds cancel and confirm, otherwise the item menu.
export function SupersetPanel({
  number,
  supersetId,
  setCount,
  summary,
  isDraft,
  isExisting,
  isMenuOpen,
  isMenuDisabled,
  onConfirm,
  onCancel,
  onOpenMenu,
  children,
}: SupersetPanelProps) {
  return (
    <Panel
      as="div"
      className={isDraft ? 'superset superset-draft' : 'superset'}
      label={`Superset of ${setCount} sets`}
    >
      <div className="superset-head">
        {isDraft || supersetId === null ? (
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
          <IconButton
            kind="menu"
            label={`Actions for superset ${number}`}
            menuId={supersetId}
            hasMenu
            isExpanded={isMenuOpen}
            disabled={isMenuDisabled}
            onClick={(event) => onOpenMenu(event.currentTarget)}
          />
        )}
        {/* The same number column as a set row, so the title lines up with the exercise names. */}
        <span className="set-number">#{number}</span>
        {/* The same frame as the button of a set, with no hover, so the header keeps its height. */}
        <span className="set-exercise set-exercise-static">
          <InputFrame>
            <span className="set-exercise-text">
              <span className="superset-name">Superset</span>
              {/* A superset that is being grouped for the first time has no data to show yet. */}
              {(summary || isExisting || !isDraft) && (
                <span
                  className={summary ? 'superset-summary' : 'superset-summary summary-placeholder'}
                >
                  {summary || 'Enter superset data'}
                </span>
              )}
            </span>
          </InputFrame>
        </span>
      </div>
      <ul className="superset-sets">{children}</ul>
    </Panel>
  );
}
