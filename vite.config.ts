import { defineConfig } from 'vitest/config';

// Files in data/ are served as static files at the site root
// (e.g. /units.json) so the browser can fetch them at startup.
export default defineConfig({
  publicDir: 'data',
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 60_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/main.ts', 'src/ui/**'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
