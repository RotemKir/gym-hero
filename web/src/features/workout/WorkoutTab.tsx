import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  addSet,
  editSuperset,
  group,
  removeSet,
  setSupersetValues,
  ungroup,
  updateSet,
  type Exercise,
  type WorkoutItem,
  type WorkoutSet,
} from '@gym-hero/shared';
import { Button } from '../../ui/Button.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { formatDateTime } from '../../ui/format.ts';
import { Panel } from '../../ui/Panel.tsx';
import { newId } from './new-id.ts';
import { SetDialog, type SetDraft } from './SetDialog.tsx';
import { SetRow } from './SetRow.tsx';
import { SupersetDialog } from './SupersetDialog.tsx';
import { SupersetPanel } from './SupersetPanel.tsx';
import { createExercise } from './workout-api.ts';
import {
  NO_SELECTION,
  buildRows,
  canToggle,
  flatSets,
  type Selection,
  type SetView,
} from './superset-selection.ts';
import { supersetSummary, type SupersetValues } from './superset-form.ts';
import { EXERCISES_KEY, useExercises, type WorkoutController } from './use-workout.ts';

const NO_VALUES: SupersetValues = { rounds: null, durationSeconds: null };

type WorkoutTabProps = { controller: WorkoutController; panelId: string; tabId: string };

const NO_ITEMS: WorkoutItem[] = [];

export function WorkoutTab({ controller, panelId, tabId }: WorkoutTabProps) {
  const queryClient = useQueryClient();
  const exercises = useExercises();
  const { state, change } = controller;
  const items = state?.localWorkout ?? NO_ITEMS;
  const sets = flatSets(items);
  // The set being edited, null for the add popup, and undefined while the popup is closed.
  const [editing, setEditing] = useState<SetView | null | undefined>(undefined);
  const closeDialog = useCallback(() => setEditing(undefined), []);
  // The id of the superset whose popup is open, and null while it is closed.
  const [editingSuperset, setEditingSuperset] = useState<string | null>(null);
  const closeSupersetDialog = useCallback(() => setEditingSuperset(null), []);
  const newSet = useRef<HTMLLIElement>(null);
  const shownCount = useRef<number | null>(null);
  // The ticked sets. They live only on the page, so nothing is saved until the user confirms.
  const [selection, setSelection] = useState<Selection>(NO_SELECTION);
  // A tick can move a set into the superset panel, which remounts its checkbox and drops focus.
  const focusAfterTick = useRef<string | null>(null);
  useLayoutEffect(() => {
    const id = focusAfterTick.current;
    focusAfterTick.current = null;
    if (id) {
      document.querySelector<HTMLInputElement>(`input[data-set-id="${id}"]:enabled`)?.focus();
    }
  });

  const count = state ? sets.length : undefined;

  // The empty panel stays at the end, so it scrolls into view when a set is added above it.
  useEffect(() => {
    if (count !== undefined && shownCount.current !== null && count > shownCount.current) {
      newSet.current?.scrollIntoView({ block: 'nearest' });
    }
    if (count !== undefined) {
      shownCount.current = count;
    }
  }, [count, newSet, shownCount]);

  // A new exercise is saved at once, as in UC-03, even if the user then cancels the popup.
  const createNewExercise = async (name: string): Promise<Exercise> => {
    const created = await createExercise(name);
    await queryClient.invalidateQueries({ queryKey: EXERCISES_KEY });
    return created;
  };

  const exerciseName = (exerciseId: string) =>
    exercises.data?.items.find((exercise) => exercise.id === exerciseId)?.name;

  // Save and Add set in the popup. The popup fades out while the change shows at once.
  const saveSet = (setId: string | null, draft: SetDraft) => {
    const name = exerciseName(draft.exerciseId);
    if (name === undefined) {
      return;
    }
    if (setId) {
      change((current) => updateSet(current, setId, { ...draft, exerciseName: name }));
    } else {
      const set: WorkoutSet = {
        ...draft,
        id: newId(),
        exerciseName: name,
        rounds: draft.rounds ?? null,
        durationSeconds: draft.durationSeconds ?? null,
      };
      change((current) => addSet(current, set));
    }
  };

  const removeOne = (set: SetView) => {
    change((current) => removeSet(current, set.id));
    setSelection((current) => {
      const rest = new Set(current.selected);
      rest.delete(set.id);
      return rest.size === 0 ? NO_SELECTION : { selected: rest, editing: current.editing };
    });
  };

  // Confirm, ungroup and edit mode apply at once, like removing a set.
  const confirmGroup = (setIds: string[]) => {
    const supersetId = selection.editing;
    change((current) =>
      supersetId ? editSuperset(current, supersetId, setIds) : group(current, setIds, newId()),
    );
    setSelection(NO_SELECTION);
  };

  const ungroupOne = (supersetId: string) => {
    change((current) => ungroup(current, supersetId));
    setSelection(NO_SELECTION);
  };

  const saveSuperset = (supersetId: string, values: SupersetValues) => {
    change((current) => setSupersetValues(current, supersetId, values));
  };

  const tick = (setId: string, checked: boolean) => {
    const selected = new Set(selection.selected);
    if (checked) {
      selected.add(setId);
    } else {
      selected.delete(setId);
    }
    focusAfterTick.current = setId;
    // With nothing ticked there is no panel, so an edit in progress ends and the superset stays as it was.
    setSelection(selected.size === 0 ? NO_SELECTION : { selected, editing: selection.editing });
  };

  const failed = controller.error ?? exercises.error;
  let body;
  if (failed) {
    body = (
      <p className="error-message" role="alert">
        Could not load the workout: {failed.message}
      </p>
    );
  } else if (!state || exercises.isPending) {
    body = <p className="empty-state">Loading...</p>;
  } else {
    const supersetData = (id: string | null): SupersetValues | undefined => {
      const item = items.find((entry) => entry.type === 'superset' && entry.id === id);
      return item?.type === 'superset' ? item : undefined;
    };
    const openedSuperset = editingSuperset ? supersetData(editingSuperset) : undefined;
    const rows = buildRows(sets, selection);
    const renderSet = (set: SetView, number: number, isInSuperset: boolean) => (
      <SetRow
        set={set}
        number={number}
        isInSuperset={isInSuperset}
        isTicked={selection.selected.has(set.id)}
        isCheckEnabled={canToggle(sets, selection, set.id)}
        onTick={(checked) => tick(set.id, checked)}
        onEdit={() => setEditing(set)}
        onRemove={() => removeOne(set)}
      />
    );
    body = (
      <div className="set-scroll">
        {state.conflict && (
          <div className="workout-notice" role="alert">
            <p className="workout-notice-text">
              Unsaved changes from {formatDateTime(state.conflict.changedAt)} were found. Restore
              them or discard them.
            </p>
            <span className="workout-notice-actions">
              <Button onClick={controller.restore}>Restore</Button>
              <Button onClick={controller.discard}>Discard</Button>
            </span>
          </div>
        )}
        <ul
          className={state.conflict ? 'set-list set-list-dimmed' : 'set-list'}
          inert={state.conflict !== null}
        >
          {rows.map((row, index) =>
            row.kind === 'set' ? (
              <li key={row.set.id}>{renderSet(row.set, row.number, false)}</li>
            ) : (
              <li key={row.sets[0]?.set.id}>
                <SupersetPanel
                  number={rows.slice(0, index + 1).filter((r) => r.kind === 'superset').length}
                  setCount={row.sets.length}
                  summary={supersetSummary(supersetData(row.supersetId) ?? NO_VALUES)}
                  isDraft={row.isDraft}
                  isExisting={row.supersetId !== null}
                  onConfirm={() => confirmGroup(row.sets.map(({ set }) => set.id))}
                  onCancel={() => setSelection(NO_SELECTION)}
                  onEdit={() => {
                    if (row.supersetId) {
                      setSelection({
                        selected: new Set(row.sets.map(({ set }) => set.id)),
                        editing: row.supersetId,
                      });
                    }
                  }}
                  onUngroup={() => row.supersetId && ungroupOne(row.supersetId)}
                  onOpenData={() => setEditingSuperset(row.supersetId)}
                >
                  {row.sets.map(({ set, number }) => (
                    <li key={set.id}>{renderSet(set, number, !row.isDraft)}</li>
                  ))}
                </SupersetPanel>
              </li>
            ),
          )}
          <li ref={newSet}>
            <Panel as="div" className="set-panel set-panel-new">
              <span className="set-button-slot" />
              <span className="set-check-slot" />
              <span className="set-number">#{sets.length + 1}</span>
              <button
                type="button"
                className="set-exercise set-exercise-new"
                aria-haspopup="dialog"
                aria-label={`Choose an exercise for set ${sets.length + 1}`}
                onClick={() => setEditing(null)}
              >
                <InputFrame>
                  <span className="set-exercise-text">
                    <span className="set-exercise-name">Choose an exercise</span>
                  </span>
                </InputFrame>
              </button>
            </Panel>
          </li>
        </ul>
        {state.error && (
          <p className="set-error" role="alert">
            Could not save: {state.error}
          </p>
        )}
        {editing !== undefined && exercises.data && (
          <SetDialog
            key={editing?.id ?? 'new'}
            set={editing}
            locked={editing ? (supersetData(editing.supersetId) ?? null) : null}
            exercises={exercises.data.items}
            onCreateExercise={createNewExercise}
            onSave={(draft) => saveSet(editing?.id ?? null, draft)}
            onClosed={closeDialog}
          />
        )}
        {openedSuperset && editingSuperset && (
          <SupersetDialog
            key={editingSuperset}
            values={openedSuperset}
            onSave={(values) => saveSuperset(editingSuperset, values)}
            onClosed={closeSupersetDialog}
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
