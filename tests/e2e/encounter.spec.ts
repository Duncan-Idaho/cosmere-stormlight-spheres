// Début de rencontre (#6) : remplissage des personnages joueurs, avec et sans Advanced Encounters.
import { ALLY, ENCOUNTERS_ID, HERO, MAX_INVESTITURE, MODULE_ID, WITH_ENCOUNTERS } from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import { clickStartCombat, investiture } from './play';
import { prepareCombat, createActors } from './seed';

const sphere = (size: string, quantity: number, currency = 'spheres') => ({
  name: `Test diamond ${size}`,
  type: 'loot',
  img: `icons/svg/sphere_diamond_${size}.webp`,
  system: { isMoney: true, quantity, price: { value: 1, currency } },
});

const RESET = `${MODULE_ID}.resetAtStart`;

const summaries = (page: import('@playwright/test').Page) =>
  page.evaluate(
    (title) =>
      game.messages.filter((m: any) => m.speaker?.alias === title).map((m: any) => m.content),
    'Stormlight Spheres',
  );

for (const withEncounters of [false, true]) {
  test.describe(
    withEncounters ? 'avec Advanced Encounters' : 'sans Advanced Encounters',
    { tag: withEncounters ? WITH_ENCOUNTERS : [] },
    () => {
      test.use({ extraModules: withEncounters ? [ENCOUNTERS_ID] : [] });

      test('remplit en drainant, une fois, sans surpris ni ajout tardif', async ({
        gm,
        player,
      }) => {
        const hero = await createActors(gm);
        await gm.evaluate(
          async ({ uuid, items, ally }) => {
            await (await fromUuid(uuid)).createEmbeddedDocuments('Item', items);
            const other = game.actors.getName(ally);
            await other.createEmbeddedDocuments('Item', [items[0]]);
            await other.toggleStatusEffect('surprised', { active: true });
          },
          { uuid: hero.uuid, items: [sphere('mark', 3), sphere('chip', 5)], ally: ALLY },
        );
        await prepareCombat(gm);
        // Un second jeton du même personnage.
        await gm.evaluate(async (name) => {
          const scene = game.scenes.active;
          const actor = game.actors.getName(name);
          const data = (
            await actor.getTokenDocument({ x: 1500, y: 1500 }, { parent: scene })
          ).toObject();
          const [token] = await scene.createEmbeddedDocuments('Token', [data]);
          await game.combat.createEmbeddedDocuments('Combatant', [
            { tokenId: token.id, sceneId: scene.id, actorId: token.actorId },
          ]);
        }, HERO);

        await clickStartCombat(gm);
        // 3 marks + 1 lot de 5 chips = 4 points sur 7 manquants.
        await expect.poll(() => investiture(gm, hero.uuid)).toBe(4);
        await expect.poll(() => summaries(player)).toHaveLength(1);
        await settled(gm, player);
        expect(await summaries(gm)).toHaveLength(1);
        expect(await investiture(player, hero.uuid)).toBe(4);

        const state = await gm.evaluate(
          async ({ ally }) => {
            const read = (actor: any) =>
              actor.items
                .filter((i: any) => i.type === 'loot')
                .map((i: any) => `${i.system.price.currency}:${i.system.quantity}`)
                .sort();
            const other = game.actors.getName(ally);
            return {
              hero: read(game.actors.getName('Test Wanderer')),
              ally: read(other),
              allyInv: other.system.resources.inv.value,
            };
          },
          { ally: ALLY },
        );
        expect(state.hero).toEqual(['dun:3', 'dun:5']);
        // Surpris à 0 : monté à 1 en drainant un mark.
        expect(state.ally).toEqual(['dun:1', 'spheres:2']);
        expect(state.allyInv).toBe(1);
        expect(MAX_INVESTITURE).toBe(7);

        // Un personnage ajouté ensuite : rien d'automatique.
        await gm.evaluate(async (ally) => {
          const actor = game.actors.getName(ally);
          await actor.toggleStatusEffect('surprised', { active: false });
          const scene = game.scenes.active;
          const data = (
            await actor.getTokenDocument({ x: 900, y: 1500 }, { parent: scene })
          ).toObject();
          const [token] = await scene.createEmbeddedDocuments('Token', [data]);
          await game.combat.createEmbeddedDocuments('Combatant', [
            { tokenId: token.id, sceneId: scene.id, actorId: token.actorId },
          ]);
        }, ALLY);
        await settled(gm, player);
        expect(
          await gm.evaluate((n) => game.actors.getName(n).system.resources.inv.value, ALLY),
        ).toBe(1);
        expect(await summaries(gm)).toHaveLength(1);
      });

      test('surpris : 1 depuis 0, inchangé à 4 ; option : 0 puis plein', async ({
        gm,
        reglages,
      }) => {
        const hero = await createActors(gm);
        await reglages.poser(RESET, false);
        const setup = (heroValue: number, allyValue: number) =>
          gm.evaluate(
            async ({ uuid, items, ally, heroValue, allyValue }) => {
              const actor = await fromUuid(uuid);
              await actor.createEmbeddedDocuments('Item', items);
              await actor.update({ 'system.resources.inv.value': heroValue });
              const other = game.actors.getName(ally);
              await other.createEmbeddedDocuments('Item', items);
              await other.update({ 'system.resources.inv.value': allyValue });
              await other.toggleStatusEffect('surprised', { active: true });
            },
            {
              uuid: hero.uuid,
              items: [sphere('mark', 10)],
              ally: ALLY,
              heroValue,
              allyValue,
            },
          );
        const read = () =>
          gm.evaluate(
            ({ ally, hero }) => {
              const dun = (a: any) =>
                a.items
                  .filter((i: any) => i.system.price?.currency === 'dun')
                  .reduce((n: number, i: any) => n + i.system.quantity, 0);
              const a = game.actors.getName(ally);
              const h = game.actors.getName(hero);
              return {
                ally: a.system.resources.inv.value,
                allyDun: dun(a),
                hero: h.system.resources.inv.value,
                heroDun: dun(h),
              };
            },
            { ally: ALLY, hero: HERO },
          );
        // Règle du livre : le surpris à 4 reste à 4, l'autre est plein (3/7 → 7).
        await setup(3, 4);
        await prepareCombat(gm);
        await clickStartCombat(gm);
        await expect.poll(() => investiture(gm, hero.uuid)).toBe(MAX_INVESTITURE);
        expect(await read()).toEqual({ ally: 4, allyDun: 0, hero: 7, heroDun: 4 });
      });

      test('option « perdre puis recharger » : 0 puis plein, surpris à 1', async ({
        gm,
        reglages,
      }) => {
        const hero = await createActors(gm);
        await reglages.poser(RESET, true);
        await gm.evaluate(
          async ({ uuid, items, ally }) => {
            const actor = await fromUuid(uuid);
            await actor.createEmbeddedDocuments('Item', items);
            await actor.update({ 'system.resources.inv.value': 3 });
            const other = game.actors.getName(ally);
            await other.createEmbeddedDocuments('Item', items);
            await other.update({ 'system.resources.inv.value': 4 });
            await other.toggleStatusEffect('surprised', { active: true });
          },
          { uuid: hero.uuid, items: [sphere('mark', 10)], ally: ALLY },
        );
        await prepareCombat(gm);
        await clickStartCombat(gm);
        await expect.poll(() => investiture(gm, hero.uuid)).toBe(MAX_INVESTITURE);
        const state = () =>
          gm.evaluate(
            ({ ally, hero }) => {
              const dun = (a: any) =>
                a.items
                  .filter((i: any) => i.system.price?.currency === 'dun')
                  .reduce((n: number, i: any) => n + i.system.quantity, 0);
              const a = game.actors.getName(ally);
              const h = game.actors.getName(hero);
              return { ally: a.system.resources.inv.value, allyDun: dun(a), heroDun: dun(h) };
            },
            { ally: ALLY, hero: HERO },
          );
        // 7 marks drainés pour le non surpris (pas 4) ; 1 pour le surpris (4 → 0 → 1).
        // Les personnages sont traités l'un après l'autre : l'allié peut suivre le héros.
        await expect.poll(state).toEqual({ ally: 1, allyDun: 1, heroDun: 7 });
      });

      for (const reset of [false, true])
        test(`un Empowered n'est pas drainé, un autre est rempli (option ${reset})`, async ({
          gm,
          reglages,
        }) => {
          const hero = await createActors(gm);
          await reglages.poser(RESET, reset);
          await gm.evaluate(
            async ({ uuid, items, ally }) => {
              await (await fromUuid(uuid)).createEmbeddedDocuments('Item', items);
              const other = game.actors.getName(ally);
              await other.createEmbeddedDocuments('Item', [items[0]]);
              await other.toggleStatusEffect('empowered', { active: true });
            },
            { uuid: hero.uuid, items: [sphere('mark', 3)], ally: ALLY },
          );
          await prepareCombat(gm);
          await clickStartCombat(gm);
          await expect.poll(() => investiture(gm, hero.uuid)).toBe(3);
          await expect.poll(() => summaries(gm)).toHaveLength(1);
          const state = await gm.evaluate((ally) => {
            const other = game.actors.getName(ally);
            return {
              inv: other.system.resources.inv.value,
              spheres: other.items
                .filter((i: any) => i.type === 'loot')
                .map((i: any) => `${i.system.price.currency}:${i.system.quantity}`),
            };
          }, ALLY);
          // Ce module n'écrit rien pour lui : la recharge est à Advanced Encounters.
          expect(state.spheres).toEqual(['spheres:3']);
          if (!withEncounters) expect(state.inv).toBe(0);
          else {
            // Avec Advanced Encounters, le socle est actif et remplit l'investiture d'un Empowered sans sphère.
            await expect
              .poll(() =>
                gm.evaluate((n) => game.actors.getName(n).system.resources.inv.value, ALLY),
              )
              .toBe(MAX_INVESTITURE);
          }
          expect((await summaries(gm))[0]).toContain(ALLY);
        });
    },
  );
}

for (const [rate, broams, lost] of [
  ['proportional', 2, true],
  ['flat', 3, false],
] as const) {
  test(`début de rencontre au taux ${rate}`, async ({ gm, player, reglages }) => {
    const hero = await createActors(gm);
    await reglages.poser(`${MODULE_ID}.rate`, rate);
    await gm.evaluate(
      async ({ uuid, items }) => {
        await (await fromUuid(uuid)).createEmbeddedDocuments('Item', items);
      },
      { uuid: hero.uuid, items: [sphere('broam', 3)] },
    );
    await prepareCombat(gm);
    await clickStartCombat(gm);
    // 7 manquants : 2 broams (1 point perdu) au proportionnel, les 3 broams (3 points) sinon.
    await expect.poll(() => investiture(gm, hero.uuid)).toBe(lost ? 7 : 3);
    await expect.poll(() => summaries(player)).toHaveLength(1);
    const [text] = await summaries(player);
    expect(/Stormlight lost|Lumière perdu/.test(text)).toBe(lost);
    const dun = await gm.evaluate(
      (name) =>
        game.actors
          .getName(name)
          .items.filter((i: any) => i.type === 'loot' && i.system.price.currency === 'dun')
          .reduce((sum: number, i: any) => sum + i.system.quantity, 0),
      HERO,
    );
    expect(dun).toBe(broams);
  });
}
