import { Button } from '../../ui/Button.tsx';
import { useIsSyncing, useStartSync, useSyncRuns } from './use-sync.ts';

export function SyncButton() {
  const { mutate } = useStartSync();
  const isSyncing = useIsSyncing();
  const { data } = useSyncRuns();
  const busy = isSyncing || data?.isRunning === true;

  return (
    <Button variant="action" disabled={busy} onClick={() => mutate()}>
      {busy ? 'Syncing...' : 'Sync'}
    </Button>
  );
}
