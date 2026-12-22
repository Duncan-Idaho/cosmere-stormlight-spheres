// J1.3 : Breathe Stormlight draine les sphères chargées, en joueur et en MJ, avec et sans Advanced Encounters.
import type { Page } from '@playwright/test';
import { BREATHE, ENCOUNTERS_ID, FOE, MODULE_ID, WITH_ENCOUNTERS } from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import { cards, clickUse, investiture } from './play';
import { createActors, setModules } from './seed';

const sphere = (size: string, quantity: number, currency = 'spheres', gem = 'diamond') => ({
  name: `Test ${gem} ${size}`,
  type: 'loot',
  img: `icons/svg/sphere_${gem}_${size}.webp`,
  system: { isMoney: true, quantity, price: { value: 1, currency } },
});

/** Investiture à `value` sur 5, et ces sphères dans l'inventaire. */
async function setup(gm: Page, value: number, items: object[]) {
  const hero = await createActors(gm);
  await gm.evaluate(
    async ({ uuid, value, items }) => {
      const actor = await fromUuid(uuid);
      await actor.update({
        'system.resources.inv': { value, max: { override: 5, useOverride: true } },
      });
      if (items.length) await actor.createEmbeddedDocuments('Item', items);
    },
    { uuid: hero.uuid, value, items },
  );
  return hero;
}

const totals = (page: Page, uuid: string) =>
  page.evaluate(async (uuid) => {
    const actor = await fromUuid(uuid);
    const result: Record<string, number> = {};
    for (const item of actor.items.filter((i: any) => i.type === 'loot')) {
      const size = /_(chip|mark|broam)\.webp$/.exec(item.img)?.[1] ?? 'unknown';
      const key = `${item.system.price.currency}:${size}`;
      result[key] = (result[key] ?? 0) + item.system.quantity;
    }
    return result;
  }, uuid);

const RATE = `${MODULE_ID}.rate`;

/** Texte des messages de chat du module (sans carte d'action). */
const reports = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    game.messages
      .filter((m: any) => !m.flags['cosmere-rpg'] && /Stormlight|Lumière/.test(m.content))
      .map((m: any) => m.content.replace(/<[^>]+>/g, ' ')),
  );

for (const withEncounters of [false, true]) {
  test.describe(
    withEncounters ? 'avec Advanced Encounters' : 'sans Advanced Encounters',
    { tag: withEncounters ? WITH_ENCOUNTERS : [] },
    () => {
      test.use({ extraModules: withEncounters ? [ENCOUNTERS_ID] : [] });

      for (const who of ['gm', 'player'] as const) {
        test.describe(who === 'gm' ? 'en MJ' : 'en joueur', () => {
          test('1/5 avec 2 marks, 1 broam, 7 chips : le broam seul rend 4 points', async ({
            gm,
            player,
          }) => {
            const page = who === 'gm' ? gm : player;
            const hero = await setup(gm, 1, [
              sphere('mark', 2),
              sphere('broam', 1),
              sphere('chip', 7),
            ]);
            await expect.poll(async () => (await totals(page, hero.uuid))['spheres:mark']).toBe(2);
            await clickUse(page, hero.breathe);
            await expect.poll(() => investiture(gm, hero.uuid)).toBe(5);
            await expect
              .poll(() => totals(gm, hero.uuid))
              .toEqual({ 'spheres:mark': 2, 'dun:broam': 1, 'spheres:chip': 7 });
            await expect.poll(() => cards(gm, hero.breathe)).toBe(1);
            await expect.poll(async () => (await reports(gm)).length).toBe(1);
            const [text] = await reports(gm);
            expect(text).toContain('+4');
            expect(text).not.toMatch(/partial|partielle|lost|perdu/i);
          });

          test('1 point manquant, 1 broam : 3 points perdus, annoncés', async ({ gm, player }) => {
            const page = who === 'gm' ? gm : player;
            const hero = await setup(gm, 4, [sphere('broam', 1, 'spheres', 'ruby')]);
            await expect.poll(async () => (await totals(page, hero.uuid))['spheres:broam']).toBe(1);
            await clickUse(page, hero.breathe);
            await expect.poll(() => investiture(gm, hero.uuid)).toBe(5);
            await expect.poll(() => totals(gm, hero.uuid)).toEqual({ 'dun:broam': 1 });
            await expect.poll(async () => (await reports(gm)).length).toBe(1);
            expect((await reports(gm))[0]).toMatch(
              /3 point\(s\) (of Stormlight lost|de Lumière perdu)/,
            );
          });

          test('réglage « un point », puis retour : suivi au drainage suivant', async ({
            gm,
            player,
            reglages,
          }) => {
            const page = who === 'gm' ? gm : player;
            const hero = await setup(gm, 1, [
              sphere('mark', 2),
              sphere('broam', 1),
              sphere('chip', 7),
            ]);
            await reglages.poser(RATE, 'flat');
            await settled(page);
            await expect.poll(async () => (await totals(page, hero.uuid))['spheres:mark']).toBe(2);
            await clickUse(page, hero.breathe);
            await expect.poll(() => investiture(gm, hero.uuid)).toBe(5);
            await expect
              .poll(() => totals(gm, hero.uuid))
              .toEqual({ 'dun:mark': 2, 'dun:broam': 1, 'dun:chip': 5, 'spheres:chip': 2 });

            // Retour au proportionnel, sans rechargement.
            await reglages.poser(RATE, 'proportional');
            await settled(page);
            await gm.evaluate(
              async ({ uuid, items }) => {
                const actor = await fromUuid(uuid);
                await actor.createEmbeddedDocuments('Item', items);
                await actor.update({ 'system.resources.inv.value': 1 });
              },
              { uuid: hero.uuid, items: [sphere('broam', 1, 'spheres', 'ruby')] },
            );
            await expect.poll(async () => (await totals(page, hero.uuid))['spheres:broam']).toBe(1);
            await expect.poll(() => investiture(page, hero.uuid)).toBe(1);
            await clickUse(page, hero.breathe);
            await expect.poll(() => investiture(gm, hero.uuid)).toBe(5);
            await expect.poll(async () => (await totals(gm, hero.uuid))['dun:broam']).toBe(2);
            expect((await totals(gm, hero.uuid))['spheres:chip']).toBe(2);
          });

          test('1 seul mark : 2/5, recharge partielle ; taille inconnue signalée', async ({
            gm,
            player,
          }) => {
            const page = who === 'gm' ? gm : player;
            const odd = { ...sphere('mark', 3), name: 'Odd sphere', img: 'icons/svg/light.svg' };
            const hero = await setup(gm, 1, [sphere('mark', 1), odd]);
            await expect.poll(async () => (await totals(page, hero.uuid))['spheres:mark']).toBe(1);
            await clickUse(page, hero.breathe);
            await expect.poll(() => investiture(gm, hero.uuid)).toBe(2);
            await expect.poll(async () => (await reports(gm)).length).toBe(1);
            const [text] = await reports(gm);
            expect(text).toMatch(/partial|partielle/i);
            expect(text).toContain('Odd sphere');
          });

          test('rien à drainer, ou investiture pleine : annulée, sans dépense', async ({
            gm,
            player,
          }) => {
            const page = who === 'gm' ? gm : player;
            const hero = await setup(gm, 1, [sphere('mark', 2, 'dun'), sphere('chip', 4)]);
            await expect.poll(async () => (await totals(page, hero.uuid))['spheres:chip']).toBe(4);
            const before = await totals(gm, hero.uuid);
            await clickUse(page, hero.breathe);
            await settled(page, gm);
            expect(await investiture(gm, hero.uuid)).toBe(1);
            expect(await cards(gm, hero.breathe)).toBe(0);
            expect(await totals(gm, hero.uuid)).toEqual(before);

            await gm.evaluate(
              async (uuid) => (await fromUuid(uuid)).update({ 'system.resources.inv.value': 5 }),
              hero.uuid,
            );
            await gm.evaluate(
              async (uuid) =>
                (await fromUuid(uuid)).createEmbeddedDocuments('Item', [
                  {
                    name: 'Test mark',
                    type: 'loot',
                    img: 'icons/svg/sphere_diamond_mark.webp',
                    system: {
                      isMoney: true,
                      quantity: 1,
                      price: { value: 1, currency: 'spheres' },
                    },
                  },
                ]),
              hero.uuid,
            );
            await expect.poll(async () => (await totals(page, hero.uuid))['spheres:mark']).toBe(1);
            await clickUse(page, hero.breathe);
            await settled(page, gm);
            expect(await cards(gm, hero.breathe)).toBe(0);
            expect((await totals(gm, hero.uuid))['spheres:mark']).toBe(1);
          });
        });
      }

      test('un adversaire garde la recharge gratuite', async ({ gm }) => {
        await setup(gm, 0, []);
        await gm.evaluate(
          async ({ foe, breathe }) => {
            const actor = game.actors.getName(foe);
            await actor.update({
              'system.resources.inv': { value: 0, max: { override: 5, useOverride: true } },
            });
            const [item] = await actor.createEmbeddedDocuments('Item', [breathe]);
            await item.use();
          },
          { foe: FOE, breathe: BREATHE },
        );
        await settled(gm);
        expect(
          await gm.evaluate((foe) => game.actors.getName(foe).system.resources.inv.value, FOE),
        ).toBe(5);
      });
    },
  );
}

test.describe('module désactivé', () => {
  test('l’action se comporte comme à l’origine', async ({ gm }) => {
    const hero = await setup(gm, 1, [sphere('mark', 2)]);
    await setModules([gm], [], false);
    await clickUse(gm, hero.breathe);
    await expect.poll(() => investiture(gm, hero.uuid)).toBe(5);
    expect(await totals(gm, hero.uuid)).toEqual({ 'spheres:mark': 2 });
  });
});
