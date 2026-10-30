import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    return { plugins: [react()] };
  }
  const { PORT } = { ...loadEnv(mode, '..', ''), ...process.env };
  if (!PORT) {
    throw new Error('PORT is not set in .env or the environment; the dev proxy needs it');
  }
  return {
    plugins: [react()],
    server: { proxy: { '/api': `http://localhost:${PORT}` } },
  };
});
