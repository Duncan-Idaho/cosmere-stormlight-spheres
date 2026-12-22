// Décharge (#21) : le bouton du MJ, miroir de la highstorm, par le geste réel.
import type { Page } from '@playwright/test';
import { ALLY, FOE, HERO } from './content';
import { expect, test } from './fixtures';
import { cards, clickUse, investiture, partyTool, selectTokens } from './play';
import { prepareCombat, createActors } from './seed';

const tool = (page: Page) => page.locator('[data-tool="csphDischarge"]');

/** Sphères d'un acteur : « état:image » → quantité, et nombre de piles. */
const spheres = (page: Page, name: string) =>
  page.evaluate((name) => {
    const items = game.actors.getName(name).items.filter((i: any) => i.type === 'loot');
    const result: Record<string, number> = {};
    for (const item of items) {
      const image = /([a-z]+)\.(webp|svg)$/.exec(item.img)![1];
      const key = `${item.system.price.currency}:${image}`;
      result[key] = (result[key] ?? 0) + item.system.quantity;
    }
    return { result, piles: items.length };
  }, name);

test('Décharge : jetons choisis, annulation, groupe, Breathe Stormlight, highstorm, MJ seulement', async ({
  gm,
  player,
}) => {
  const hero = await createActors(gm);
  await prepareCombat(gm);
  await gm.evaluate(
    async ({ hero, ally, foe }) => {
      const give = (name: string, items: unknown[]) =>
        game.actors.getName(name).createEmbeddedDocuments('Item', items);
      const sphere = (img: string, quantity: number, currency: string) => ({
        name: `Test ${img}`,
        type: 'loot',
        img: `icons/svg/${img}`,
        system: { isMoney: true, quantity, price: { value: 1, currency } },
      });
      await give(hero, [
        sphere('sphere_diamond_mark.webp', 2, 'spheres'),
        sphere('sphere_diamond_mark.webp', 1, 'dun'),
        sphere('coins.svg', 3, 'spheres'),
      ]);
      await give(ally, [sphere('sphere_diamond_broam.webp', 1, 'spheres')]);
      await give(foe, [sphere('sphere_diamond_mark.webp', 4, 'spheres')]);
      await game.actors.getName(hero).update({ 'system.resources.inv.value': 3 });
    },
    { hero: HERO, ally: ALLY, foe: FOE },
  );
  await expect.poll(async () => (await spheres(gm, HERO)).piles).toBe(3);
  const before = await spheres(gm, HERO);

  await expect(tool(gm)).toBeVisible();
  await expect(tool(player)).toHaveCount(0);

  // Annuler ne change rien.
  await selectTokens(gm, [HERO]);
  const messages = await gm.locator('#chat .message').count();
  await partyTool(gm, 'discharge', 'no');
  expect(await spheres(gm, HERO)).toEqual(before);
  await expect(gm.locator('#chat .message')).toHaveCount(messages);

  // Un jeton choisi : seul son personnage est visé ; toute taille, inconnue comprise ; les piles se regroupent.
  await tool(gm).click();
  const dialog = gm.locator('dialog .csph-discharge');
  await expect(dialog).toContainText(`${HERO} — 5 charged`);
  await expect(dialog).not.toContainText(ALLY);
  await gm
    .locator('dialog')
    .filter({ has: gm.locator('.csph-discharge') })
    .locator('button[data-action="yes"]')
    .click();
  await expect(dialog).toHaveCount(0);
  const drained = { result: { 'dun:mark': 3, 'dun:coins': 3 }, piles: 2 };
  await expect.poll(() => spheres(gm, HERO)).toEqual(drained);
  expect(await investiture(gm, hero.uuid)).toBe(3);
  expect((await spheres(gm, ALLY)).result).toEqual({ 'spheres:broam': 1 });
  await expect(gm.locator('#chat .message .csph-discharge')).toContainText(`${HERO} (5)`);

  // Aucun jeton choisi : tout le groupe, sans l'adversaire.
  await selectTokens(gm, []);
  await partyTool(gm, 'discharge', 'yes');
  await expect.poll(async () => (await spheres(gm, ALLY)).result).toEqual({ 'dun:broam': 1 });
  await expect(gm.locator('#chat .message .csph-discharge')).toHaveCount(2);
  expect((await spheres(gm, FOE)).result).toEqual({ 'spheres:mark': 4 });

  // Rien à vider : un avertissement, pas de dialogue ni de message.
  const count = await gm.locator('#chat .message').count();
  await gm.evaluate(() => void ui.notifications.clear());
  await tool(gm).click();
  await expect(
    gm.locator('#notifications .notification.warning').filter({ hasText: 'no charged sphere' }),
  ).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(gm.locator('#chat .message')).toHaveCount(count);

  // Breathe Stormlight est refusée ; après une highstorm, elle marche de nouveau.
  await clickUse(player, hero.breathe);
  await expect(
    player.locator('#notifications .notification.warning').filter({ hasText: 'No charged sphere' }),
  ).toBeVisible();
  expect(await cards(gm, hero.breathe)).toBe(0);
  expect(await investiture(gm, hero.uuid)).toBe(3);

  await partyTool(gm, 'highstorm', 'yes');
  await expect
    .poll(async () => (await spheres(gm, HERO)).result)
    .toEqual({ 'spheres:mark': 3, 'spheres:coins': 3 });
  expect(await investiture(gm, hero.uuid)).toBe(3);
  await clickUse(player, hero.breathe);
  await expect.poll(() => investiture(gm, hero.uuid)).toBe(6);
});
