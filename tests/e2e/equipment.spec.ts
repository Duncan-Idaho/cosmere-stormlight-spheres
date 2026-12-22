// Équipement (#8) : état visible, bascule d'une pile ou d'une partie, regroupement ; par le geste réel.
import type { Page } from '@playwright/test';
import { FOE, HERO } from './content';
import { expect, test } from './fixtures';
import { openSheet } from './play';
import { createActors } from './seed';

const sphere = (size: string, quantity: number, currency: string) => ({
  name: `Test diamond ${size}`,
  type: 'loot',
  img: `icons/svg/sphere_diamond_${size}.webp`,
  system: { isMoney: true, quantity, price: { value: 1, currency } },
});

/** « état:taille » → quantité, et nombre de piles. */
const spheres = (page: Page, name: string) =>
  page.evaluate((name) => {
    const items = game.actors.getName(name).items.filter((i: any) => i.type === 'loot');
    const result: Record<string, number> = {};
    for (const item of items) {
      const size = /_(chip|mark|broam)\.webp$/.exec(item.img)![1];
      const key = `${item.system.price.currency}:${size}`;
      result[key] = (result[key] ?? 0) + item.system.quantity;
    }
    return { result, piles: items.length };
  }, name);

const give = (page: Page, name: string, items: unknown[]) =>
  page.evaluate(
    async ({ name, items }) => game.actors.getName(name).createEmbeddedDocuments('Item', items),
    { name, items },
  );

for (const who of ['gm', 'player'] as const) {
  test(`équipement : état et bascule en ${who === 'gm' ? 'MJ' : 'joueur'}`, async ({
    gm,
    player,
  }) => {
    const page = who === 'gm' ? gm : player;
    await createActors(gm);
    await give(gm, HERO, [
      sphere('mark', 5, 'spheres'),
      sphere('mark', 2, 'dun'),
      sphere('chip', 1, 'spheres'),
    ]);
    await expect.poll(async () => (await spheres(page, HERO)).piles).toBe(3);

    const sheet = await openSheet(page, 'equipment');
    const rows = sheet.locator('app-actor-equipment-list li.item[data-item-id]');
    // L'état se lit en texte sur chaque pile.
    await expect(rows.locator('.csph-state')).toHaveCount(3);
    await expect(rows.locator('.csph-state[data-state="dun"]')).toHaveText(/Dun/);
    await expect(rows.locator('.csph-state[data-state="charged"]').first()).toHaveText(/Charged/);

    // Une partie : 3 des 5 marks chargés passent dun et rejoignent la pile dun.
    const charged = rows
      .filter({ has: page.locator('.csph-state[data-state="charged"]') })
      .filter({ hasText: /\b5\b/ });
    await charged.locator('.csph-toggle').click();
    const dialog = page.locator('dialog .csph-dialog');
    await dialog.locator('input[name="count"]').fill('3');
    await page.locator('dialog button[data-action="ok"]').click();
    await expect(dialog).toHaveCount(0);
    await expect
      .poll(async () => spheres(page, HERO))
      .toEqual({ result: { 'spheres:mark': 2, 'dun:mark': 5, 'spheres:chip': 1 }, piles: 3 });
    await expect(rows.locator('.csph-state')).toHaveCount(3);

    // Une pile d'une seule sphère : bascule directe, sans dialogue.
    await rows
      .filter({ has: page.locator('.csph-state[data-state="charged"]') })
      .filter({ hasNotText: /\b2\b/ })
      .locator('.csph-toggle')
      .click();
    await expect
      .poll(async () => spheres(page, HERO))
      .toEqual({ result: { 'spheres:mark': 2, 'dun:mark': 5, 'dun:chip': 1 }, piles: 3 });

    // Retour : toute la pile dun redevient chargée, et se regroupe avec les marks chargés.
    await rows
      .filter({ has: page.locator('.csph-state[data-state="dun"]') })
      .filter({ hasText: /\b5\b/ })
      .locator('.csph-toggle')
      .click();
    await dialog.locator('input[name="count"]').fill('5');
    await page.locator('dialog button[data-action="ok"]').click();
    await expect(dialog).toHaveCount(0);
    await expect
      .poll(async () => spheres(page, HERO))
      .toEqual({ result: { 'spheres:mark': 7, 'dun:chip': 1 }, piles: 2 });
  });
}

test('équipement : sans droit, pas de commande ; adversaire inchangé', async ({ gm, player }) => {
  await createActors(gm);
  await give(gm, FOE, [sphere('mark', 2, 'dun')]);
  await give(gm, HERO, [sphere('mark', 2, 'dun')]);
  // Le joueur perd la propriété du personnage : il voit l'état, mais pas la commande.
  await gm.evaluate(async (name) => {
    const actor = game.actors.getName(name);
    const ownership: Record<string, number> = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER };
    for (const user of game.users) if (!user.isGM) ownership[user.id] = 2;
    await actor.update({ ownership });
  }, HERO);
  const sheet = await openSheet(player, 'equipment');
  await expect(sheet.locator('.csph-state')).toHaveCount(1);
  await expect(sheet.locator('.csph-toggle')).toHaveCount(0);

  const foe = await openSheet(gm, 'equipment', FOE);
  await expect(foe.locator('.csph-state, .csph-toggle')).toHaveCount(0);
});
