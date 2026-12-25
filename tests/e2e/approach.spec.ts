// Essai de l'approche (#3) : ce que le CLAUDE.md disait d'après le seul code du système. Il éprouve le système et le
// module d'essai : notre module est désactivé (il neutralise lui-même la règle, ce que breathe.spec.ts couvre).
import {
  ALLY,
  APPROACH_ID,
  ENCOUNTERS_ID,
  FOE,
  GM,
  HERO,
  MAX_INVESTITURE,
  PLAYER,
  RULE_ID,
  WITH_ENCOUNTERS,
} from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import {
  actionsLeft,
  cards,
  clickStartCombat,
  clickUse,
  investiture,
  openSheet,
  readItems,
} from './play';
import { prepareCombat, createActors, setModules } from './seed';

// Les pages restent ouvertes d'un essai à l'autre : l'état du module d'essai repart de zéro dans chacune.
test.beforeEach(async ({ gm, player }) => {
  for (const page of [gm, player]) {
    await page.evaluate(
      () =>
        void Object.assign(csphApproche, {
          mode: 'condition',
          annuler: false,
          utilisations: 0,
          debuts: [],
        }),
    );
  }
});

const SPHERE_IMAGE = /\/sphere_([a-z]+)_(chip|mark|broam)\.webp$/;

for (const withEncounters of [false, true]) {
  const encounters = withEncounters ? [ENCOUNTERS_ID] : [];

  test.describe(
    withEncounters ? 'avec Advanced Encounters' : 'sans Advanced Encounters',
    { tag: withEncounters ? WITH_ENCOUNTERS : [] },
    () => {
      test.use({ extraModules: [APPROACH_ID, ...encounters], shippedModule: false });

      test('la règle se neutralise en mémoire ; module désactivé, elle revient', async ({
        gm,
        player,
      }) => {
        const hero = await createActors(gm);
        const before = await readItems(gm, hero.uuid);
        expect(before.base).toEqual(before.client);

        let used = 0;
        for (const page of [player, gm]) {
          for (const mode of ['condition', 'regle']) {
            await page.evaluate((mode) => void (csphApproche.mode = mode), mode);
            await clickUse(page, hero.breathe);
            await expect.poll(() => cards(gm, hero.breathe)).toBe(++used);
            // Ce que la règle d'origine aurait fait est arrivé.
            await settled(page, gm);
            expect(await investiture(gm, hero.uuid), mode).toBe(0);
          }
          expect(await page.evaluate(() => csphApproche.utilisations)).toBe(2);
          expect(await readItems(page, hero.uuid)).toEqual(before);
        }

        // Module d'essai désactivé : le même personnage, la même action.
        await setModules([gm, player], encounters, false);
        for (const page of [player, gm]) {
          await gm.evaluate(
            async (uuid) => (await fromUuid(uuid)).update({ 'system.resources.inv.value': 0 }),
            hero.uuid,
          );
          await expect.poll(() => investiture(page, hero.uuid)).toBe(0);
          // Foundry 14 n'exécute pas pour un joueur la macro en ligne d'une règle sans l'accord d'un MJ.
          const refused =
            page === player && (await gm.evaluate(() => game.release.generation)) >= 14;
          await clickUse(page, hero.breathe);
          await expect.poll(() => cards(gm, hero.breathe)).toBe(++used);
          if (refused) {
            await expect(page.locator('#notifications')).toContainText('approved by a Gamemaster');
            await settled(page, gm);
          }
          await expect.poll(() => investiture(gm, hero.uuid)).toBe(refused ? 0 : MAX_INVESTITURE);
        }
        expect(await readItems(gm, hero.uuid)).toEqual(before);
      });

      test('combatStart part chez celui qui lance, avec les surpris', async ({ gm, player }) => {
        await createActors(gm);
        await prepareCombat(gm);
        await gm.evaluate(
          async (name) =>
            game.actors.getName(name).toggleStatusEffect('surprised', { active: true }),
          ALLY,
        );
        await clickStartCombat(gm);
        await expect.poll(() => player.evaluate(() => game.combat?.round)).toBe(1);

        expect(await gm.evaluate(() => csphApproche.debuts)).toEqual([
          {
            utilisateur: GM,
            tour: withEncounters ? null : 0,
            surpris: [ALLY],
            combattants: [HERO, ALLY, FOE].sort(),
          },
        ]);
        expect(await player.evaluate(() => csphApproche.debuts), PLAYER).toEqual([]);
      });
    },
  );
}

test.describe('avec Advanced Encounters, en rencontre', { tag: WITH_ENCOUNTERS }, () => {
  test.use({ extraModules: [APPROACH_ID, ENCOUNTERS_ID], shippedModule: false });

  test('2 actions décomptées ; action annulée, rien de dépensé', async ({ gm, player }) => {
    const hero = await createActors(gm);
    let used = 0;
    for (const page of [player, gm]) {
      await gm.evaluate(async () => {
        for (const combat of [...game.combats]) await combat.delete();
        const { tokens } = game.scenes.active;
        await game.scenes.active.deleteEmbeddedDocuments(
          'Token',
          tokens.map((token: any) => token.id),
        );
      });
      await prepareCombat(gm);
      await clickStartCombat(gm);
      await gm.evaluate(
        async (name) =>
          game.combat.setCurrentTurnFromCombatant(
            game.combat.combatants.find((combatant: any) => combatant.name === name),
          ),
        HERO,
      );
      await expect.poll(() => actionsLeft(page)).toBe(3);

      await page.evaluate(() => void (csphApproche.annuler = true));
      await clickUse(page, hero.breathe);
      await settled(page, gm);
      expect(await actionsLeft(gm)).toBe(3);
      expect(await cards(gm, hero.breathe)).toBe(used);

      await page.evaluate(() => void (csphApproche.annuler = false));
      await clickUse(page, hero.breathe);
      await expect.poll(() => actionsLeft(gm)).toBe(1);
      expect(await cards(gm, hero.breathe)).toBe(++used);
      expect(await investiture(gm, hero.uuid)).toBe(0);
    }
  });
});

test.describe('données', () => {
  test.use({ extraModules: [APPROACH_ID], shippedModule: false });

  test('un changement de l’acteur efface une règle désactivée en mémoire', async ({ gm }) => {
    const hero = await createActors(gm);
    const states = await gm.evaluate(
      async ({ uuid, id, rule }) => {
        const actor = await fromUuid(uuid);
        const disabled = () => actor.items.get(id).system.events.get(rule).disabled;
        actor.items.get(id).system.events.get(rule).disabled = true;
        const states = [disabled()];
        await actor.update({ 'system.resources.inv.value': 1 });
        return [...states, disabled()];
      },
      { uuid: hero.uuid, id: hero.breathe, rule: RULE_ID },
    );
    expect(states).toEqual([true, false]);
  });

  test('l’image d’une sphère copiée d’un compendium donne sa taille', async ({ gm, player }) => {
    const hero = await createActors(gm);
    const uuid = await gm.evaluate(async () => {
      const pack = game.packs.get('cosmere-rpg.items');
      await pack.getIndex();
      const entry = pack.index.find((item: any) => item.name === 'Ruby Broam');
      await pack.render(true);
      return entry.uuid as string;
    });
    const id = uuid.split('.').at(-1)!;
    const sheet = await openSheet(gm, 'equipment');
    const compendium = gm.locator('.application.compendium, .compendium-directory').last();
    await compendium.locator('input[type="search"]').fill('Ruby Broam');
    await compendium.locator(`[data-entry-id="${id}"]`).dragTo(sheet.locator('.tab.active').last());
    const readCopy = () =>
      player.evaluate(async (uuid) => {
        const actor = await fromUuid(uuid);
        const copy = actor.items.find((item: any) => item.type === 'loot');
        return copy && { img: copy.img, source: copy._stats.compendiumSource };
      }, hero.uuid);
    await expect.poll(readCopy).toBeTruthy();
    const copy = (await readCopy())!;
    expect(SPHERE_IMAGE.exec(copy.img)?.slice(1)).toEqual(['ruby', 'broam']);
    // Le dépôt sur la fiche du système ne note pas l'origine : l'image est le seul repère.
    expect(copy.source).toBeNull();

    // Toutes les sphères du système, copiées puis rendues `dun`.
    const spheres = await gm.evaluate(async (uuid) => {
      const actor = await fromUuid(uuid);
      const pack = game.packs.get('cosmere-rpg.items');
      const originals = (await pack.getDocuments({ type: 'loot' })).filter(
        (item: any) => item.system.isMoney && item.system.price.currency === 'spheres',
      );
      const copies = await actor.createEmbeddedDocuments(
        'Item',
        originals.map((item: any) => game.items.fromCompendium(item)),
      );
      await actor.updateEmbeddedDocuments(
        'Item',
        copies.map((item: any) => ({ _id: item.id, 'system.price.currency': 'dun' })),
      );
      return copies.map((item: any) => ({
        name: item.name,
        img: item.img,
        currency: item.system.price.currency,
      }));
    }, hero.uuid);
    expect(spheres).toHaveLength(30);
    for (const { name, img, currency } of spheres) {
      const [, gem, size] = SPHERE_IMAGE.exec(img) ?? [];
      expect(`${gem} ${size}`).toBe(name.toLowerCase());
      expect(currency).toBe('dun');
    }
  });
});
