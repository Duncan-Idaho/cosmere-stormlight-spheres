import { defineConfig } from '@playwright/test';
import { OFFICIAL, WITH_ENCOUNTERS } from './tests/e2e/content';

// Banc e2e, sur le poste seulement : par le service de bancs (tests/e2e/kit/), voir CLAUDE.md, « Bancs ».
export default defineConfig({
  testDir: 'tests/e2e',
  // Demande le vrai Handbook : hors du banc ordinaire, où la doublure prend sa place.
  testIgnore: OFFICIAL ? [] : ['**/official.spec.ts'],
  globalSetup: './tests/e2e/global-setup.ts',
  // Un banc = un monde : les essais passent un par un.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  // Le reporter du kit envoie l'avancement au service.
  reporter: [['list'], ['./tests/e2e/kit/reporter.mjs']],
  outputDir: 'test-results',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 30_000,
    // Le canevas de Foundry sur la carte graphique : sans écran, Chromium le dessine sinon en logiciel, très lentement.
    launchOptions:
      process.platform === 'win32'
        ? {
            args: [
              '--use-angle=d3d11',
              '--enable-gpu',
              '--ignore-gpu-blocklist',
              '--enable-gpu-rasterization',
            ],
          }
        : {},
  },
  // Changer les modules actifs recharge les pages : les essais avec Advanced Encounters sont joués ensemble, à la fin.
  projects: [
    { name: 'sans-ae', grepInvert: new RegExp(WITH_ENCOUNTERS) },
    { name: 'avec-ae', grep: new RegExp(WITH_ENCOUNTERS) },
  ],
});
