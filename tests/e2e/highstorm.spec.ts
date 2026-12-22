// Highstorm (#7) : le bouton du MJ, par le geste réel (clic sur l'outil, dialogue, confirmation).
import { ALLY, FOE, HERO } from './content';
import { expect, test } from './fixtures';
import { prepareCombat, createActors } from './seed';

const tool = (page: import('@playwright/test').Page) => page.locator('[data-tool="csphHighstorm"]');

/** Bouton de confirmation du dialogue du module. */
const yes = (page: import('@playwright/test').Page) =>
  page
    .locator('dialog')
    .filter({ has: page.locator('.csph-highstorm') })
    .locator('button[data-action="yes"]');

/** Sphères d'un acteur : « état:taille » → quantité, et nombre de piles. */
const spheres = (page: import('@playwright/test').Page, name: string) =>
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

const select = (page: import('@playwright/test').Page, names: string[]) =>
  page.evaluate((names) => {
    canvas.tokens.releaseAll();
    for (const token of canvas.tokens.placeables) {
      if (names.includes(token.actor.name)) token.control({ releaseOthers: false });
    }
  }, names);

test('Highstorm : jetons choisis, groupe, avertissement, MJ seulement', async ({ gm, player }) => {
  await createActors(gm);
  await prepareCombat(gm);
  await gm.evaluate(
    async ({ hero, ally, foe }) => {
      const give = (name: string, items: unknown[]) =>
        game.actors.getName(name).createEmbeddedDocuments('Item', items);
      await give(hero, [
        sphere('mark', 2, 'dun'),
        sphere('mark', 1, 'spheres'),
        sphere('chip', 3, 'dun'),
      ]);
      await give(ally, [sphere('broam', 1, 'dun'), sphere('mark', 2, 'dun', { other: { a: 1 } })]);
      await give(foe, [sphere('mark', 4, 'dun')]);
      await game.actors.getName(hero).update({ 'system.resources.inv.value': 3 });
      function sphere(size: string, quantity: number, currency: string, flags: object = {}) {
        return {
          name: `Test diamond ${size}`,
          type: 'loot',
          img: `icons/svg/sphere_diamond_${size}.webp`,
          flags,
          system: { isMoney: true, quantity, price: { value: 1, currency } },
        };
      }
    },
    { hero: HERO, ally: ALLY, foe: FOE },
  );
  await expect.poll(async () => (await spheres(gm, HERO)).piles).toBe(3);

  // Le joueur n'a pas le bouton.
  await expect(tool(gm)).toBeVisible();
  await expect(tool(player)).toHaveCount(0);

  // Un jeton choisi : seul son personnage est visé.
  await select(gm, [HERO]);
  await tool(gm).click();
  const dialog = gm.locator('dialog .csph-highstorm');
  await expect(dialog).toContainText(HERO);
  await expect(dialog).not.toContainText(ALLY);
  await expect(dialog).not.toContainText(FOE);
  await yes(gm).click();
  // Le dialogue se ferme en s'animant : le suivant ne s'ouvre qu'après lui.
  await expect(dialog).toHaveCount(0);
  await expect
    .poll(async () => spheres(gm, HERO))
    .toEqual({
      result: { 'spheres:mark': 3, 'spheres:chip': 3 },
      piles: 2,
    });
  // L'investiture ne change pas ; l'allié n'est pas touché.
  expect(await gm.evaluate((n) => game.actors.getName(n).system.resources.inv.value, HERO)).toBe(3);
  expect((await spheres(gm, ALLY)).result).toEqual({ 'dun:broam': 1, 'dun:mark': 2 });
  await expect(
    gm.locator('#chat .message').filter({ hasText: HERO }).filter({ hasNotText: ALLY }),
  ).toHaveCount(1);

  // Aucun jeton choisi : tout le groupe, sans l'adversaire.
  await gm.evaluate(() => canvas.tokens.releaseAll());
  await tool(gm).click();
  await expect(dialog).toContainText(HERO);
  await expect(dialog).toContainText(ALLY);
  await expect(dialog).not.toContainText(FOE);
  await yes(gm).click();
  await expect(dialog).toHaveCount(0);
  await expect
    .poll(async () => (await spheres(gm, ALLY)).result)
    .toEqual({
      'spheres:broam': 1,
      'spheres:mark': 2,
    });
  // Les marks de l'allié portaient des flags d'un autre module : ils restent une pile à part.
  expect((await spheres(gm, ALLY)).piles).toBe(2);
  expect((await spheres(gm, FOE)).result).toEqual({ 'dun:mark': 4 });
  await expect(gm.locator('#chat .message').filter({ hasText: ALLY })).toHaveCount(1);

  // Rien à recharger : un avertissement, pas de dialogue ni de message.
  const messages = await gm.locator('#chat .message').count();
  await tool(gm).click();
  await expect(gm.locator('#notifications .notification.warning')).toHaveCount(1);
  await expect(gm.locator('dialog .csph-highstorm')).toHaveCount(0);
  await expect(gm.locator('#chat .message')).toHaveCount(messages);
});
