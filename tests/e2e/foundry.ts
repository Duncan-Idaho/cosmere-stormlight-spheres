// Attentes d'état dans une page Foundry.
import type { Page } from '@playwright/test';
import { ESSAIS_ID } from './content';

/**
 * Attend que chaque page n'ait plus rien en cours (module d'essai `modules/essais/`), dans l'ordre donné : d'abord
 * celle qui a fait le geste, puis celle qui observe. Pour vérifier que « rien ne se passe » sans attente fixe.
 */
export async function settled(...pages: Page[]): Promise<void> {
  for (const page of pages) {
    const quiet = await page.evaluate(
      (id) => game.modules.get(id).api.auRepos(10_000) as Promise<boolean>,
      ESSAIS_ID,
    );
    if (!quiet) throw new Error('pas de repos après 10 s : un gestionnaire attend encore');
  }
}
