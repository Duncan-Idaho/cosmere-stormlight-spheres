// Le cœur (#4) : l'écriture dans l'acteur, depuis le MJ et depuis le joueur qui possède le personnage.
import { MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { createActors } from './seed';

const sphere = (size: string, quantity: number, currency = 'spheres', gem = 'diamond') => ({
  name: `Test ${gem} ${size}`,
  type: 'loot',
  img: `icons/svg/sphere_${gem}_${size}.webp`,
  system: { isMoney: true, quantity, price: { value: 1, currency } },
});

/** Totaux par état et par taille, d'après l'image. */
const totals = (page: import('@playwright/test').Page, uuid: string) =>
  page.evaluate(async (uuid) => {
    const actor = await fromUuid(uuid);
    const result: Record<string, number> = {};
    for (const item of actor.items.filter((i: any) => i.type === 'loot')) {
      const size = /_(chip|mark|broam)\.webp$/.exec(item.img)![1];
      const key = `${item.system.price.currency}:${size}`;
      result[key] = (result[key] ?? 0) + item.system.quantity;
    }
    return { result, piles: actor.items.filter((i: any) => i.type === 'loot').length };
  }, uuid);

const drain = (page: import('@playwright/test').Page, uuid: string, missing: number) =>
  page.evaluate(
    async ({ uuid, missing, id }) => {
      const actor = await fromUuid(uuid);
      const { points } = await game.modules.get(id).api.drainActor(actor, missing);
      return points;
    },
    { uuid, missing, id: MODULE_ID },
  );

for (const who of ['gm', 'player'] as const) {
  test(`drainer et regrouper en ${who === 'gm' ? 'MJ' : 'joueur'}`, async ({ gm, player }) => {
    const page = who === 'gm' ? gm : player;
    const hero = await createActors(gm);
    await gm.evaluate(
      async ({ uuid, items }) => (await fromUuid(uuid)).createEmbeddedDocuments('Item', items),
      {
        uuid: hero.uuid,
        items: [
          sphere('mark', 2),
          sphere('broam', 1),
          sphere('chip', 4),
          sphere('chip', 3),
          sphere('mark', 1, 'dun'),
        ],
      },
    );
    await expect.poll(async () => (await totals(page, hero.uuid)).piles).toBe(5);

    // Au taux proportionnel : 1 broam (4 points), 2 marks et 1 lot de 5 chips.
    expect(await drain(page, hero.uuid, 7)).toBe(7);
    const { result } = await totals(gm, hero.uuid);
    expect(result).toEqual({
      'dun:mark': 3,
      'dun:broam': 1,
      'dun:chip': 5,
      'spheres:chip': 2,
    });
    // Les deux piles de chips ont été regroupées, les marks dun aussi.
    expect((await totals(page, hero.uuid)).piles).toBe(4);

    // Rien à drainer : rien ne change.
    expect(await drain(page, hero.uuid, 4)).toBe(0);
    expect((await totals(gm, hero.uuid)).result).toEqual(result);
  });
}
