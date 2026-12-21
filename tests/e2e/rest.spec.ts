// Perte de l'investiture au repos (#29) : chaque réglage, par le vrai repos du système.
import { MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { investiture } from './play';
import { resetActors } from './seed';

const cases = [
  ['never', false, false],
  ['short', true, false],
  ['long', false, true],
  ['both', true, true],
] as const;

for (const [loss, short, long] of cases) {
  test(`repos avec la perte « ${loss} »`, async ({ gm }) => {
    const hero = await resetActors(gm);
    const rest = async (type: 'shortRest' | 'longRest') => {
      await gm.evaluate(
        async ({ uuid, id, loss, type }) => {
          await game.settings.set(id, 'restLoss', loss);
          const actor = await fromUuid(uuid);
          await actor.update({ 'system.resources.inv.value': 4 });
          await actor[type]({ dialog: false });
        },
        { uuid: hero.uuid, id: MODULE_ID, loss, type },
      );
    };
    await rest('shortRest');
    await expect.poll(() => investiture(gm, hero.uuid)).toBe(short ? 0 : 4);
    await rest('longRest');
    await expect.poll(() => investiture(gm, hero.uuid)).toBe(long ? 0 : 4);
  });
}
