import { defineConfig } from '@playwright/test';

// `npm run recette` : le monde que l'humain essaie à la main, voir CLAUDE.md.
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: 'recette.open.ts',
  workers: 1,
  timeout: 600_000,
  reporter: 'line',
  outputDir: 'test-results',
});
