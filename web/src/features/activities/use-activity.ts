import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { fetchActivity } from './activities-api.ts';
import { toDetailApiQuery } from './activity-filters.ts';

// The page and the title panel buttons share this query, so React Query fetches it once.
export function useActivity(id: string) {
  const [search] = useSearchParams();
  return useQuery({
    queryKey: ['activity', id, toDetailApiQuery(search)],
    queryFn: () => fetchActivity(id, search),
    retry: false,
  });
}
