import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchSyncRuns, startSync } from './sync-api.ts';

const SYNC_RUNS_KEY = ['sync-runs'];
const SYNC_MUTATION_KEY = ['sync'];
const POLL_WHILE_RUNNING_MS = 2000;

export function useSyncRuns() {
  return useQuery({
    queryKey: SYNC_RUNS_KEY,
    queryFn: fetchSyncRuns,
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
    onSettled: () => queryClient.invalidateQueries({ queryKey: SYNC_RUNS_KEY }),
  });
}

// True while this browser waits for its own sync, which the server list cannot show yet.
export function useIsSyncing(): boolean {
  return useIsMutating({ mutationKey: SYNC_MUTATION_KEY }) > 0;
}
