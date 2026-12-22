// J1.8 : le parcours entier (début de rencontre, Breathe Stormlight, highstorm, bascule depuis l'équipement), en MJ et
// en joueur, avec et sans Advanced Encounters ; la valeur totale des sphères n'y change jamais.
import type { Page } from '@playwright/test';
import { ENCOUNTERS_ID, HERO, WITH_ENCOUNTERS } from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import { actionsLeft, cards, clickStartCombat, clickUse, investiture, openSheet } from './play';
import { prepareCombat, createActors } from './seed';

const sphere = (size: string, quantity: number, currency = 'spheres') => ({
  name: `Test diamond ${size}`,
  type: 'loot',
  img: `icons/svg/sphere_diamond_${size}.webp`,
  system: { isMoney: true, quantity, price: { value: 1, currency } },
});

/** Valeur d'une sphère selon sa taille, quel que soit son état ; l'unité n'a pas d'importance, seule la somme compte. */
const WEIGHTS = { chip: 1, mark: 5, broam: 20 } as const;

/** « état:taille » → quantité, valeur totale et nombre de piles des sphères du héros. */
const spheres = (page: Page) =>
  page.evaluate(
    ({ name, weights }) => {
      const items = game.actors.getName(name).items.filter((i: any) => i.type === 'loot');
      const result: Record<string, number> = {};
      let value = 0;
      for (const item of items) {
        const size = /_(chip|mark|broam)\.webp$/.exec(item.img)![1] as keyof typeof weights;
        const key = `${item.system.price.currency}:${size}`;
        result[key] = (result[key] ?? 0) + item.system.quantity;
        value += item.system.quantity * weights[size];
      }
      return { result, value };
    },
    { name: HERO, weights: WEIGHTS },
  );

const TOTAL = 2 * WEIGHTS.mark + WEIGHTS.broam + 7 * WEIGHTS.chip;

const tool = (page: Page) => page.locator('[data-tool="csphHighstorm"]');
const yes = (page: Page) =>
  page
    .locator('dialog')
    .filter({ has: page.locator('.csph-highstorm') })
    .locator('button[data-action="yes"]');

for (const withEncounters of [false, true]) {
  test.describe(
    withEncounters ? 'avec Advanced Encounters' : 'sans Advanced Encounters',
    { tag: withEncounters ? WITH_ENCOUNTERS : [] },
    () => {
      test.use({ extraModules: withEncounters ? [ENCOUNTERS_ID] : [] });

      for (const who of ['gm', 'player'] as const) {
        test(`parcours en ${who === 'gm' ? 'MJ' : 'joueur'}`, async ({ gm, player }) => {
          const page = who === 'gm' ? gm : player;
          const hero = await createActors(gm);
          await gm.evaluate(
            async ({ uuid, items }) =>
              (await fromUuid(uuid)).createEmbeddedDocuments('Item', items),
            { uuid: hero.uuid, items: [sphere('mark', 2), sphere('broam', 1), sphere('chip', 7)] },
          );
          await expect.poll(async () => (await spheres(page)).value).toBe(TOTAL);
          await prepareCombat(gm);

          // Début de rencontre : 1 broam (4), 2 marks et 1 lot de 5 chips remplissent les 7 points.
          await clickStartCombat(gm);
          await expect.poll(() => investiture(gm, hero.uuid)).toBe(7);
          await expect
            .poll(async () => (await spheres(gm)).result)
            .toEqual({ 'dun:mark': 2, 'dun:broam': 1, 'dun:chip': 5, 'spheres:chip': 2 });
          expect((await spheres(gm)).value).toBe(TOTAL);
          if (withEncounters) {
            await gm.evaluate(
              async (name) =>
                game.combat.setCurrentTurnFromCombatant(
                  game.combat.combatants.find((c: any) => c.name === name),
                ),
              HERO,
            );
            await expect.poll(() => actionsLeft(page)).toBe(3);
          }

          // Highstorm : tout redevient chargé, l'investiture ne bouge pas.
          await gm.evaluate(() => canvas.tokens.releaseAll());
          await tool(gm).click();
          await yes(gm).click();
          await expect
            .poll(async () => (await spheres(gm)).result)
            .toEqual({ 'spheres:mark': 2, 'spheres:broam': 1, 'spheres:chip': 7 });
          expect((await spheres(gm)).value).toBe(TOTAL);
          expect(await investiture(gm, hero.uuid)).toBe(7);

          // Breathe Stormlight en rencontre : 1 broam et 2 marks rendent les 6 points manquants.
          await gm.evaluate(
            async (uuid) => (await fromUuid(uuid)).update({ 'system.resources.inv.value': 1 }),
            hero.uuid,
          );
          await expect.poll(() => investiture(page, hero.uuid)).toBe(1);
          await clickUse(page, hero.breathe);
          await expect.poll(() => investiture(gm, hero.uuid)).toBe(7);
          await expect
            .poll(async () => (await spheres(gm)).result)
            .toEqual({ 'dun:mark': 2, 'dun:broam': 1, 'spheres:chip': 7 });
          expect((await spheres(gm)).value).toBe(TOTAL);
          await expect.poll(() => cards(gm, hero.breathe)).toBe(1);
          if (withEncounters) await expect.poll(() => actionsLeft(gm)).toBe(1);

          // Bascule depuis l'équipement : 3 des 7 chips chargés passent dun.
          const sheet = await openSheet(page, 'equipment');
          const rows = sheet.locator('app-actor-equipment-list li.item[data-item-id]');
          await rows
            .filter({ has: page.locator('.csph-state[data-state="charged"]') })
            .locator('.csph-toggle')
            .click();
          await page.locator('dialog .csph-dialog input[name="count"]').fill('3');
          await page.locator('dialog button[data-action="ok"]').click();
          await expect
            .poll(async () => (await spheres(gm)).result)
            .toEqual({ 'dun:mark': 2, 'dun:broam': 1, 'dun:chip': 3, 'spheres:chip': 4 });
          expect((await spheres(gm)).value).toBe(TOTAL);
          expect(await investiture(gm, hero.uuid)).toBe(7);
        });
      }
    },
  );
}

test.describe('avec Advanced Encounters, action annulée', { tag: WITH_ENCOUNTERS }, () => {
  test.use({ extraModules: [ENCOUNTERS_ID] });

  for (const who of ['gm', 'player'] as const) {
    test(`rien à drainer, ou investiture pleine : aucune action dépensée, en ${who === 'gm' ? 'MJ' : 'joueur'}`, async ({
      gm,
      player,
    }) => {
      const page = who === 'gm' ? gm : player;
      const hero = await createActors(gm);
      await prepareCombat(gm);
      await clickStartCombat(gm);
      await gm.evaluate(
        async (name) =>
          game.combat.setCurrentTurnFromCombatant(
            game.combat.combatants.find((c: any) => c.name === name),
          ),
        HERO,
      );
      await expect.poll(() => actionsLeft(page)).toBe(3);

      // Rien à drainer.
      await clickUse(page, hero.breathe);
      await settled(page, gm);
      expect(await actionsLeft(gm)).toBe(3);
      expect(await cards(gm, hero.breathe)).toBe(0);
      expect(await investiture(gm, hero.uuid)).toBe(0);

      // Des sphères, mais l'investiture est pleine.
      await gm.evaluate(
        async ({ uuid, items }) => {
          const actor = await fromUuid(uuid);
          await actor.createEmbeddedDocuments('Item', items);
          await actor.update({ 'system.resources.inv.value': 7 });
        },
        { uuid: hero.uuid, items: [sphere('mark', 2)] },
      );
      await expect.poll(async () => (await spheres(page)).value).toBe(2 * WEIGHTS.mark);
      await clickUse(page, hero.breathe);
      await settled(page, gm);
      expect(await actionsLeft(gm)).toBe(3);
      expect(await cards(gm, hero.breathe)).toBe(0);
      expect((await spheres(gm)).result).toEqual({ 'spheres:mark': 2 });

      // Témoin : une fois l'investiture entamée, l'action passe et coûte ses 2 actions.
      await gm.evaluate(
        async (uuid) => (await fromUuid(uuid)).update({ 'system.resources.inv.value': 5 }),
        hero.uuid,
      );
      await clickUse(page, hero.breathe);
      await expect.poll(() => investiture(gm, hero.uuid)).toBe(7);
      await expect.poll(() => actionsLeft(gm)).toBe(1);
      expect(await cards(gm, hero.breathe)).toBe(1);
    });
  }
});

test.describe(
  'avec Advanced Encounters, sphères chargées en rencontre',
  { tag: WITH_ENCOUNTERS },
  () => {
    test.use({ extraModules: [ENCOUNTERS_ID] });

    for (const who of ['gm', 'player'] as const) {
      test(`investiture à 0, sphères chargées : remplie, 2 actions décomptées, valeur inchangée, en ${who === 'gm' ? 'MJ' : 'joueur'}`, async ({
        gm,
        player,
      }) => {
        const page = who === 'gm' ? gm : player;
        const hero = await createActors(gm);
        await prepareCombat(gm);
        await clickStartCombat(gm);
        // Le début de rencontre remplit déjà le héros (ici sans sphères : rien) ; il reçoit ensuite ses sphères.
        await gm.evaluate(
          async ({ uuid, items, name }) => {
            await (await fromUuid(uuid)).createEmbeddedDocuments('Item', items);
            await game.combat.setCurrentTurnFromCombatant(
              game.combat.combatants.find((c: any) => c.name === name),
            );
          },
          { uuid: hero.uuid, items: [sphere('mark', 3), sphere('broam', 4)], name: HERO },
        );
        const total = 3 * WEIGHTS.mark + 4 * WEIGHTS.broam;
        await expect.poll(async () => (await spheres(page)).value).toBe(total);
        expect(await investiture(gm, hero.uuid)).toBe(0);
        await expect.poll(() => actionsLeft(page)).toBe(3);

        await clickUse(page, hero.breathe);
        await expect.poll(() => investiture(gm, hero.uuid)).toBe(7);
        await expect.poll(() => cards(gm, hero.breathe)).toBe(1);
        await expect.poll(() => actionsLeft(gm)).toBe(1);
        // 1 broam et 3 marks : 7 points sans perte.
        await expect
          .poll(async () => (await spheres(gm)).result)
          .toEqual({ 'dun:mark': 3, 'dun:broam': 1, 'spheres:broam': 3 });
        expect((await spheres(gm)).value).toBe(total);
      });
    }
  },
);
