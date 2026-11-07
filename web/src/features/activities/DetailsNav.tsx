import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../../ui/Button.tsx';
import { detailsPath, gridPath } from './activity-filters.ts';
import { useActivity } from './use-activity.ts';

// Back, Previous and Next sit in the title panel, left of Sync. The query string carries the grid's filters and page.
export function DetailsNav() {
  const { id = '' } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const { data } = useActivity(id);

  const go = (target: string | null | undefined) => {
    if (target) {
      void navigate(detailsPath(target, search));
    }
  };

  return (
    <>
      <Button onClick={() => void navigate(gridPath(search))}>{'<- Back'}</Button>
      <Button disabled={!data?.previousId} onClick={() => go(data?.previousId)}>
        {'< Previous'}
      </Button>
      <Button disabled={!data?.nextId} onClick={() => go(data?.nextId)}>
        {'Next >'}
      </Button>
    </>
  );
}
