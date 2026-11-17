import { activityTypeLabel } from '@gym-hero/shared';

const APP_NAME = 'Gym Hero';

// The tab and the history entries name the page. A details page names the activity type once it
// has loaded. The DEV prefix tells a native dev run from the Docker instance.
export function pageTitle(
  pathname: string,
  activityType: string | null,
  isDev: boolean,
  userName: string | null = null,
): string {
  const section = pathname.startsWith('/garmin')
    ? 'Garmin'
    : pathname.startsWith('/charts')
      ? 'Charts'
      : pathname.startsWith('/exercises')
        ? 'Exercises'
        : pathname.startsWith('/users/')
          ? (userName ?? 'Users')
          : pathname.startsWith('/users')
            ? 'Users'
            : pathname.startsWith('/activities/')
              ? activityType === null
                ? 'Activity'
                : activityTypeLabel(activityType)
              : pathname.startsWith('/activities')
                ? 'Activities'
                : null;
  const title = section === null ? APP_NAME : `${section} - ${APP_NAME}`;
  return isDev ? `DEV - ${title}` : title;
}
