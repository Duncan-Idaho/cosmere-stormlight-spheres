// Début de rencontre avec le socle (#56) : le travail passe par sa file, après ses règles, une seule fois.
import { ALLY, HERO, MAX_INVESTITURE, SOCLE_ID } from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import { clickStartCombat, investiture } from './play';
import { createActors, prepareCombat } from './seed';
import { automate } from './socle';

const marks = {
  name: 'Test diamond mark',
  type: 'loot',
  img: 'icons/svg/sphere_diamond_mark.webp',
  system: { isMoney: true, quantity: 10, price: { value: 1, currency: 'spheres' } },
};

/** Blessure fictive qui porte Surprised, hors rencontre : l'effet est désactivé, le socle l'active au début. */
const injury = {
  name: 'Test injury',
  type: 'injury',
  effects: [{ name: 'Test shock', statuses: ['surprised'], disabled: true, transfer: true }],
};

test.use({ extraModules: [SOCLE_ID] });

test('une blessure « au début de chaque combat » : investiture de départ à 1, une fois', async ({
  gm,
  player,
  reglages,
}) => {
  await automate(gm, reglages.poser, ['injury.state', 'empowered.refill']);
  await reglages.poser(`${SOCLE_ID}.injurySurprised`, 'combat');
  const hero = await createActors(gm);
  await gm.evaluate(
    async ({ uuid, items, ally }) => {
      await (await fromUuid(uuid)).createEmbeddedDocuments('Item', items);
      const other = game.actors.getName(ally);
      await other.createEmbeddedDocuments('Item', [items[0]]);
      await other.toggleStatusEffect('empowered', { active: true });
    },
    { uuid: hero.uuid, items: [marks, injury], ally: ALLY },
  );
  await prepareCombat(gm);
  // Le socle active aussi la blessure quand un combattant rejoint la rencontre : on la rendort, pour qu'elle ne soit posée
  // qu'au début, après le hook `combatStart` (le cas qui demande la file du socle).
  await settled(gm, player);
  await gm.evaluate(async (name) => {
    const item = game.actors.getName(name).items.find((i: any) => i.type === 'injury');
    await item.effects.contents[0].update({ disabled: true });
  }, HERO);
  await clickStartCombat(gm);

  const messages = () =>
    player.evaluate(
      () => game.messages.filter((m: any) => m.speaker?.alias === 'Stormlight Spheres').length,
    );
  await expect.poll(messages).toBe(1);
  await settled(gm, player);
  expect(await messages()).toBe(1);
  expect(await investiture(player, hero.uuid)).toBe(1);
  const state = await gm.evaluate(
    ({ hero, ally }) => {
      const lit = (name: string) =>
        game.actors
          .getName(name)
          .items.filter((i: any) => i.type === 'loot' && i.system.price.currency === 'spheres')
          .reduce((sum: number, i: any) => sum + i.system.quantity, 0);
      return {
        hero: lit(hero),
        ally: lit(ally),
        allyInv: game.actors.getName(ally).system.resources.inv.value,
      };
    },
    { hero: HERO, ally: ALLY },
  );
  // Un seul mark drainé pour le surpris ; l'Empowered n'est pas drainé, le socle le remplit.
  expect(state).toEqual({ hero: 9, ally: 10, allyInv: MAX_INVESTITURE });
});
