import type { SyncRun, SyncRunsResponse, UserSyncStatus } from '@gym-hero/shared';
import { formatDateTime } from '../../ui/format.ts';

export type StatusTone = 'idle' | 'syncing' | 'synced' | 'error';

export interface SyncStatusView {
  tone: StatusTone;
  label: string;
  lastSync: string;
  lastResult: string;
  error: string | null;
}

export function formatResult(run: SyncRun): string {
  if (run.newCount === 0 && run.updatedCount === 0) {
    return 'Nothing new';
  }
  return `${run.newCount} new, ${run.updatedCount} updated`;
}

// `isSyncing` is true while this browser waits for its own sync, which the server cannot know yet.
export function deriveSyncStatus(data: SyncRunsResponse, isSyncing: boolean): SyncStatusView {
  const { lastSuccess } = data;
  const lastSync = lastSuccess ? formatDateTime(lastSuccess.startedAt) : 'Never';
  const lastResult = lastSuccess ? formatResult(lastSuccess) : '-';
  const latest = data.runs[0];

  if (isSyncing || data.isRunning) {
    return { tone: 'syncing', label: 'Syncing', lastSync, lastResult, error: null };
  }
  if (latest && !latest.isSuccess) {
    return { tone: 'error', label: 'Error', lastSync, lastResult, error: latest.error };
  }
  if (lastSuccess) {
    return { tone: 'synced', label: 'Synced', lastSync, lastResult, error: null };
  }
  return { tone: 'idle', label: 'Never synced', lastSync, lastResult, error: null };
}

const USER_STATUS_VIEWS: Record<UserSyncStatus, { tone: StatusTone; label: string }> = {
  syncing: { tone: 'syncing', label: 'Syncing' },
  error: { tone: 'error', label: 'Error' },
  synced: { tone: 'synced', label: 'Synced' },
  never: { tone: 'idle', label: 'Never synced' },
};

// The dot and the text of a user in the users list.
export function userStatusView(status: UserSyncStatus): { tone: StatusTone; label: string } {
  return USER_STATUS_VIEWS[status];
}
