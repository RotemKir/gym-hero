import type { QueryClient } from '@tanstack/react-query';

// Query keys of data a sync can change. Each key also matches the longer keys under it,
// so lists keep their filters and page and refetch in place. The users carry a sync status.
export const SYNCED_DATA_KEYS = [
  ['activities'],
  ['activity-types'],
  ['activity'],
  ['users'],
  ['user'],
] as const;

export function invalidateSyncedData(queryClient: QueryClient): Promise<unknown> {
  return Promise.all(
    SYNCED_DATA_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

// A sync started elsewhere, such as another tab, ends when isRunning goes from true to false.
export function syncJustEnded(
  wasRunning: boolean | undefined,
  isRunning: boolean | undefined,
): boolean {
  return wasRunning === true && isRunning !== true;
}
