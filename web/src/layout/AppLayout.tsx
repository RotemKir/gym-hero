import { useQuery } from '@tanstack/react-query';
import { Outlet, useMatch } from 'react-router-dom';
import { fetchHealth } from '../api/health.ts';
import { DetailsNav } from '../features/activities/DetailsNav.tsx';
import { ExerciseBack } from '../features/exercises/ExerciseBack.tsx';
import { UserBack } from '../features/users/UserBack.tsx';
import { UserSelector } from '../features/users/UserSelector.tsx';
import { SyncButton } from '../features/garmin/SyncButton.tsx';
import { formatBuildInfo } from '../ui/build-info.ts';
import { Panel } from '../ui/Panel.tsx';
import { Wordmark } from '../ui/Wordmark.tsx';
import { DocumentTitle } from './DocumentTitle.tsx';
import { SideNav } from './SideNav.tsx';

export function AppLayout() {
  const { data: health } = useQuery({ queryKey: ['health'], queryFn: fetchHealth });
  // Long lists scroll inside one panel that fills the window (docs/design-brief.md).
  const isActivities = useMatch('/activities/*') !== null;
  const isGarmin = useMatch('/garmin') !== null;
  const isExerciseList = useMatch('/exercises') !== null;
  const isCharts = useMatch('/charts') !== null;
  const isUserList = useMatch('/users') !== null;
  const isUser = useMatch('/users/:id') !== null;
  const isExercise = useMatch('/exercises/:id') !== null;
  const fillsPage =
    isActivities || isGarmin || isExerciseList || isCharts || isExercise || isUserList || isUser;
  const isDetails = useMatch('/activities/:id') !== null;

  return (
    <div className={fillsPage ? 'page page-fill' : 'page'}>
      <DocumentTitle />
      <Panel as="header" className="title-panel">
        <h1>
          <Wordmark />
        </h1>
        <div className="title-panel-actions">
          {isDetails && <DetailsNav />}
          {isExercise && <ExerciseBack />}
          {isUser && <UserBack />}
          <SyncButton />
          <UserSelector />
        </div>
      </Panel>
      <div className="page-layout">
        <SideNav />
        <main className="page-content">
          <Outlet />
        </main>
      </div>
      {health && (
        <footer className="build-info">{formatBuildInfo(health.version, health.commit)}</footer>
      )}
    </div>
  );
}
