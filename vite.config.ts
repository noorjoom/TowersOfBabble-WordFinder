import { defineConfig } from 'vitest/config';

// Files in data/ are served as static files at the site root
// (e.g. /units.json) so the browser can fetch them at startup.
//
// BASE_PATH sets the URL prefix the site is served under. GitHub Pages project sites live at
// /<repo-name>/, so the deploy workflow builds with BASE_PATH=/TowersOfBabble-WordFinder/.
// Local dev, tests and preview default to "/".
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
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
