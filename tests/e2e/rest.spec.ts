// Perte au repos (#29, #31) : investiture et état Empowered, chacun selon son réglage, par le vrai repos du système.
import { MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { investiture } from './play';
import { resetActors } from './seed';

// [valeur du réglage, perte au repos court, perte au repos long] ; `short` et `both` : anciennes valeurs, qui valent `rest`.
const cases = [
  ['never', false, false],
  ['long', false, true],
  ['rest', true, true],
  ['short', true, true],
  ['both', true, true],
] as const;

for (const [value, short, long] of cases) {
  test(`repos : réglages « ${value} »`, async ({ gm }) => {
    const hero = await resetActors(gm);
    const rest = (type: 'shortRest' | 'longRest') =>
      gm.evaluate(
        async ({ uuid, id, value, type }) => {
          await game.settings.set(id, 'restLoss', value);
          await game.settings.set(id, 'restEmpowered', value);
          const actor = await fromUuid(uuid);
          await actor.update({ 'system.resources.inv.value': 4 });
          await actor.toggleStatusEffect('empowered', { active: true });
          await actor[type]({ dialog: false });
          await new Promise((r) => setTimeout(r, 1500));
          return actor.statuses.has('empowered');
        },
        { uuid: hero.uuid, id: MODULE_ID, value, type },
      );
    expect(await rest('shortRest')).toBe(!short);
    expect(await investiture(gm, hero.uuid)).toBe(short ? 0 : 4);
    expect(await rest('longRest')).toBe(!long);
    expect(await investiture(gm, hero.uuid)).toBe(long ? 0 : 4);
  });
}

test('défaut : « rest » pour les deux ; les deux sont indépendants', async ({ gm }) => {
  const hero = await resetActors(gm);
  expect(
    await gm.evaluate((id) => game.settings.settings.get(`${id}.restLoss`).default, MODULE_ID),
  ).toBe('rest');
  expect(
    await gm.evaluate((id) => game.settings.settings.get(`${id}.restEmpowered`).default, MODULE_ID),
  ).toBe('rest');
  const out = await gm.evaluate(
    async ({ uuid, id }) => {
      await game.settings.set(id, 'restLoss', 'never');
      await game.settings.set(id, 'restEmpowered', 'rest');
      const actor = await fromUuid(uuid);
      await actor.update({ 'system.resources.inv.value': 4 });
      await actor.toggleStatusEffect('empowered', { active: true });
      await actor.shortRest({ dialog: false });
      await new Promise((r) => setTimeout(r, 1500));
      return actor.statuses.has('empowered');
    },
    { uuid: hero.uuid, id: MODULE_ID },
  );
  expect(out).toBe(false);
  expect(await investiture(gm, hero.uuid)).toBe(4);
});
