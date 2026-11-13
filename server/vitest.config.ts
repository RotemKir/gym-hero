import { defineConfig } from 'vitest/config';
import { TEST_DATABASE_COUNT } from './test/test-database.ts';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Entrypoints that only wire things together and run on import.
      exclude: ['src/**/*.test.ts', 'src/main.ts', 'src/db/run-migrations.ts'],
      thresholds: { lines: 80, branches: 80, 'src/services/**': { lines: 90, branches: 90 } },
    },
    projects: [
      {
        test: {
          name: 'unit',
          include: ['src/**/*.test.ts'],
          exclude: ['src/**/*.integration.test.ts'],
          // Unit tests share no state, so skipping isolation avoids re-importing dependencies per file.
          isolate: false,
        },
      },
      {
        test: {
          name: 'integration',
          include: ['src/**/*.integration.test.ts'],
          // Each worker has its own test database (see test/test-database.ts), so files can run in parallel.
          maxWorkers: TEST_DATABASE_COUNT,
          // Projects with different maxWorkers must run in separate groups, one after the other.
          sequence: { groupOrder: 1 },
          globalSetup: ['test/global-setup.ts'],
        },
      },
    ],
  },
});
