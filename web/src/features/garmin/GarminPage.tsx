import type { SyncRun } from '@gym-hero/shared';
import { formatDateTime, formatDuration } from '../../ui/format.ts';
import { Panel } from '../../ui/Panel.tsx';
import { StatusIndicator } from '../../ui/StatusIndicator.tsx';
import { NoUserPicked } from '../users/NoUserPicked.tsx';
import { useCurrentUser } from '../users/use-current-user.ts';
import { deriveSyncStatus, type StatusTone } from './sync-status.ts';
import { useIsSyncing, useSyncRuns } from './use-sync.ts';

function runTone(run: SyncRun): StatusTone {
  return run.isSuccess ? 'synced' : 'error';
}

export function GarminPage() {
  const { userId, isLoading: isLoadingUser } = useCurrentUser();
  const { data, isPending } = useSyncRuns(userId);
  const isSyncing = useIsSyncing();

  const status = data ? deriveSyncStatus(data, isSyncing) : null;
  const runs = data?.runs ?? [];

  return (
    <>
      <Panel>
        <h2 className="visually-hidden">Sync status</h2>
        {status && (
          <div className="status-bar">
            <div className="status-fields">
              <div className="status-field">
                <span className="status-field-label">Status:</span>
                <StatusIndicator tone={status.tone} label={status.label} />
              </div>
              <div className="status-field">
                <span className="status-field-label">Last sync:</span>
                <span className="status-field-value">{status.lastSync}</span>
              </div>
              <div className="status-field">
                <span className="status-field-label">Last result:</span>
                <span className="status-field-value">{status.lastResult}</span>
              </div>
            </div>
          </div>
        )}
        {status?.error && (
          <p className="error-message" role="alert">
            {status.error}
          </p>
        )}
      </Panel>

      <Panel className="panel-fill">
        <h2 className="panel-title">Runs</h2>
        {isLoadingUser || (userId !== null && isPending) ? (
          <p className="empty-state">Loading...</p>
        ) : userId === null ? (
          <NoUserPicked />
        ) : runs.length === 0 ? (
          <p className="empty-state">No sync runs yet.</p>
        ) : (
          <div className="grid-scroll">
            <table className="data-table">
              <thead>
                <tr className="data-table-header-row">
                  <th className="data-table-header-cell">Started</th>
                  <th className="data-table-header-cell">Duration</th>
                  <th className="data-table-header-cell">Status</th>
                  <th className="data-table-header-cell data-table-header-cell-number">New</th>
                  <th className="data-table-header-cell data-table-header-cell-number">Updated</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr className="data-table-row" key={run.id}>
                    <td className="data-table-cell">{formatDateTime(run.startedAt)}</td>
                    <td className="data-table-cell">
                      {formatDuration(run.startedAt, run.finishedAt)}
                    </td>
                    <td className="data-table-cell">
                      <StatusIndicator
                        tone={runTone(run)}
                        label={run.isSuccess ? 'Synced' : 'Error'}
                      />
                    </td>
                    <td className="data-table-cell data-table-cell-number">{run.newCount}</td>
                    <td className="data-table-cell data-table-cell-number">{run.updatedCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
