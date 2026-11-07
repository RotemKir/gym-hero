import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ActivitiesPage } from './features/activities/ActivitiesPage.tsx';
import { ActivityDetailsPage } from './features/activities/ActivityDetailsPage.tsx';
import { GarminPage } from './features/garmin/GarminPage.tsx';
import { AppLayout } from './layout/AppLayout.tsx';
import { DevBanner } from './ui/DevBanner.tsx';
import './ui/tokens.css';
import './ui/base.css';
import './ui/components.css';
import './ui/lists.css';
import './ui/sets.css';

if (import.meta.env.DEV) {
  document.title = `DEV - ${document.title}`;
}

const queryClient = new QueryClient();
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
            <Route path="garmin" element={<GarminPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
