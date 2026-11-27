import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  addSet,
  editSuperset,
  group,
  moveItem,
  moveSet,
  removeSet,
  setSupersetValues,
  ungroup,
  updateSet,
  type Exercise,
  type MoveDirection,
  type WorkoutItem,
  type WorkoutSet,
} from '@gym-hero/shared';
import { Button, ButtonRings } from '../../ui/Button.tsx';
import { formatDateTime } from '../../ui/format.ts';
import { showErrorToast } from '../../ui/toast-store.ts';
import { ItemMenu, type MenuEntry } from './ItemMenu.tsx';
import { moveAvailability } from './item-menu.ts';
import { newId } from './new-id.ts';
import { SetGroupPanel } from './SetGroupPanel.tsx';
import { SetDialog, type SetDraft } from './SetDialog.tsx';
import { SetRow } from './SetRow.tsx';
import { SupersetDialog } from './SupersetDialog.tsx';
import { SupersetPanel } from './SupersetPanel.tsx';
import { createExercise } from '../exercises/exercises-api.ts';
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

// The item whose menu is open and the button it opened from.
type OpenMenu = { kind: 'set' | 'superset'; id: string; number: number; anchor: HTMLElement };

type WorkoutTabProps = { controller: WorkoutController; panelId: string; tabId: string };

const NO_ITEMS: WorkoutItem[] = [];

export function WorkoutTab({ controller, panelId, tabId }: WorkoutTabProps) {
  const queryClient = useQueryClient();
  const exercises = useExercises();
  const addExercise = useMutation({ mutationFn: createExercise });
  const { state, change } = controller;
  const items = state?.localWorkout ?? NO_ITEMS;
  const sets = flatSets(items);
  // The set being edited, null for the add popup, and undefined while the popup is closed.
  const [editing, setEditing] = useState<SetView | null | undefined>(undefined);
  const closeDialog = useCallback(() => setEditing(undefined), []);
  // The id of the superset whose popup is open, and null while it is closed.
  const [editingSuperset, setEditingSuperset] = useState<string | null>(null);
  const closeSupersetDialog = useCallback(() => setEditingSuperset(null), []);
  const scroller = useRef<HTMLDivElement>(null);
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

  const [menu, setMenu] = useState<OpenMenu | null>(null);
  // After a move the menu button of the item is at a new place, so focus is put back on it there.
  const focusAfterMove = useRef<string | null>(null);
  useLayoutEffect(() => {
    const id = focusAfterMove.current;
    focusAfterMove.current = null;
    if (id) {
      document.querySelector<HTMLElement>(`[data-menu-id="${id}"]`)?.focus();
    }
  });
  const closeMenu = useCallback(() => setMenu(null), []);
  const toggleMenu = (next: OpenMenu) =>
    setMenu((current) => (current?.id === next.id ? null : next));

  const count = state ? sets.length : undefined;

  // A refused save drops the draft, so the toast says so with a fixed message. A new error object
  // is a new failure, and the next change clears it.
  const saveError = state?.error ?? null;
  useEffect(() => {
    if (saveError) {
      showErrorToast(saveError);
    }
  }, [saveError]);

  // A set is added at the end, so the list scrolls down to show it.
  useEffect(() => {
    if (count !== undefined && shownCount.current !== null && count > shownCount.current) {
      scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
    }
    if (count !== undefined) {
      shownCount.current = count;
    }
  }, [count, scroller, shownCount]);

  // A new exercise is saved at once, as in UC-03, even if the user then cancels the popup.
  const createNewExercise = async (name: string): Promise<Exercise> => {
    const created = await addExercise.mutateAsync(name);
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

  const move = (set: SetView | null, id: string, direction: MoveDirection) => {
    focusAfterMove.current = id;
    change((current) =>
      set?.supersetId ? moveSet(current, id, direction) : moveItem(current, id, direction),
    );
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
    // The error toast tells the user. The tab stays empty.
    body = null;
  } else if (!state || exercises.isPending) {
    body = <p className="empty-state">Loading...</p>;
  } else {
    const supersetData = (id: string | null): SupersetValues | undefined => {
      const item = items.find((entry) => entry.type === 'superset' && entry.id === id);
      return item?.type === 'superset' ? item : undefined;
    };
    const openedSuperset = editingSuperset ? supersetData(editingSuperset) : undefined;
    const rows = buildRows(sets, selection);
    const hasSelection = selection.selected.size > 0;
    const menuEntries = (open: OpenMenu): MenuEntry[] => {
      const { canMoveUp, canMoveDown } = moveAvailability(items, open.id);
      if (open.kind === 'set') {
        const set = sets.find((entry) => entry.id === open.id);
        if (!set) {
          return [];
        }
        return [
          { key: 'edit', label: 'Edit set', icon: 'dots', onSelect: () => setEditing(set) },
          {
            key: 'up',
            label: 'Move up',
            icon: 'chevron-up',
            isDisabled: !set.supersetId && !canMoveUp,
            onSelect: () => move(set, set.id, 'up'),
          },
          {
            key: 'down',
            label: 'Move down',
            icon: 'chevron-down',
            isDisabled: !set.supersetId && !canMoveDown,
            onSelect: () => move(set, set.id, 'down'),
          },
          {
            key: 'remove',
            label: 'Remove set',
            icon: 'minus',
            isDestructive: true,
            onSelect: () => removeOne(set),
          },
        ];
      }
      return [
        {
          key: 'edit',
          label: 'Edit superset',
          icon: 'dots',
          onSelect: () => setEditingSuperset(open.id),
        },
        {
          key: 'change',
          label: 'Change sets',
          icon: 'plus',
          onSelect: () =>
            setSelection({
              selected: new Set(
                sets.filter((set) => set.supersetId === open.id).map((set) => set.id),
              ),
              editing: open.id,
            }),
        },
        {
          key: 'up',
          label: 'Move up',
          icon: 'chevron-up',
          isDisabled: !canMoveUp,
          onSelect: () => move(null, open.id, 'up'),
        },
        {
          key: 'down',
          label: 'Move down',
          icon: 'chevron-down',
          isDisabled: !canMoveDown,
          onSelect: () => move(null, open.id, 'down'),
        },
        {
          key: 'ungroup',
          label: 'Ungroup superset',
          icon: 'minus',
          isDestructive: true,
          onSelect: () => ungroupOne(open.id),
        },
      ];
    };
    const supersetNumber = (index: number) =>
      rows.slice(0, index + 1).filter((r) => r.kind === 'superset').length;
    // A run of plain sets shares one panel. A superset has a panel of its own.
    const chunks: (
      | { kind: 'plain'; sets: { set: SetView; number: number }[] }
      | {
          kind: 'superset';
          row: Extract<(typeof rows)[number], { kind: 'superset' }>;
          index: number;
        }
    )[] = [];
    rows.forEach((row, index) => {
      const last = chunks.at(-1);
      if (row.kind === 'superset') {
        chunks.push({ kind: 'superset', row, index });
      } else if (last?.kind === 'plain') {
        last.sets.push({ set: row.set, number: row.number });
      } else {
        chunks.push({ kind: 'plain', sets: [{ set: row.set, number: row.number }] });
      }
    });
    const renderSet = (set: SetView, number: number, isInSuperset: boolean) => (
      <SetRow
        set={set}
        number={number}
        isInSuperset={isInSuperset}
        isTicked={selection.selected.has(set.id)}
        isCheckEnabled={canToggle(sets, selection, set.id)}
        isMenuDisabled={hasSelection}
        isMenuOpen={menu?.id === set.id}
        onTick={(checked) => tick(set.id, checked)}
        onOpenMenu={(anchor) => toggleMenu({ kind: 'set', id: set.id, number, anchor })}
      />
    );
    body = (
      <>
        <div className="set-add-bar" inert={state.conflict !== null}>
          <button
            type="button"
            className="button"
            aria-haspopup="dialog"
            onClick={() => setEditing(null)}
          >
            <ButtonRings>Add a set</ButtonRings>
          </button>
        </div>
        <div className="set-scroll" ref={scroller}>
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
            {chunks.map((chunk) =>
              chunk.kind === 'plain' ? (
                <li key={chunk.sets[0]?.set.id}>
                  <SetGroupPanel>
                    {chunk.sets.map(({ set, number }) => (
                      <li key={set.id}>{renderSet(set, number, false)}</li>
                    ))}
                  </SetGroupPanel>
                </li>
              ) : (
                <li key={chunk.row.sets[0]?.set.id}>
                  <SupersetPanel
                    number={supersetNumber(chunk.index)}
                    supersetId={chunk.row.supersetId}
                    setCount={chunk.row.sets.length}
                    summary={supersetSummary(supersetData(chunk.row.supersetId) ?? NO_VALUES)}
                    isDraft={chunk.row.isDraft}
                    isExisting={chunk.row.supersetId !== null}
                    onConfirm={() => confirmGroup(chunk.row.sets.map(({ set }) => set.id))}
                    onCancel={() => setSelection(NO_SELECTION)}
                    isMenuOpen={menu?.id === chunk.row.supersetId}
                    isMenuDisabled={hasSelection}
                    onOpenMenu={(anchor) => {
                      if (chunk.row.supersetId) {
                        toggleMenu({
                          kind: 'superset',
                          id: chunk.row.supersetId,
                          number: supersetNumber(chunk.index),
                          anchor,
                        });
                      }
                    }}
                  >
                    {chunk.row.sets.map(({ set, number }) => (
                      <li key={set.id}>{renderSet(set, number, !chunk.row.isDraft)}</li>
                    ))}
                  </SupersetPanel>
                </li>
              ),
            )}
          </ul>
          {menu && (
            <ItemMenu
              key={menu.id}
              anchor={menu.anchor}
              label={`Actions for ${menu.kind} ${menu.number}`}
              entries={menuEntries(menu)}
              onClose={closeMenu}
            />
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
      </>
    );
  }

  return (
    <div className="sets-pane" role="tabpanel" id={panelId} aria-labelledby={tabId}>
      {body}
    </div>
  );
}
