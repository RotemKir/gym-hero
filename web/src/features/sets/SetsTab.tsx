import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Exercise } from '@gym-hero/shared';
import { ExercisePicker } from '../../ui/ExercisePicker.tsx';
import type { PickerRow } from '../../ui/picker-rows.ts';
import { Panel } from '../../ui/Panel.tsx';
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

type SetsTabProps = { activityId: string; panelId: string; tabId: string };

export function SetsTab({ activityId, panelId, tabId }: SetsTabProps) {
  const queryClient = useQueryClient();
  const sets = useSets(activityId, true);
  const exercises = useExercises();
  const { status, show } = useStatus();
  const [errorText, setErrorText] = useState<string | null>(null);
  const newSet = useRef<HTMLLIElement>(null);
  const shownCount = useRef<number | null>(null);

  const names = exercises.data?.items.map((exercise) => exercise.name) ?? [];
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

  // Resolves the picked row to an exercise. A new name is created first.
  const resolve = async (row: PickerRow): Promise<Exercise> => {
    if (row.isNew) {
      const created = await createExercise(row.name);
      await queryClient.invalidateQueries({ queryKey: EXERCISES_KEY });
      return created;
    }
    const known = exercises.data?.items.find((exercise) => exercise.name === row.name);
    if (!known) {
      throw new Error('That exercise is not in the list');
    }
    return known;
  };

  // Picking an exercise in the empty panel adds the set at once.
  const add = useMutation({
    mutationFn: async (row: PickerRow) => {
      const exercise = await resolve(row);
      await addSet(activityId, exercise.id);
    },
    onSuccess: async (_none, row) => {
      setErrorText(null);
      await refreshSets();
      show(row.isNew ? 'Exercise added, set saved' : 'Saved');
    },
    onError: fail,
  });

  const change = useMutation({
    mutationFn: async ({ setId, row }: { setId: string; row: PickerRow }) => {
      const exercise = await resolve(row);
      await updateSet(activityId, setId, exercise.id);
    },
    onSuccess: async (_none, { row }) => {
      setErrorText(null);
      await refreshSets();
      show(row.isNew ? 'Exercise added' : 'Saved');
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
                <ExercisePicker
                  isInRow
                  value={set.exerciseName}
                  names={names}
                  label={`Exercise of set ${index + 1}`}
                  onPick={(row) => change.mutate({ setId: set.id, row })}
                />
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
              <ExercisePicker
                value=""
                names={names}
                label={`Exercise of the next set (set ${items.length + 1})`}
                onPick={(row) => add.mutate(row)}
              />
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
      </div>
    );
  }

  return (
    <div className="sets-pane" role="tabpanel" id={panelId} aria-labelledby={tabId}>
      {body}
    </div>
  );
}
