import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useParams } from 'react-router-dom';
import { fetchUser, userKey } from '../features/users/users-api.ts';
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

// The user page shares its query with the page, so this adds no request.
function UserTitle({ pathname, id }: { pathname: string; id: string }) {
  const { data } = useQuery({ queryKey: userKey(id), queryFn: () => fetchUser(id) });
  useTitle(pageTitle(pathname, null, import.meta.env.DEV, data?.name ?? null));
  return null;
}

export function DocumentTitle() {
  const { pathname } = useLocation();
  const { id } = useParams();
  if (id && pathname.startsWith('/users/')) {
    return <UserTitle pathname={pathname} id={id} />;
  }
  return id && pathname.startsWith('/activities/') ? (
    <DetailsTitle pathname={pathname} id={id} />
  ) : (
    <RouteTitle pathname={pathname} />
  );
}
