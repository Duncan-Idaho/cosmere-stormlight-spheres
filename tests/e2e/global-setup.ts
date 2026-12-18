// Instance neuve, module construit et modules du banc liés, monde semé.
// La fonction rendue arrête l'instance (par pid) ; E2E_KEEP=1 la laisse en marche, E2E_URL=<adresse> la reprend.
import { chromium } from '@playwright/test';
import { GM, PLAYER } from './content';
import { join, leave } from './foundry';
import { startInstance } from './instance';
import { seedWorld } from './seed';

export default async function globalSetup(): Promise<() => void> {
  if (process.env.E2E_URL) {
    process.env.E2E_BASE_URL = process.env.E2E_URL;
    return () => undefined;
  }
  // dist/ : le module construit (`npm run build`, fait par le script npm du banc).
  const instance = startInstance([
    'dist',
    'tests/e2e/modules/handbook',
    'tests/e2e/modules/approche',
  ]);
  try {
    // Lu par la configuration dans les processus des essais.
    process.env.E2E_BASE_URL = instance.url;
    const browser = await chromium.launch();
    try {
      const gm = await join(browser, instance.url, GM);
      await seedWorld(gm.page);
      await leave(gm);
    } finally {
      await browser.close();
    }
  } catch (error) {
    instance.stop();
    throw error;
  }

  return () => {
    if (process.env.E2E_KEEP) {
      console.log(
        `\nInstance « ${instance.name} » laissée en marche : ${instance.url}/join\n` +
          `Utilisateurs sans mot de passe : ${GM}, ${PLAYER}.\n`,
      );
    } else {
      instance.stop();
    }
  };
}
