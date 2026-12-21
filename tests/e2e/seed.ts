// Prépare le monde d'essai, par l'API de Foundry, depuis une session MJ.
import type { Page } from '@playwright/test';
import {
  ALLY,
  APPROACH_ID,
  BREATHE,
  ENCOUNTERS_ID,
  FOE,
  HANDBOOK_ID,
  HERO,
  MAX_INVESTITURE,
  MODULE_ID,
  PLAYER,
} from './content';
import { waitForReady } from './foundry';

/**
 * Active notre module (sauf `shipped` faux), la doublure du Handbook et `extra` ; les autres modules du banc sont
 * inactifs.
 */
export async function setModules(page: Page, extra: string[], shipped = true): Promise<void> {
  const changed = await page.evaluate(
    async ({ wanted, known, encounters }) => {
      const missing = wanted.filter((id) => !game.modules.get(id));
      if (missing.length) throw new Error(`modules absents de l'instance : ${missing.join(', ')}`);
      if (known.every((id) => (game.modules.get(id)?.active ?? false) === wanted.includes(id)))
        return false;
      const configuration = { ...game.settings.get('core', 'moduleConfiguration') };
      for (const id of known) configuration[id] = wanted.includes(id);
      await game.settings.set('core', 'moduleConfiguration', configuration);
      return wanted.includes(encounters) ? 'encounters' : true;
    },
    {
      wanted: [...(shipped ? [MODULE_ID] : []), HANDBOOK_ID, ...extra],
      known: [MODULE_ID, HANDBOOK_ID, ENCOUNTERS_ID, APPROACH_ID],
      encounters: ENCOUNTERS_ID,
    },
  );
  if (!changed) return;
  await page.reload();
  await waitForReady(page);
  if (changed !== 'encounters') return;
  // Les notes de version d'Advanced Encounters recouvriraient les fiches.
  await page.evaluate(
    (id) => game.settings.set(id, 'latestVersion', game.modules.get(id).version),
    ENCOUNTERS_ID,
  );
  await page.reload();
  await waitForReady(page);
}

/** Le joueur, sans mot de passe, et une scène active. */
export async function seedWorld(page: Page): Promise<void> {
  await page.evaluate(async (player) => {
    await User.create({ name: player, role: CONST.USER_ROLES.PLAYER });
    const scene = await Scene.create({
      name: 'Test scene',
      width: 2000,
      height: 2000,
      padding: 0,
      grid: { size: 100 },
      tokenVision: false,
    });
    await scene.activate();
  }, PLAYER);
}

export interface Hero {
  uuid: string;
  /** `_id` de l'action Breathe Stormlight du personnage. */
  breathe: string;
}

/** Refait les acteurs du banc : deux personnages du joueur, un adversaire ; investiture du premier vide. */
export async function resetActors(page: Page): Promise<Hero> {
  return page.evaluate(
    async ({ hero, ally, foe, player, breathe, max, module }) => {
      for (const combat of [...game.combats]) await combat.delete();
      if (game.settings.settings.has(`${module}.rate`)) {
        await game.settings.set(module, 'rate', 'proportional');
        await game.settings.set(module, 'resetAtStart', false);
        await game.settings.set(module, 'restLoss', 'never');
      }
      const scene = game.scenes.active;
      const tokens = scene.tokens.map((token: any) => token.id);
      await scene.deleteEmbeddedDocuments('Token', tokens);
      await Actor.deleteDocuments(game.actors.map((actor: any) => actor.id));
      await ChatMessage.deleteDocuments(game.messages.map((message: any) => message.id));
      const ownership = { [game.users.getName(player).id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER };
      const system = {
        resources: { inv: { value: 0, max: { override: max, useOverride: true } } },
      };
      const prototypeToken = { actorLink: true };
      await Actor.implementation.create([
        { name: hero, type: 'character', ownership, system, prototypeToken },
        { name: ally, type: 'character', ownership, system, prototypeToken },
        { name: foe, type: 'adversary', prototypeToken },
      ]);
      const actor = game.actors.getName(hero);
      const [action] = await actor.createEmbeddedDocuments('Item', [breathe]);
      return { uuid: actor.uuid, breathe: action.id };
    },
    {
      hero: HERO,
      ally: ALLY,
      foe: FOE,
      player: PLAYER,
      breathe: BREATHE,
      max: MAX_INVESTITURE,
      module: MODULE_ID,
    },
  );
}

/** Une rencontre non commencée avec les trois acteurs, jetons posés sur la scène. */
export async function prepareCombat(page: Page): Promise<void> {
  await page.waitForFunction(() => canvas.ready);
  await page.evaluate(
    async (names) => {
      const scene = game.scenes.active;
      const data = await Promise.all(
        names.map(async (name, index) => {
          const actor = game.actors.getName(name);
          return (
            await actor.getTokenDocument({ x: 300 + 300 * index, y: 500 }, { parent: scene })
          ).toObject();
        }),
      );
      const tokens = await scene.createEmbeddedDocuments('Token', data);
      const combat = await Combat.implementation.create({ scene: scene.id, active: true });
      await combat.createEmbeddedDocuments(
        'Combatant',
        tokens.map((token: any) => ({
          tokenId: token.id,
          sceneId: scene.id,
          actorId: token.actorId,
        })),
      );
    },
    [HERO, ALLY, FOE],
  );
}
