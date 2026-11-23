import type { SyncRun, SyncRunsResponse } from '@gym-hero/shared';
import { describe, expect, it } from 'vitest';
import { deriveSyncStatus, formatResult, userStatusView } from './sync-status.ts';

const run = (overrides: Partial<SyncRun> = {}): SyncRun => ({
  id: '3f2b8a52-6d0e-4f0e-9d5e-0c1c2b3a4d5e',
  startedAt: new Date(2026, 10, 6, 18, 42).toISOString(),
  finishedAt: new Date(2026, 10, 6, 18, 42, 4).toISOString(),
  isSuccess: true,
  error: null,
  newCount: 3,
  updatedCount: 1,
  ...overrides,
});

const response = (overrides: Partial<SyncRunsResponse> = {}): SyncRunsResponse => ({
  isRunning: false,
  lastSuccess: null,
  runs: [],
  ...overrides,
});

describe('formatResult', () => {
  it.each([
    [{ newCount: 3, updatedCount: 1 }, '3 new, 1 updated'],
    [{ newCount: 12, updatedCount: 0 }, '12 new, 0 updated'],
    [{ newCount: 0, updatedCount: 2 }, '0 new, 2 updated'],
    [{ newCount: 0, updatedCount: 0 }, 'Nothing new'],
  ])('formats %j as %s', (counts, expected) => {
    expect(formatResult(run(counts))).toBe(expected);
  });
});

describe('deriveSyncStatus', () => {
  it('is idle before the first sync', () => {
    expect(deriveSyncStatus(response(), false)).toEqual({
      tone: 'idle',
      label: 'Never synced',
      lastSync: 'Never',
      lastResult: '-',
      error: null,
    });
  });

  it('is synced after a successful run', () => {
    const ok = run();
    expect(deriveSyncStatus(response({ lastSuccess: ok, runs: [ok] }), false)).toEqual({
      tone: 'synced',
      label: 'Synced',
      lastSync: '06/11/2026 18:42',
      lastResult: '3 new, 1 updated',
      error: null,
    });
  });

  it('reports nothing new for a run that found no changes', () => {
    const ok = run({ newCount: 0, updatedCount: 0 });
    expect(deriveSyncStatus(response({ lastSuccess: ok, runs: [ok] }), false).lastResult).toBe(
      'Nothing new',
    );
  });

  it('shows the error of a failed latest run and keeps the last good sync', () => {
    const ok = run();
    const failed = run({ isSuccess: false, error: 'Garmin rejected the API key', newCount: 0 });
    expect(deriveSyncStatus(response({ lastSuccess: ok, runs: [failed, ok] }), false)).toEqual({
      tone: 'error',
      label: 'Error',
      lastSync: '06/11/2026 18:42',
      lastResult: '3 new, 1 updated',
      error: 'Garmin rejected the API key',
    });
  });

  it('is an error with no last sync when the only run failed', () => {
    const failed = run({ isSuccess: false, error: 'Could not reach Garmin' });
    expect(deriveSyncStatus(response({ runs: [failed] }), false)).toMatchObject({
      tone: 'error',
      lastSync: 'Never',
      lastResult: '-',
      error: 'Could not reach Garmin',
    });
  });

  it('is syncing while this page runs a sync, and hides an old error', () => {
    const failed = run({ isSuccess: false, error: 'old error' });
    expect(deriveSyncStatus(response({ runs: [failed] }), true)).toMatchObject({
      tone: 'syncing',
      label: 'Syncing',
      error: null,
    });
  });

  it('is syncing while the server reports a run', () => {
    expect(deriveSyncStatus(response({ isRunning: true }), false).tone).toBe('syncing');
  });

  it('keeps the last sync visible while syncing', () => {
    const ok = run();
    expect(
      deriveSyncStatus(response({ isRunning: true, lastSuccess: ok, runs: [ok] }), false),
    ).toMatchObject({ lastSync: '06/11/2026 18:42', lastResult: '3 new, 1 updated' });
  });
});

describe('userStatusView', () => {
  it.each([
    ['syncing', 'syncing', 'Syncing'],
    ['error', 'error', 'Error'],
    ['synced', 'synced', 'Synced'],
    ['never', 'idle', 'Never synced'],
  ] as const)('shows %s as the %s dot with the text %s', (status, tone, label) => {
    expect(userStatusView(status)).toEqual({ tone, label });
  });
});
