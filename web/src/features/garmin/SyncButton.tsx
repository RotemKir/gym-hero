import { Button } from '../../ui/Button.tsx';
import { useIsSyncing, useRefreshWhenSyncEnds, useStartSync, useSyncRuns } from './use-sync.ts';

export function SyncButton() {
  const { mutate } = useStartSync();
  const isSyncing = useIsSyncing();
  const { data } = useSyncRuns();
  useRefreshWhenSyncEnds(data?.isRunning);
  const busy = isSyncing || data?.isRunning === true;

  return (
    <Button disabled={busy} isBusy={busy} onClick={() => mutate()}>
      {busy ? 'Syncing...' : 'Sync'}
    </Button>
  );
}
