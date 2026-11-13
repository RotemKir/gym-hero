import type { WorkoutSet } from '@gym-hero/shared';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { IconButton } from '../../ui/IconButton.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { setSummary } from './set-form.ts';

type SetRowProps = {
  set: WorkoutSet;
  number: number;
  // A set inside a superset shows its checkbox disabled. To regroup it, use Change sets in the menu of the superset.
  isInSuperset: boolean;
  isTicked: boolean;
  isCheckEnabled: boolean;
  // While sets are selected the menu is disabled, so the selection cannot be reordered under the user.
  isMenuDisabled: boolean;
  isMenuOpen: boolean;
  onTick: (checked: boolean) => void;
  onOpenMenu: (button: HTMLElement) => void;
};

export function SetRow({
  set,
  number,
  isInSuperset,
  isTicked,
  isCheckEnabled,
  isMenuDisabled,
  isMenuOpen,
  onTick,
  onOpenMenu,
}: SetRowProps) {
  const className = ['set-panel', isTicked ? 'set-panel-ticked' : ''].filter(Boolean).join(' ');
  const summary = setSummary(set);
  return (
    <Panel as="div" className={className}>
      <IconButton
        kind="menu"
        label={`Actions for set ${number}`}
        menuId={set.id}
        hasMenu
        isExpanded={isMenuOpen}
        disabled={isMenuDisabled}
        onClick={(event) => onOpenMenu(event.currentTarget)}
      />
      <input
        type="checkbox"
        className="select-check"
        aria-label={`Select set ${number}`}
        data-set-id={set.id}
        checked={isTicked}
        disabled={isInSuperset || !isCheckEnabled}
        onChange={(event) => onTick(event.target.checked)}
      />
      <span className="set-number">#{number}</span>
      <span className="set-exercise set-exercise-static">
        <InputFrame>
          <span className="set-exercise-text">
            <span className="set-exercise-name">{set.exerciseName}</span>
            <span
              className={
                summary ? 'set-exercise-summary' : 'set-exercise-summary summary-placeholder'
              }
            >
              {summary || 'Enter set data'}
            </span>
          </span>
        </InputFrame>
      </span>
    </Panel>
  );
}
