// Perte au repos (#29, #31) : investiture et état Empowered, chacun selon son réglage, par le vrai repos du système.
import type { Page } from '@playwright/test';
import { MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import { investiture } from './play';
import { createActors } from './seed';

const LOSS = `${MODULE_ID}.restLoss`;
const EMPOWERED = `${MODULE_ID}.restEmpowered`;

/** Investiture à 4, Empowered, puis le repos ; rend « toujours Empowered ». */
async function takeRest(gm: Page, uuid: string, type: 'shortRest' | 'longRest'): Promise<boolean> {
  await gm.evaluate(
    async ({ uuid, type }) => {
      const actor = await fromUuid(uuid);
      await actor.update({ 'system.resources.inv.value': 4 });
      await actor.toggleStatusEffect('empowered', { active: true });
      await actor[type]({ dialog: false });
    },
    { uuid, type },
  );
  await settled(gm);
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
  test(`repos : réglages « ${value} »`, async ({ gm, reglages }) => {
    const hero = await createActors(gm);
    await reglages.poser(LOSS, value);
    await reglages.poser(EMPOWERED, value);
    expect(await takeRest(gm, hero.uuid, 'shortRest')).toBe(!short);
    expect(await investiture(gm, hero.uuid)).toBe(short ? 0 : 4);
    expect(await takeRest(gm, hero.uuid, 'longRest')).toBe(!long);
    expect(await investiture(gm, hero.uuid)).toBe(long ? 0 : 4);
  });
}

test('défaut : « rest » pour les deux ; les deux sont indépendants', async ({ gm, reglages }) => {
  const hero = await createActors(gm);
  expect(
    await gm.evaluate((id) => game.settings.settings.get(`${id}.restLoss`).default, MODULE_ID),
  ).toBe('rest');
  expect(
    await gm.evaluate((id) => game.settings.settings.get(`${id}.restEmpowered`).default, MODULE_ID),
  ).toBe('rest');
  await reglages.poser(LOSS, 'never');
  await reglages.poser(EMPOWERED, 'rest');
  expect(await takeRest(gm, hero.uuid, 'shortRest')).toBe(false);
  expect(await investiture(gm, hero.uuid)).toBe(4);
});
