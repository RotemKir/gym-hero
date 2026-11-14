import { useEffect } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useActivity } from '../features/activities/use-activity.ts';
import { pageTitle } from './page-title.ts';

function useTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}

function RouteTitle({ pathname }: { pathname: string }) {
  useTitle(pageTitle(pathname, null, import.meta.env.DEV));
  return null;
}

// The details page shares its query with the page and the title panel, so this adds no request.
function DetailsTitle({ pathname, id }: { pathname: string; id: string }) {
  const { data } = useActivity(id);
  useTitle(pageTitle(pathname, data?.type ?? null, import.meta.env.DEV));
  return null;
}

export function DocumentTitle() {
  const { pathname } = useLocation();
  const { id } = useParams();
  return id && pathname.startsWith('/activities/') ? (
    <DetailsTitle pathname={pathname} id={id} />
  ) : (
    <RouteTitle pathname={pathname} />
  );
}
