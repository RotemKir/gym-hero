import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { HealthPage } from './pages/HealthPage.tsx';
import { DevBanner } from './ui/DevBanner.tsx';
import './ui/tokens.css';
import './ui/base.css';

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
          <Route path="/" element={<HealthPage />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
