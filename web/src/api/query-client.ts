import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { showErrorToast } from '../ui/toast-store.ts';

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: {
      // A background refresh that fails stays quiet when the page already has data, such as a poll.
      quietWhenRefreshing?: boolean;
    };
  }
}

export function isQuietFailure(
  meta: { quietWhenRefreshing?: boolean } | undefined,
  hasData: boolean,
): boolean {
  return meta?.quietWhenRefreshing === true && hasData;
}

// Every failed query and mutation raises the error toast at once.
// The Workout autosave does not go through these caches. It keeps its own "Not saved, retrying" message.
export function createQueryClient(): QueryClient {
  return new QueryClient({
    // No retries, so a failure shows its toast at once and a page never waits on backoff.
    defaultOptions: { queries: { retry: false } },
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (!isQuietFailure(query.meta, query.state.data !== undefined)) {
          showErrorToast(error);
        }
      },
    }),
    mutationCache: new MutationCache({ onError: (error) => showErrorToast(error) }),
  });
}
