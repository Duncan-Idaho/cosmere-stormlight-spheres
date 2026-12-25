// Démarrage sans le module d'essai du banc (#56) : celui du socle a masqué une panne au démarrage, essais verts et
// module inutilisable dans un vrai Foundry. Ici, rien d'autre que les modules d'une table.
import type { Page } from '@playwright/test';
import { ESSAIS_ID, MODULE_ID, SOCLE_ID } from './content';
import { expect, test } from './fixtures';
import { attendrePret } from './kit/foundry.mjs';
import { clickStartCombat, investiture } from './play';
import { createActors, prepareCombat } from './seed';

async function setEssais(gm: Page, others: Page, active: boolean): Promise<void> {
  await gm.evaluate(
    async ({ id, active }) => {
      const config = game.settings.get('core', 'moduleConfiguration');
      await game.settings.set('core', 'moduleConfiguration', { ...config, [id]: active });
    },
    { id: ESSAIS_ID, active },
  );
  for (const page of [gm, others]) {
    await page.reload();
    await attendrePret(page);
  }
}

for (const socle of [false, true]) {
  test.describe(socle ? 'avec le socle' : 'sans le socle', () => {
    test.use({ extraModules: socle ? [SOCLE_ID] : [] });

    test('démarre sans le module d’essai et remplit au début de la rencontre', async ({
      gm,
      player,
    }) => {
      await setEssais(gm, player, false);
      try {
        const found = await gm.evaluate(
          ({ id, essais }) => ({
            essais: game.modules.get(essais).active,
            api: typeof game.modules.get(id).api?.drainActor,
          }),
          { id: MODULE_ID, essais: ESSAIS_ID },
        );
        expect(found).toEqual({ essais: false, api: 'function' });
        const hero = await createActors(gm);
        await gm.evaluate(async (uuid) => {
          await (
            await fromUuid(uuid)
          ).createEmbeddedDocuments('Item', [
            {
              name: 'Test diamond mark',
              type: 'loot',
              img: 'icons/svg/sphere_diamond_mark.webp',
              system: { isMoney: true, quantity: 3, price: { value: 1, currency: 'spheres' } },
            },
          ]);
        }, hero.uuid);
        await prepareCombat(gm);
        await clickStartCombat(gm);
        await expect.poll(() => investiture(player, hero.uuid)).toBe(3);
      } finally {
        await setEssais(gm, player, true);
      }
    });
  });
}
