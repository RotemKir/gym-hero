import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { createQueryClient } from './api/query-client.ts';
import { ActivitiesPage } from './features/activities/ActivitiesPage.tsx';
import { ActivityDetailsPage } from './features/activities/ActivityDetailsPage.tsx';
import { ChartsPage } from './features/charts/ChartsPage.tsx';
import { ExerciseDetailPage } from './features/exercises/ExerciseDetailPage.tsx';
import { ExercisesPage } from './features/exercises/ExercisesPage.tsx';
import { UserDetailPage } from './features/users/UserDetailPage.tsx';
import { UsersPage } from './features/users/UsersPage.tsx';
import { GarminPage } from './features/garmin/GarminPage.tsx';
import { AppLayout } from './layout/AppLayout.tsx';
import { DevBanner } from './ui/DevBanner.tsx';
import { ToastRegion } from './ui/Toast.tsx';
import './ui/tokens.css';
import './ui/base.css';
import './ui/components.css';
import './ui/lists.css';
import './ui/sets.css';
import './ui/exercises.css';
import './ui/charts.css';
import './ui/users.css';

const queryClient = createQueryClient();
const root = document.getElementById('root');
if (!root) {
  throw new Error('Missing #root element');
}

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <DevBanner />
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/activities" replace />} />
            <Route path="activities" element={<ActivitiesPage />} />
            <Route path="activities/:id" element={<ActivityDetailsPage />} />
            <Route path="charts" element={<ChartsPage />} />
            <Route path="exercises" element={<ExercisesPage />} />
            <Route path="exercises/:id" element={<ExerciseDetailPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="users/:id" element={<UserDetailPage />} />
            <Route path="garmin" element={<GarminPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <ToastRegion />
    </QueryClientProvider>
  </StrictMode>,
);
