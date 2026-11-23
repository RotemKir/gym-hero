import { Button } from '../../ui/Button.tsx';
import { useCurrentUser } from '../users/use-current-user.ts';
import {
  useIsAnySyncRunning,
  useIsSyncing,
  useRefreshWhenSyncEnds,
  useStartSync,
  useSyncRuns,
} from './use-sync.ts';

export function SyncButton() {
  const { mutate } = useStartSync();
  const isSyncing = useIsSyncing();
  const { userId } = useCurrentUser();
  const { data } = useSyncRuns(userId);
  useRefreshWhenSyncEnds(data?.isRunning);
  const isAnyRunning = useIsAnySyncRunning();
  // Only one sync runs at a time, so the button waits for a sync of any user.
  const busy = isSyncing || isAnyRunning || data?.isRunning === true;

  return (
    // No message when no user is picked. The selector next to it shows why.
    <Button
      disabled={busy || userId === null}
      isBusy={busy}
      onClick={() => userId !== null && mutate(userId)}
    >
      {busy ? 'Syncing...' : 'Sync'}
    </Button>
  );
}
