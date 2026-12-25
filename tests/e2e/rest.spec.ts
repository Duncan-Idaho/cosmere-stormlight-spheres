// Repos (#29, #31, #56) : ce module vide l'investiture ; la fin d'Empowered est au socle. Par le vrai repos du système,
// en MJ et en joueur.
import type { Page } from '@playwright/test';
import { MODULE_ID, SOCLE_ID } from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import { investiture } from './play';
import { createActors } from './seed';
import { automate } from './socle';

const LOSS = `${MODULE_ID}.restLoss`;

/** Investiture à 4 et Empowered (posé par le MJ), puis le repos fait par `page`. */
async function takeRest(
  gm: Page,
  page: Page,
  uuid: string,
  type: 'shortRest' | 'longRest',
): Promise<boolean> {
  await gm.evaluate(async (uuid) => {
    const actor = await fromUuid(uuid);
    await actor.update({ 'system.resources.inv.value': 4 });
    await actor.toggleStatusEffect('empowered', { active: true });
  }, uuid);
  await settled(gm, page);
  await page.evaluate(async ({ uuid, type }) => (await fromUuid(uuid))[type]({ dialog: false }), {
    uuid,
    type,
  });
  await settled(page, gm);
  return gm.evaluate(async (uuid) => (await fromUuid(uuid)).statuses.has('empowered'), uuid);
}

// [valeur du réglage, perte au repos court, perte au repos long] ; `short` et `both` : anciennes valeurs, qui valent `rest`.
const cases = [
  ['never', false, false],
  ['long', false, true],
  ['rest', true, true],
  ['short', true, true],
  ['both', true, true],
] as const;

for (const [value, short, long] of cases) {
  test(`repos sans le socle : investiture « ${value} », Empowered intact`, async ({
    gm,
    reglages,
  }) => {
    const hero = await createActors(gm);
    await reglages.poser(LOSS, value);
    expect(await takeRest(gm, gm, hero.uuid, 'shortRest')).toBe(true);
    expect(await investiture(gm, hero.uuid)).toBe(short ? 0 : 4);
    expect(await takeRest(gm, gm, hero.uuid, 'longRest')).toBe(true);
    expect(await investiture(gm, hero.uuid)).toBe(long ? 0 : 4);
  });
}

test('le réglage du repos vaut « rest » par défaut ; plus de réglage Empowered', async ({ gm }) => {
  const found = await gm.evaluate(
    (id) => ({
      loss: game.settings.settings.get(`${id}.restLoss`).default,
      empowered: game.settings.settings.has(`${id}.restEmpowered`),
    }),
    MODULE_ID,
  );
  expect(found).toEqual({ loss: 'rest', empowered: false });
});

test('repos sans le socle, fait par le joueur', async ({ gm, player }) => {
  const hero = await createActors(gm);
  expect(await takeRest(gm, player, hero.uuid, 'longRest')).toBe(true);
  expect(await investiture(gm, hero.uuid)).toBe(0);
});

test.describe('avec le socle', () => {
  test.use({ extraModules: [SOCLE_ID] });

  for (const who of ['MJ', 'joueur'])
    test(`repos fait par le ${who} : Empowered finit une fois, selon le socle`, async ({
      gm,
      player,
      reglages,
    }) => {
      await automate(gm, reglages.poser, ['empowered.rest']);
      await reglages.poser(LOSS, 'never');
      const hero = await createActors(gm);
      const page = who === 'MJ' ? gm : player;
      await gm.evaluate(() => {
        const w = window as any;
        w.csphRemoved = 0;
        w.csphHook = w.Hooks.on('cosmere-enhanced-system.stateChange', (change: any) => {
          if (change.status === 'empowered' && change.change === 'removed') w.csphRemoved++;
        });
      });
      await reglages.poser(`${SOCLE_ID}.empoweredRest`, 'long');
      expect(await takeRest(gm, page, hero.uuid, 'shortRest')).toBe(true);
      // L'investiture reste à ce module, et à son réglage.
      expect(await investiture(gm, hero.uuid)).toBe(4);
      await reglages.poser(LOSS, 'rest');
      expect(await takeRest(gm, page, hero.uuid, 'longRest')).toBe(false);
      expect(await investiture(gm, hero.uuid)).toBe(0);
      const removed = await gm.evaluate(() => {
        const w = window as any;
        w.Hooks.off('cosmere-enhanced-system.stateChange', w.csphHook);
        return w.csphRemoved as number;
      });
      expect(removed).toBe(1);
    });

  test('règle du socle en manuel : ce module ne retire pas Empowered', async ({ gm, reglages }) => {
    await automate(gm, reglages.poser, []);
    const hero = await createActors(gm);
    expect(await takeRest(gm, gm, hero.uuid, 'longRest')).toBe(true);
  });
});
