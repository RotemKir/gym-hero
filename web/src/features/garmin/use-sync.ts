import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { USERS_KEY, fetchUsers } from '../users/users-api.ts';
import { fetchSyncRuns, startSync } from './sync-api.ts';
import { invalidateSyncedData, syncJustEnded } from './sync-refresh.ts';

// The prefix of the runs of every user, so one call refreshes them all.
const SYNC_RUNS_KEY = ['sync-runs'];
const SYNC_MUTATION_KEY = ['sync'];
const POLL_WHILE_RUNNING_MS = 2000;

export function useSyncRuns(userId: string | null) {
  return useQuery({
    queryKey: [...SYNC_RUNS_KEY, userId],
    queryFn: () => fetchSyncRuns(userId ?? ''),
    enabled: userId !== null,
    meta: { quietWhenRefreshing: true },
    // A sync started elsewhere, such as another tab, shows up without a reload.
    refetchInterval: (query) => (query.state.data?.isRunning ? POLL_WHILE_RUNNING_MS : false),
  });
}

export function useStartSync() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: SYNC_MUTATION_KEY,
    mutationFn: startSync,
    // Failed runs are saved too, so the history is refreshed whatever the outcome.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: SYNC_RUNS_KEY }),
        invalidateSyncedData(queryClient),
      ]),
  });
}

// Refreshes the synced data when a sync started elsewhere finishes while this page is open.
export function useRefreshWhenSyncEnds(isRunning: boolean | undefined): void {
  const queryClient = useQueryClient();
  const wasRunning = useRef(isRunning);
  useEffect(() => {
    if (syncJustEnded(wasRunning.current, isRunning)) void invalidateSyncedData(queryClient);
    wasRunning.current = isRunning;
  }, [isRunning, queryClient]);
}

// True while this browser waits for its own sync, which the server list cannot show yet.
// With a user id, only a sync for that user counts.
export function useIsSyncing(userId?: string): boolean {
  const syncing = useMutationState({
    filters: { mutationKey: SYNC_MUTATION_KEY, status: 'pending' },
    select: (mutation) => mutation.state.variables,
  });
  return userId === undefined ? syncing.length > 0 : syncing.includes(userId);
}

// True while any user syncs, read from the users list. Only one sync runs at a time for all users.
// The list is polled while a sync runs, so a sync started in another tab ends here without a reload.
export function useIsAnySyncRunning(): boolean {
  const { data } = useQuery({
    queryKey: USERS_KEY,
    queryFn: fetchUsers,
    refetchInterval: (query) =>
      query.state.data?.items.some((user) => user.syncStatus === 'syncing')
        ? POLL_WHILE_RUNNING_MS
        : false,
  });
  return data?.items.some((user) => user.syncStatus === 'syncing') ?? false;
}
