import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    globalSetup: ['test/global-setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Entrypoints that only wire things together and run on import; the empty schema is task 3's.
      exclude: ['src/**/*.test.ts', 'src/main.ts', 'src/db/run-migrations.ts', 'src/db/schema.ts'],
      // The 90% threshold for src/services is added with the first service (task 3 onwards).
      thresholds: { lines: 80, branches: 80 },
    },
  },
});
