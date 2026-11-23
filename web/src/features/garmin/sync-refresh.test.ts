import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { invalidateSyncedData, syncJustEnded } from './sync-refresh.ts';

describe('invalidateSyncedData', () => {
  it('invalidates the activities, activity types, activity detail and user queries', async () => {
    const queryClient = new QueryClient();
    const spy = vi.spyOn(queryClient, 'invalidateQueries');

    await invalidateSyncedData(queryClient);

    const keys = spy.mock.calls.map(([filters]) => filters?.queryKey);
    expect(keys).toEqual([['activities'], ['activity-types'], ['activity'], ['users'], ['user']]);
  });

  it('marks queries with longer keys stale, so filters stay in place', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['activities', { page: 2, type: 'run' }], { rows: [] });
    queryClient.setQueryData(['activity', 'a1', { sort: 'date' }], { id: 'a1' });
    queryClient.setQueryData(['sync-runs'], { isRunning: false });

    await invalidateSyncedData(queryClient);

    expect(queryClient.getQueryState(['activities', { page: 2, type: 'run' }])?.isInvalidated).toBe(
      true,
    );
    expect(queryClient.getQueryState(['activity', 'a1', { sort: 'date' }])?.isInvalidated).toBe(
      true,
    );
    expect(queryClient.getQueryState(['sync-runs'])?.isInvalidated).toBe(false);
    expect(queryClient.getQueryData(['activities', { page: 2, type: 'run' }])).toEqual({
      rows: [],
    });
  });
});

describe('syncJustEnded', () => {
  it('is true only when a running sync stops', () => {
    expect(syncJustEnded(true, false)).toBe(true);
    expect(syncJustEnded(true, undefined)).toBe(true);
    expect(syncJustEnded(false, false)).toBe(false);
    expect(syncJustEnded(undefined, false)).toBe(false);
    expect(syncJustEnded(false, true)).toBe(false);
    expect(syncJustEnded(true, true)).toBe(false);
  });
});
