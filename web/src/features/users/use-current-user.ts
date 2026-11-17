import { useEffect, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { resolveUserId, selectedUserStore } from './selected-user.ts';
import { fetchUsers, USERS_KEY } from './users-api.ts';

export interface CurrentUser {
  // The picked user, or null when none is picked or the remembered one no longer exists.
  userId: string | null;
  // True until the user list has loaded, so a page shows Loading instead of "No user picked".
  isLoading: boolean;
}

export function useRememberedUserId(): string | null {
  return useSyncExternalStore(
    (listener) => selectedUserStore.subscribe(listener),
    () => selectedUserStore.get(),
  );
}

// The list is the one the Users page and the selector share, so this adds no request.
export function useCurrentUser(): CurrentUser {
  const remembered = useRememberedUserId();
  const { data, isPending } = useQuery({ queryKey: USERS_KEY, queryFn: fetchUsers });
  const userId = resolveUserId(remembered, data?.items);

  // A removed user is forgotten, so the choice does not come back if the id is ever reused.
  useEffect(() => {
    if (data && remembered !== null && userId === null) {
      selectedUserStore.set(null);
    }
  }, [data, remembered, userId]);

  return { userId, isLoading: isPending };
}
