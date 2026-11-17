import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { WorkoutItem } from '@gym-hero/shared';
import { createDraftStore } from './workout-draft.ts';
import { fetchExercises } from '../exercises/exercises-api.ts';
import { useCurrentUser } from '../users/use-current-user.ts';
import { fetchWorkout, saveWorkout } from './workout-api.ts';
import { useStatusLine, type SaveState, type StatusLine } from './use-status-line.ts';
import { WorkoutSaver, type SaverState, type ServerWorkout } from './workout-saver.ts';

export const workoutKey = (userId: string, activityId: string) => ['workout', userId, activityId];
export const EXERCISES_KEY = ['exercises'];

export function useExercises() {
  return useQuery({ queryKey: EXERCISES_KEY, queryFn: fetchExercises });
}

const drafts = createDraftStore();

const noSubscription = () => () => undefined;

export interface WorkoutController {
  isLoading: boolean;
  error: Error | null;
  // Null until the workout has loaded.
  state: SaverState | null;
  // The status line for the title row.
  status: StatusLine;
  change: (apply: (items: WorkoutItem[]) => WorkoutItem[]) => void;
  restore: () => void;
  discard: () => void;
}

// The server's workout sits in one query. The saver owns the local copy and keeps that query in step
// with every reply. The query is dropped when the page goes, so the next visit loads a fresh copy.
export function useWorkout(activityId: string, isEnabled: boolean): WorkoutController {
  const queryClient = useQueryClient();
  const { userId } = useCurrentUser();
  const query = useQuery({
    queryKey: workoutKey(userId ?? '', activityId),
    queryFn: () => fetchWorkout(userId ?? '', activityId),
    enabled: isEnabled && userId !== null,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  // One saver per activity. Making it has no side effect. Opening it does, and a second open is ignored.
  const { data } = query;
  const hasData = data !== undefined;
  const saver = useMemo(
    () =>
      hasData && userId !== null
        ? new WorkoutSaver({
            activityId,
            api: {
              load: (id) => fetchWorkout(userId, id),
              save: (id, items, etag) => saveWorkout(userId, id, items, etag),
            },
            drafts,
            onServerWorkout: (server: ServerWorkout) =>
              queryClient.setQueryData(workoutKey(userId, activityId), server),
          })
        : null,
    [activityId, hasData, userId, queryClient],
  );
  useEffect(() => {
    if (saver && data) {
      saver.open(data);
    }
  }, [saver, data]);
  // Leaving the activity ends the retries. The draft stays and the next visit offers it.
  useEffect(() => () => saver?.dispose(), [saver]);

  const state = useSyncExternalStore(
    saver ? saver.subscribe : noSubscription,
    saver ? saver.getState : () => null,
  );

  let saveState: SaveState = 'idle';
  if (state?.status === 'retrying') {
    saveState = 'retrying';
  } else if (state?.isSaving || state?.isDirty) {
    saveState = 'saving';
  } else if (state?.status === 'saved') {
    saveState = 'saved';
  }
  const status = useStatusLine(saveState);

  return {
    status,
    isLoading: query.isPending || (query.data !== undefined && state?.etag == null),
    error: query.error,
    state: state?.etag == null ? null : state,
    change: (apply) => saver?.change(apply),
    restore: () => saver?.restore(),
    discard: () => saver?.discard(),
  };
}
