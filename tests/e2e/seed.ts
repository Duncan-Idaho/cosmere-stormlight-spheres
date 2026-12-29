// Prépare le monde d'essai, par l'API de Foundry, depuis une session MJ.
import type { Page } from '@playwright/test';
import {
  ALLY,
  APPROACH_ID,
  BREATHE,
  ENCOUNTERS_ID,
  ESSAIS_ID,
  FOE,
  HANDBOOK_ID,
  HERO,
  MARK,
  MAX_INVESTITURE,
  MODULE_ID,
  OFFICIAL,
  PLAYER,
  SOCLE_ID,
  VEILED_ID,
} from './content';
import shipped from '../../module.json' with { type: 'json' };
import handbook from './modules/handbook/module.json' with { type: 'json' };
import { assurerUtilisateur, attendrePret } from './kit/foundry.mjs';

/**
 * Active notre module (sauf `shipped` faux), la doublure du Handbook, `extra` et ce qu'il exige (le socle, avec
 * Advanced Encounters) ; les autres modules du banc sont inactifs. La première page est celle du MJ ; seules les pages dont la liste change sont rechargées, sans reconnexion.
 */
export async function setModules(pages: Page[], extra: string[], shipped = true): Promise<void> {
  const args = {
    wanted: [
      ...(shipped ? [MODULE_ID] : []),
      HANDBOOK_ID,
      ...extra,
      // Foundry ne contrôle pas les dépendances d'un réglage écrit par l'API.
      ...(extra.includes(ENCOUNTERS_ID) && !extra.includes(SOCLE_ID) ? [SOCLE_ID] : []),
    ],
    known: [MODULE_ID, HANDBOOK_ID, ENCOUNTERS_ID, APPROACH_ID, VEILED_ID, SOCLE_ID],
    essais: ESSAIS_ID,
  };
  await pages[0].evaluate(async ({ wanted, known, essais }) => {
    const missing = wanted.filter((id) => !game.modules.get(id));
    if (missing.length) throw new Error(`modules absents de l'instance : ${missing.join(', ')}`);
    const before = game.settings.get('core', 'moduleConfiguration');
    const after = { ...before };
    for (const id of known) after[id] = wanted.includes(id);
    // Absent du monde de recette.
    if (game.modules.get(essais)) after[essais] = true;
    if (Object.keys(after).every((id) => !!after[id] === !!before[id])) return;
    await game.settings.set('core', 'moduleConfiguration', after);
  }, args);
  await Promise.all(
    pages.map(async (page) => {
      const active = () =>
        page.evaluate(
          ({ wanted, known }) =>
            known.every((id) => (game.modules.get(id)?.active ?? false) === wanted.includes(id)),
          args,
        );
      if (await active()) return;
      await page.reload();
      await attendrePret(page);
      if (!(await active())) throw new Error(`modules demandés non actifs : ${args.wanted}`);
    }),
  );
}

/** Plus ancienne version d'Advanced Encounters que ces essais savent jouer. */
const ENCOUNTERS_MINIMUM = '2.0.0';

/**
 * L'instance a aussi le vrai Handbook : ce doit être le nôtre (ou lui, avec `CSPH_HANDBOOK=officiel`). Advanced
 * Encounters et le socle sont ceux que le service sert, à leur dernière release : seul un minimum est exigé.
 */
export async function checkLinks(page: Page): Promise<void> {
  const socle = shipped.relationships.requires.find(({ id }) => id === SOCLE_ID)!;
  const found = await page.evaluate(
    (ids) => ids.map((id) => game.modules.get(id)).map((m: any) => [m.title, m.version]),
    [HANDBOOK_ID, ENCOUNTERS_ID, SOCLE_ID],
  );
  if ((found[0][0] === handbook.title) === OFFICIAL)
    throw new Error(`Handbook ${OFFICIAL ? 'officiel' : 'fictif'} attendu : ${found[0].join(' ')}`);
  const minimums = [
    [ENCOUNTERS_ID, found[1][1], ENCOUNTERS_MINIMUM],
    [SOCLE_ID, found[2][1], socle.compatibility.minimum],
  ];
  for (const [id, version, minimum] of minimums) {
    const old = await page.evaluate(
      ([v, m]) => foundry.utils.isNewerVersion(m, v),
      [version, minimum],
    );
    if (old) throw new Error(`${id} ${version} servi, ${minimum} au moins attendu`);
  }
}

/** Advanced Encounters note sa version au premier chargement : ses notes de version ne s'ouvrent plus ensuite. */
export async function skipReleaseNotes(page: Page): Promise<void> {
  await page.waitForFunction(
    (id) => game.settings.get(id, 'latestVersion') === game.modules.get(id).version,
    ENCOUNTERS_ID,
  );
}

/** Le joueur, sans mot de passe, et une scène active. */
export async function seedWorld(page: Page): Promise<void> {
  await assurerUtilisateur(page, PLAYER);
  await page.evaluate(async () => {
    const scene = await Scene.create({
      name: 'Test scene',
      width: 2000,
      height: 2000,
      padding: 0,
      grid: { size: 100 },
      tokenVision: false,
    });
    await scene.activate();
  });
}

export interface Hero {
  uuid: string;
  /** `_id` de l'action Breathe Stormlight du personnage. */
  breathe: string;
}

/** Crée les acteurs d'un essai : deux personnages du joueur, un adversaire ; investiture du premier vide. */
export async function createActors(page: Page): Promise<Hero> {
  return page.evaluate(
    async ({ hero, ally, foe, player, breathe, max, flags }) => {
      const ownership = { [game.users.getName(player).id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER };
      const system = {
        resources: { inv: { value: 0, max: { override: max, useOverride: true } } },
      };
      // Un jeton reprend les drapeaux de son prototype : la marque passe à tous ceux de l'acteur.
      const prototypeToken = { actorLink: true, flags };
      await Actor.implementation.create([
        { name: hero, type: 'character', ownership, system, prototypeToken, flags },
        { name: ally, type: 'character', ownership, system, prototypeToken, flags },
        { name: foe, type: 'adversary', prototypeToken, flags },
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
      flags: MARK,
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
