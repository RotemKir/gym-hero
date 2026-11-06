import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Integration tests share one test database and truncate it, so files must not overlap.
    fileParallelism: false,
    globalSetup: ['test/global-setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Entrypoints that only wire things together and run on import.
      exclude: ['src/**/*.test.ts', 'src/main.ts', 'src/db/run-migrations.ts'],
      thresholds: { lines: 80, branches: 80, 'src/services/**': { lines: 90, branches: 90 } },
    },
  },
});
