import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useCurrentUser } from '../users/use-current-user.ts';
import { fetchActivity } from './activities-api.ts';
import { toDetailApiQuery } from './activity-filters.ts';

// The page and the title panel buttons share this query, so React Query fetches it once.
export function useActivity(id: string) {
  const [search] = useSearchParams();
  const { userId } = useCurrentUser();
  return useQuery({
    queryKey: ['activity', userId, id, toDetailApiQuery(search)],
    queryFn: () => fetchActivity(userId ?? '', id, search),
    enabled: userId !== null,
  });
}
