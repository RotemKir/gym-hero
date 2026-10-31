import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    return { plugins: [react()] };
  }
  const { PORT, WEB_PORT } = { ...loadEnv(mode, '..', ''), ...process.env };
  if (!PORT || !WEB_PORT) {
    throw new Error('PORT and WEB_PORT must be set in .env, .env.development or the environment');
  }
  return {
    plugins: [react()],
    // strictPort: fail instead of silently moving to another port when it is taken.
    server: {
      port: Number(WEB_PORT),
      strictPort: true,
      proxy: { '/api': `http://localhost:${PORT}` },
    },
  };
});
