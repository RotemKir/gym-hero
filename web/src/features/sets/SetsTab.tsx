import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ActivitySet, Exercise } from '@gym-hero/shared';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { SetDialog, type SetDraft } from './SetDialog.tsx';
import { setSummary } from './set-form.ts';
import { addSet, createExercise, removeSet, updateSet } from './sets-api.ts';
import { EXERCISES_KEY, setsKey, useExercises, useSets } from './use-sets.ts';

const STATUS_MS = 2000;

// A short message that fades after about two seconds. A new message restarts the fade.
function useStatus() {
  const [status, setStatus] = useState({ text: '', n: 0 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (text: string) => {
    clearTimeout(timer.current);
    setStatus((previous) => ({ text, n: previous.n + 1 }));
    timer.current = setTimeout(
      () => setStatus((previous) => ({ ...previous, text: '' })),
      STATUS_MS,
    );
  };
  return { status, show };
}

function MinusGlyph() {
  // Whole-pixel rectangles stay sharp: one bar, 20px wide and 4px tall.
  return (
    <svg
      className="icon-button-glyph"
      viewBox="0 0 10 10"
      width="20"
      height="20"
      aria-hidden="true"
    >
      <rect x="0" y="4" width="10" height="2" />
    </svg>
  );
}

// The name for assistive technology: the set number, the exercise and the values.
function setLabel(set: ActivitySet, index: number): string {
  const summary = setSummary(set);
  return `Set ${index + 1}: ${set.exerciseName}${summary ? `, ${summary}` : ''}. Edit set`;
}

type SetsTabProps = { activityId: string; panelId: string; tabId: string };

export function SetsTab({ activityId, panelId, tabId }: SetsTabProps) {
  const queryClient = useQueryClient();
  const sets = useSets(activityId, true);
  const exercises = useExercises();
  const { status, show } = useStatus();
  const [errorText, setErrorText] = useState<string | null>(null);
  // The set being edited, null for the add popup, and undefined while the popup is closed.
  const [editing, setEditing] = useState<ActivitySet | null | undefined>(undefined);
  const closeDialog = useCallback(() => setEditing(undefined), []);
  const newSet = useRef<HTMLLIElement>(null);
  const shownCount = useRef<number | null>(null);

  const count = sets.data?.items.length;
  const refreshSets = () => queryClient.invalidateQueries({ queryKey: setsKey(activityId) });
  const fail = (error: Error) => setErrorText(`Could not save: ${error.message}`);

  // The empty panel stays at the end, so it scrolls into view when a set is added above it.
  useEffect(() => {
    if (count !== undefined && shownCount.current !== null && count > shownCount.current) {
      newSet.current?.scrollIntoView({ block: 'nearest' });
    }
    if (count !== undefined) {
      shownCount.current = count;
    }
  }, [count]);

  // A new exercise is saved at once, as in UC-03, even if the user then cancels the popup.
  const createNewExercise = async (name: string): Promise<Exercise> => {
    const created = await createExercise(name);
    await queryClient.invalidateQueries({ queryKey: EXERCISES_KEY });
    return created;
  };

  // Save and Add set in the popup. The popup fades out while this runs.
  const save = useMutation({
    mutationFn: ({ setId, draft }: { setId: string | null; draft: SetDraft }) =>
      setId ? updateSet(activityId, setId, draft) : addSet(activityId, draft),
    onSuccess: async () => {
      setErrorText(null);
      await refreshSets();
      show('Saved');
    },
    onError: fail,
  });

  const remove = useMutation({
    mutationFn: (setId: string) => removeSet(activityId, setId),
    onSuccess: async () => {
      setErrorText(null);
      await refreshSets();
      show('Removed');
    },
    onError: fail,
  });

  const failed = sets.error ?? exercises.error;
  let body;
  if (failed) {
    body = (
      <p className="error-message" role="alert">
        Could not load the sets: {failed.message}
      </p>
    );
  } else if (!sets.data || exercises.isPending) {
    body = <p className="empty-state">Loading...</p>;
  } else {
    const items = sets.data.items;
    body = (
      <div className="set-scroll">
        <ul className="set-list">
          {items.map((set, index) => (
            <li key={set.id}>
              <Panel as="div" className="set-panel">
                <span className="set-number">#{index + 1}</span>
                <button
                  type="button"
                  className="set-exercise"
                  aria-haspopup="dialog"
                  aria-label={setLabel(set, index)}
                  onClick={() => setEditing(set)}
                >
                  <InputFrame>
                    <span className="set-exercise-text">
                      <span className="set-exercise-name">{set.exerciseName}</span>
                      <span className="set-exercise-summary">{setSummary(set)}</span>
                    </span>
                  </InputFrame>
                </button>
                <button
                  type="button"
                  className="button icon-button"
                  aria-label={`Remove set ${index + 1}`}
                  title={`Remove set ${index + 1}`}
                  onClick={() => remove.mutate(set.id)}
                >
                  <span className="button-ring-middle">
                    <span className="button-ring-inner">
                      <span className="button-face">
                        <MinusGlyph />
                      </span>
                    </span>
                  </span>
                </button>
              </Panel>
            </li>
          ))}
          <li ref={newSet}>
            <Panel as="div" className="set-panel set-panel-new">
              <span className="set-number">#{items.length + 1}</span>
              <button
                type="button"
                className="set-exercise set-exercise-new"
                aria-haspopup="dialog"
                aria-label={`Choose an exercise for set ${items.length + 1}`}
                onClick={() => setEditing(null)}
              >
                <InputFrame>
                  <span className="set-exercise-text">
                    <span className="set-exercise-name">Choose an exercise</span>
                  </span>
                </InputFrame>
              </button>
              <span className="status-message" role="status" key={status.n}>
                {status.text}
              </span>
            </Panel>
          </li>
        </ul>
        {errorText && (
          <p className="set-error" role="alert">
            {errorText}
          </p>
        )}
        {editing !== undefined && exercises.data && (
          <SetDialog
            key={editing?.id ?? 'new'}
            set={editing}
            exercises={exercises.data.items}
            onCreateExercise={createNewExercise}
            onSave={(draft) => save.mutate({ setId: editing?.id ?? null, draft })}
            onClosed={closeDialog}
          />
        )}
      </div>
    );
  }

  return (
    <div className="sets-pane" role="tabpanel" id={panelId} aria-labelledby={tabId}>
      {body}
    </div>
  );
}
