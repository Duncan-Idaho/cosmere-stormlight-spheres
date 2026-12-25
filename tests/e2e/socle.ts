// Le socle (Cosmere Enhanced System) dans un essai : quelles règles en auto, et son offre d'actions écartée.
import type { Page } from '@playwright/test';
import { SOCLE_ID } from './content';

/** Les règles en auto (les autres en manuel). Ferme l'offre d'actions, faite au MJ à son premier chargement. */
export async function automate(
  gm: Page,
  poser: (key: string, value: unknown) => Promise<void>,
  rules: string[],
): Promise<void> {
  await poser(`${SOCLE_ID}.automation`, {
    default: 'manual',
    rules: Object.fromEntries(rules.map((rule) => [rule, 'auto'])),
  });
  await poser(`${SOCLE_ID}.actionsOffered`, 'yes');
  await gm.evaluate(async () => {
    for (const app of foundry.applications.instances.values()) {
      if (app.constructor.name.includes('Dialog')) await app.close();
    }
  });
}
