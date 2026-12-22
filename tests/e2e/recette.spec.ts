// Recette technique : les scénarios que l'humain essaie ensuite à la main (`npm run recette`), par les mêmes gestes,
// en MJ et en joueur, avec Advanced Encounters.
import type { Page } from '@playwright/test';
import { ENCOUNTERS_ID, MARK, WITH_ENCOUNTERS } from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import {
  actionsLeft,
  clickStartCombat,
  clickUse,
  openSheet,
  partyTool,
  selectTokens,
} from './play';
import {
  ADVERSARY,
  ALL_DUN,
  EMPTY,
  FIGHTER,
  FOUR_CHIPS,
  FULL,
  LOSS,
  ONE_MARK,
  PARTIAL,
  resetScenarios,
  SCENARIOS,
  SURPRISED,
  EMPOWERED,
  TO_DRAIN,
  WANDERER,
  type Scenario,
} from './scenarios';

/** Investiture et sphères d'un personnage, « état:taille » → quantité. */
const read = (page: Page, name: string) =>
  page.evaluate((name) => {
    const actor = game.actors.getName(name);
    const spheres: Record<string, number> = {};
    for (const item of actor.items.filter((item: any) => item.type === 'loot')) {
      const key = `${item.system.price.currency}:${/_([a-z]+)\.webp$/.exec(item.img)![1]}`;
      spheres[key] = (spheres[key] ?? 0) + item.system.quantity;
    }
    return { investiture: actor.system.resources.inv.value as number, spheres };
  }, name);

const start = ({ investiture, spheres }: Scenario) => ({ investiture, spheres });

const itemId = (page: Page, name: string, systemId: string): Promise<string> =>
  page.evaluate(
    ({ name, systemId }) =>
      game.actors.getName(name).items.find((item: any) => item.system.id === systemId).id,
    { name, systemId },
  );

/** Textes des messages du chat. */
const chat = (page: Page): Promise<string[]> =>
  page.evaluate(() => game.messages.map((m: any) => m.content.replace(/<[^>]+>/g, ' ')));
const messages = async (page: Page) => (await chat(page)).length;

/** Ferme les autres fiches : `clickUse` et les avertissements visent une seule fiche. */
async function only(page: Page, name: string): Promise<void> {
  await page.evaluate(async () => {
    for (const app of [...foundry.applications.instances.values()] as any[]) {
      if (app.document?.documentName === 'Actor') await app.close({ animate: false });
    }
  });
  await openSheet(page, 'actions', name);
}

async function breathe(page: Page, name: string): Promise<void> {
  await only(page, name);
  await clickUse(page, await itemId(page, name, 'breathe-stormlight'), name);
}

/** Utilise le pouvoir et accepte la dépense proposée par le système. */
async function power(page: Page, name: string): Promise<void> {
  await only(page, name);
  await clickUse(page, await itemId(page, name, 'test-power'), name);
  await page.locator('dialog.item-consume [data-action="continue"]').click();
}

const warning = (page: Page, text: RegExp) =>
  expect(
    page.locator('#notifications .notification.warning').filter({ hasText: text }),
  ).toBeVisible();

/** Le pouvoir est refusé : avertissement du système, aucun message, rien de dépensé. */
async function powerRefused(page: Page, gm: Page, name: string): Promise<void> {
  const before = { ...(await read(gm, name)), count: await messages(gm) };
  await power(page, name);
  await warning(page, /not enough/i);
  await settled(page, gm);
  expect({ ...(await read(gm, name)), count: await messages(gm) }).toEqual(before);
}

/** Breathe Stormlight est refusée : avertissement, aucun message, investiture et sphères inchangées. */
async function breatheRefused(page: Page, gm: Page, s: Scenario, text: RegExp): Promise<void> {
  const count = await messages(gm);
  await breathe(page, s.name);
  await warning(page, text);
  await settled(page, gm);
  expect(await read(gm, s.name)).toEqual(start(s));
  expect(await messages(gm)).toBe(count);
}

test.use({ extraModules: [ENCOUNTERS_ID] });

for (const who of ['gm', 'player'] as const) {
  test.describe(
    who === 'gm' ? 'recette en MJ' : 'recette en joueur',
    { tag: WITH_ENCOUNTERS },
    () => {
      test('hors combat', async ({ gm, player }) => {
        const page = who === 'gm' ? gm : player;
        await resetScenarios(gm, MARK);
        await expect.poll(() => page.evaluate(() => game.actors.size)).toBe(SCENARIOS.length + 1);

        await test.step(EMPTY.name, async () => {
          await breatheRefused(page, gm, EMPTY, /no charged sphere/i);
          await powerRefused(page, gm, EMPTY.name);
        });

        await test.step(WANDERER.name, async () => {
          await powerRefused(page, gm, WANDERER.name);
          await breathe(page, WANDERER.name);
          const spheres = { 'spheres:mark': 3, 'dun:mark': 1, 'dun:broam': 1, 'spheres:broam': 1 };
          await expect.poll(() => read(gm, WANDERER.name)).toEqual({ investiture: 5, spheres });
          await power(page, WANDERER.name);
          await expect.poll(() => read(gm, WANDERER.name)).toEqual({ investiture: 4, spheres });
        });

        await test.step(PARTIAL.name, async () => {
          await breathe(page, PARTIAL.name);
          await expect
            .poll(() => read(gm, PARTIAL.name))
            .toEqual({ investiture: 5, spheres: { 'dun:mark': 2, 'spheres:mark': 2 } });
          await expect.poll(async () => (await chat(gm)).at(-1)).toContain(PARTIAL.name);
        });

        await test.step(ALL_DUN.name, () =>
          breatheRefused(page, gm, ALL_DUN, /no charged sphere/i),
        );

        await test.step(ONE_MARK.name, async () => {
          await breathe(page, ONE_MARK.name);
          await expect
            .poll(() => read(gm, ONE_MARK.name))
            .toEqual({ investiture: 2, spheres: { 'dun:mark': 1 } });
          await expect.poll(async () => (await chat(gm)).at(-1)).toMatch(/partial recharge/i);
        });

        await test.step(FOUR_CHIPS.name, () =>
          breatheRefused(page, gm, FOUR_CHIPS, /not enough charged spheres/i),
        );
        await test.step(FULL.name, () => breatheRefused(page, gm, FULL, /already full/i));

        await test.step(LOSS.name, async () => {
          await breathe(page, LOSS.name);
          await expect
            .poll(() => read(gm, LOSS.name))
            .toEqual({ investiture: 5, spheres: { 'dun:broam': 1 } });
          await expect
            .poll(async () => (await chat(gm)).at(-1))
            .toMatch(/3 point\(s\) of Stormlight lost/);
        });

        await test.step(TO_DRAIN.name, async () => {
          await only(page, TO_DRAIN.name);
          await gm.waitForFunction(() => canvas.ready);
          await selectTokens(gm, [TO_DRAIN.name]);
          await partyTool(gm, 'discharge', 'no');
          expect(await read(gm, TO_DRAIN.name)).toEqual(start(TO_DRAIN));
          await partyTool(gm, 'discharge', 'yes');
          const dun = { 'dun:mark': 4, 'dun:broam': 1, 'dun:chip': 7 };
          await expect
            .poll(() => read(gm, TO_DRAIN.name))
            .toEqual({ investiture: 2, spheres: dun });
          await expect.poll(async () => (await chat(gm)).at(-1)).toContain(TO_DRAIN.name);
          const count = await messages(gm);
          await breathe(page, TO_DRAIN.name);
          await warning(page, /no charged sphere/i);
          expect(await messages(gm)).toBe(count);

          await partyTool(gm, 'highstorm', 'yes');
          await expect
            .poll(() => read(gm, TO_DRAIN.name))
            .toEqual({
              investiture: 2,
              spheres: { 'spheres:mark': 4, 'spheres:broam': 1, 'spheres:chip': 7 },
            });
          await breathe(page, TO_DRAIN.name);
          await expect.poll(async () => (await read(gm, TO_DRAIN.name)).investiture).toBe(5);
        });
      });

      test('au combat', async ({ gm, player }) => {
        const page = who === 'gm' ? gm : player;
        await resetScenarios(gm, MARK);
        await expect.poll(() => page.evaluate(() => game.actors.size)).toBe(SCENARIOS.length + 1);
        await gm.waitForFunction(() => canvas.ready);
        await gm.evaluate(
          async (names) => {
            const scene = game.scenes.active;
            const combat = await Combat.implementation.create({ scene: scene.id, active: true });
            await combat.createEmbeddedDocuments(
              'Combatant',
              scene.tokens
                .filter((token: any) => names.includes(token.name))
                .map((token: any) => ({
                  tokenId: token.id,
                  sceneId: scene.id,
                  actorId: token.actorId,
                })),
            );
          },
          [FIGHTER.name, SURPRISED.name, EMPOWERED.name, ADVERSARY],
        );
        await clickStartCombat(gm);

        const spheres = { 'spheres:mark': 3, 'dun:mark': 1, 'dun:broam': 1, 'spheres:broam': 1 };
        await expect.poll(() => read(gm, FIGHTER.name)).toEqual({ investiture: 5, spheres });
        // Un seul message, qui nomme le personnage rempli et le surpris ; personne d'autre n'est touché.
        const reports = async () => (await chat(gm)).filter((text) => text.includes(FIGHTER.name));
        await expect.poll(async () => (await reports()).length).toBe(1);
        expect((await reports())[0]).toContain(SURPRISED.name);
        expect((await reports())[0]).toContain(EMPOWERED.name);
        // Surpris à 0 : 1 point, un mark drainé.
        await expect
          .poll(() => read(gm, SURPRISED.name))
          .toEqual({ investiture: 1, spheres: { 'spheres:mark': 4, 'dun:mark': 1 } });
        for (const s of SCENARIOS.filter((s) => s !== FIGHTER && s !== SURPRISED)) {
          // Advanced Encounters (1.3.1.11 et après) remplit un Empowered sans sphère : 5/5, sphères inchangées.
          const expected = s === EMPOWERED ? { ...start(s), investiture: 5 } : start(s);
          await expect.poll(() => read(gm, s.name), s.name).toEqual(expected);
        }

        await gm.evaluate(
          async (name) =>
            game.combat.setCurrentTurnFromCombatant(
              game.combat.combatants.find((combatant: any) => combatant.name === name),
            ),
          FIGHTER.name,
        );
        await expect.poll(() => actionsLeft(page, FIGHTER.name)).toBe(3);
        await power(page, FIGHTER.name);
        await expect.poll(() => read(gm, FIGHTER.name)).toEqual({ investiture: 4, spheres });
        await expect.poll(() => actionsLeft(gm, FIGHTER.name)).toBe(2);

        // Celui qui est resté hors de la rencontre n'a rien reçu : son pouvoir est refusé.
        await powerRefused(page, gm, WANDERER.name);
      });
    },
  );
}
