import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ActivitySet, Exercise, SupersetDetail } from '@gym-hero/shared';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { SetDialog, type SetDraft } from './SetDialog.tsx';
import { SetRow } from './SetRow.tsx';
import { SupersetDialog } from './SupersetDialog.tsx';
import { SupersetPanel } from './SupersetPanel.tsx';
import {
  addSet,
  createExercise,
  groupSets,
  removeSet,
  replaceSupersetSets,
  ungroupSuperset,
  updateSet,
  updateSuperset,
} from './sets-api.ts';
import {
  NO_SELECTION,
  buildRows,
  canToggle,
  dissolvesOnRemove,
  type Selection,
} from './superset-selection.ts';
import { supersetSummary, type SupersetValues } from './superset-form.ts';
import {
  EXERCISES_KEY,
  setsKey,
  supersetsKey,
  useExercises,
  useSets,
  useSupersets,
} from './use-sets.ts';

const STATUS_MS = 2000;

const NO_VALUES: SupersetValues = { rounds: null, durationSeconds: null };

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

type SetsTabProps = { activityId: string; panelId: string; tabId: string };

export function SetsTab({ activityId, panelId, tabId }: SetsTabProps) {
  const queryClient = useQueryClient();
  const sets = useSets(activityId, true);
  const supersets = useSupersets(activityId, true);
  const exercises = useExercises();
  const { status, show } = useStatus();
  const [errorText, setErrorText] = useState<string | null>(null);
  // The set being edited, null for the add popup, and undefined while the popup is closed.
  const [editing, setEditing] = useState<ActivitySet | null | undefined>(undefined);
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

  const count = sets.data?.items.length;
  // Sets and supersets change together, because a superset value clears the sets inside it.
  const refreshSets = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: setsKey(activityId) }),
      queryClient.invalidateQueries({ queryKey: supersetsKey(activityId) }),
    ]);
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
    mutationFn: ({ set }: { set: ActivitySet; message: string }) => removeSet(activityId, set.id),
    onSuccess: async (_result, { set, message }) => {
      setErrorText(null);
      setSelection((current) => {
        const rest = new Set(current.selected);
        rest.delete(set.id);
        return rest.size === 0 ? NO_SELECTION : { selected: rest, editing: current.editing };
      });
      await refreshSets();
      show(message);
    },
    onError: fail,
  });

  // Confirm, ungroup and edit mode save at once, like removing a set. The selection is cleared only
  // after the list is fresh. Clearing it first draws the old plain sets for a moment and the list jumps.
  const finishGrouping = (message: string) => async () => {
    setErrorText(null);
    await refreshSets();
    setSelection(NO_SELECTION);
    show(message);
  };

  const group = useMutation({
    mutationFn: (setIds: string[]) =>
      selection.editing
        ? replaceSupersetSets(activityId, selection.editing, setIds)
        : groupSets(activityId, setIds),
    onSuccess: () => finishGrouping(selection.editing ? 'Saved' : 'Grouped')(),
    onError: fail,
  });

  const saveSuperset = useMutation({
    mutationFn: ({ supersetId, values }: { supersetId: string; values: SupersetValues }) =>
      updateSuperset(activityId, supersetId, values),
    onSuccess: async () => {
      setErrorText(null);
      await refreshSets();
      show('Saved');
    },
    onError: fail,
  });

  const ungroup = useMutation({
    mutationFn: (supersetId: string) => ungroupSuperset(activityId, supersetId),
    onSuccess: finishGrouping('Ungrouped'),
    onError: fail,
  });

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

  const failed = sets.error ?? supersets.error ?? exercises.error;
  let body;
  if (failed) {
    body = (
      <p className="error-message" role="alert">
        Could not load the sets: {failed.message}
      </p>
    );
  } else if (!sets.data || !supersets.data || exercises.isPending) {
    body = <p className="empty-state">Loading...</p>;
  } else {
    const items = sets.data.items;
    const supersetData = (id: string | null): SupersetDetail | undefined =>
      supersets.data.items.find((superset) => superset.id === id);
    const openedSuperset = supersetData(editingSuperset);
    const rows = buildRows(items, selection);
    const renderSet = (set: ActivitySet, number: number, isInSuperset: boolean) => (
      <SetRow
        set={set}
        number={number}
        isInSuperset={isInSuperset}
        isTicked={selection.selected.has(set.id)}
        isCheckEnabled={canToggle(items, selection, set.id)}
        onTick={(checked) => tick(set.id, checked)}
        onEdit={() => setEditing(set)}
        onRemove={() =>
          remove.mutate({
            set,
            message: dissolvesOnRemove(items, set) ? 'Removed, superset dissolved' : 'Removed',
          })
        }
      />
    );
    body = (
      <div className="set-scroll">
        <ul className="set-list">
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
                  onConfirm={() => group.mutate(row.sets.map(({ set }) => set.id))}
                  onCancel={() => setSelection(NO_SELECTION)}
                  onEdit={() => {
                    if (row.supersetId) {
                      setSelection({
                        selected: new Set(row.sets.map(({ set }) => set.id)),
                        editing: row.supersetId,
                      });
                    }
                  }}
                  onUngroup={() => row.supersetId && ungroup.mutate(row.supersetId)}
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
            locked={editing ? (supersetData(editing.supersetId) ?? null) : null}
            exercises={exercises.data.items}
            onCreateExercise={createNewExercise}
            onSave={(draft) => save.mutate({ setId: editing?.id ?? null, draft })}
            onClosed={closeDialog}
          />
        )}
        {openedSuperset && (
          <SupersetDialog
            key={openedSuperset.id}
            values={openedSuperset}
            onSave={(values) => saveSuperset.mutate({ supersetId: openedSuperset.id, values })}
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
