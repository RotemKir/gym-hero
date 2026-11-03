import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // The CLIs only read files and run git or docker around the tested functions.
      exclude: ['src/**/*.test.ts', 'src/version-bump.ts', 'src/compose.ts'],
      thresholds: { lines: 80, branches: 80 },
    },
  },
});
