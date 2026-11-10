import type { ActivitySet } from '@gym-hero/shared';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { IconButton } from '../../ui/IconButton.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { setSummary } from './set-form.ts';

// The name for assistive technology: the set number, the exercise and the values.
function setLabel(set: ActivitySet, number: number): string {
  const summary = setSummary(set);
  return `Set ${number}: ${set.exerciseName}${summary ? `, ${summary}` : ''}. Edit set`;
}

type SetRowProps = {
  set: ActivitySet;
  number: number;
  // A set inside a superset shows its checkbox disabled. To regroup it, use the edit button of the superset.
  isInSuperset: boolean;
  isTicked: boolean;
  isCheckEnabled: boolean;
  onTick: (checked: boolean) => void;
  onEdit: () => void;
  onRemove: () => void;
};

export function SetRow({
  set,
  number,
  isInSuperset,
  isTicked,
  isCheckEnabled,
  onTick,
  onEdit,
  onRemove,
}: SetRowProps) {
  const className = ['set-panel', isTicked ? 'set-panel-ticked' : ''].filter(Boolean).join(' ');
  return (
    <Panel as="div" className={className}>
      <IconButton kind="remove" label={`Remove set ${number}`} onClick={onRemove} />
      <input
        type="checkbox"
        className="set-check"
        aria-label={`Select set ${number}`}
        data-set-id={set.id}
        checked={isTicked}
        disabled={isInSuperset || !isCheckEnabled}
        onChange={(event) => onTick(event.target.checked)}
      />
      <span className="set-number">#{number}</span>
      <button
        type="button"
        className="set-exercise"
        aria-haspopup="dialog"
        aria-label={setLabel(set, number)}
        onClick={onEdit}
      >
        <InputFrame>
          <span className="set-exercise-text">
            <span className="set-exercise-name">{set.exerciseName}</span>
            <span
              className={
                setSummary(set)
                  ? 'set-exercise-summary'
                  : 'set-exercise-summary summary-placeholder'
              }
            >
              {setSummary(set) || 'Enter set data'}
            </span>
          </span>
        </InputFrame>
      </button>
    </Panel>
  );
}
