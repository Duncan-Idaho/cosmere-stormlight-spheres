// Repos (#29, #31, #56) : ce module vide l'investiture ; la fin d'Empowered est au socle. Par le vrai repos du système,
// en MJ et en joueur.
import type { Page } from '@playwright/test';
import { MODULE_ID, SOCLE_ID } from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import { attendrePret } from './kit/foundry.mjs';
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

/** Note les règles du socle annoncées (jouées) chez ce client ; l'écoute précédente est retirée. */
async function countRuleEvents(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as any;
    if (w.csphRuleHook) w.Hooks.off('cosmere-enhanced-system.rule', w.csphRuleHook);
    w.csphRules = [];
    w.csphRuleHook = w.Hooks.on('cosmere-enhanced-system.rule', (event: any) => {
      w.csphRules.push(event.request.rule);
    });
  });
}

const ruleEvents = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as any).csphRules as string[]);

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
      const other = who === 'MJ' ? player : gm;
      for (const each of [page, other]) await countRuleEvents(each);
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
      // La règle se joue chez le seul client qui fait le repos, même un joueur avec un MJ connecté.
      await settled(page, other);
      expect(await ruleEvents(page)).toEqual(['empowered.rest']);
      expect(await ruleEvents(other)).toEqual([]);
    });

  test('repos fait par le joueur sans MJ connecté : Empowered finit chez lui', async ({
    gm,
    player,
    reglages,
  }) => {
    await automate(gm, reglages.poser, ['empowered.rest']);
    await reglages.poser(LOSS, 'rest');
    const hero = await createActors(gm);
    await gm.evaluate(async (uuid) => {
      const actor = await fromUuid(uuid);
      await actor.update({ 'system.resources.inv.value': 4 });
      await actor.toggleStatusEffect('empowered', { active: true });
    }, hero.uuid);
    await settled(gm, player);
    await countRuleEvents(player);
    const world = gm.url();
    // Le MJ quitte le monde, et revient quoi qu'il arrive : la session sert aux essais suivants.
    await gm.goto('about:blank');
    try {
      await expect.poll(() => player.evaluate(() => !!game.users.activeGM)).toBe(false);
      await player.evaluate(
        async (uuid) => (await fromUuid(uuid)).longRest({ dialog: false }),
        hero.uuid,
      );
      await settled(player);
      expect(
        await player.evaluate(async (uuid) => {
          const actor = await fromUuid(uuid);
          return [actor.statuses.has('empowered'), actor.system.resources.inv.value];
        }, hero.uuid),
      ).toEqual([false, 0]);
      expect(await ruleEvents(player)).toEqual(['empowered.rest']);
    } finally {
      await gm.goto(world);
      await attendrePret(gm);
    }
  });

  test('règle du socle en manuel : ce module ne retire pas Empowered', async ({ gm, reglages }) => {
    await automate(gm, reglages.poser, []);
    const hero = await createActors(gm);
    expect(await takeRest(gm, gm, hero.uuid, 'longRest')).toBe(true);
  });
});
