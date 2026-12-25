// Contenu officiel (`CSPH_HANDBOOK=officiel`) : la vraie action du Handbook et de vraies sphères, lues en jeu dans les
// compendiums. Rien n'en est recopié ici.
import { BREATHE_ID, HANDBOOK_ID, MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { cards, clickUse, investiture } from './play';
import { createActors } from './seed';

for (const who of ['gm', 'player'] as const) {
  test(`Breathe Stormlight officielle en ${who === 'gm' ? 'MJ' : 'joueur'}`, async ({
    gm,
    player,
  }) => {
    const page = who === 'gm' ? gm : player;
    const hero = await createActors(gm);
    const found = await gm.evaluate(
      async ({ uuid, handbook, breathe, module }) => {
        const actor = await fromUuid(uuid);
        // L'action fictive de `createActors` cède la place à l'officielle.
        await actor.deleteEmbeddedDocuments(
          'Item',
          actor.items.filter((i: any) => i.system.id === breathe).map((i: any) => i.id),
        );
        const items = async (owner: string) => {
          const packs = game.packs.filter(
            (p: any) => p.documentName === 'Item' && p.metadata.packageName === owner,
          );
          return (await Promise.all(packs.map((p: any) => p.getDocuments()))).flat() as any[];
        };
        const official = await items(handbook);
        const action = official.find((i) => i.system.id === breathe);
        const isSphere = (i: any) =>
          i.type === 'loot' && i.system.isMoney && i.system.price.currency === 'spheres';
        const fromBook = official.filter(isSphere);
        const spheres = [...fromBook, ...(await items(game.system.id)).filter(isSphere)];
        const size = /sphere_[a-z]+_(chip|mark|broam)\.webp$/;
        const mark = spheres.find((i) => size.exec(i.img)?.[1] === 'mark');
        const [use] = await actor.createEmbeddedDocuments('Item', [
          game.items.fromCompendium(action),
        ]);
        await actor.createEmbeddedDocuments('Item', [game.items.fromCompendium(mark)]);
        await actor.update({
          'system.resources.inv': { value: 0, max: { override: 5, useOverride: true } },
        });
        return {
          id: use.id as string,
          api: typeof game.modules.get(module).api?.drainActor,
          dun: 'dun' in CONFIG.COSMERE.currencies,
          unsized: fromBook.filter((i) => !size.test(i.img)).length,
        };
      },
      { uuid: hero.uuid, handbook: HANDBOOK_ID, breathe: BREATHE_ID, module: MODULE_ID },
    );
    expect(found).toMatchObject({ api: 'function', dun: true, unsized: 0 });

    await expect.poll(() => investiture(page, hero.uuid)).toBe(0);
    await clickUse(page, found.id);
    // La règle officielle remplirait à 5 : un seul mark en rend 1.
    await expect.poll(() => investiture(gm, hero.uuid)).toBe(1);
    await expect.poll(() => cards(gm, found.id)).toBe(1);
    await expect
      .poll(() =>
        gm.evaluate(
          async (uuid) =>
            (await fromUuid(uuid)).items
              .filter((i: any) => i.type === 'loot')
              .map((i: any) => i.system.price.currency),
          hero.uuid,
        ),
      )
      .toEqual(['dun']);
  });
}
