// Personnages de la recette en jeu (`npm run recette`), joués d'abord par `recette.spec.ts` : mêmes données des deux
// côtés. Tous Radiants, avec l'action Breathe Stormlight et un pouvoir fictif qui coûte 1 point d'investiture.
import type { Page } from '@playwright/test';
import { BREATHE, MODULE_ID, PLAYER } from './content';

export const MAX = 5;
/** Coût du pouvoir fictif, en points d'investiture. */
export const POWER_COST = 1;

export interface Scenario {
  name: string;
  investiture: number;
  /** « état:taille » → quantité. */
  spheres: Record<string, number>;
  surprised?: boolean;
  empowered?: boolean;
  /** Ce qu'il faut essayer, et ce qui doit se passer : écrit dans le journal du monde. */
  guide: string;
}

const scenario = (
  name: string,
  investiture: number,
  spheres: Record<string, number>,
  guide: string,
  surprised = false,
  empowered = false,
): Scenario => ({ name, investiture, spheres, guide, surprised, empowered });

export const EMPTY = scenario(
  '1 Sans sphère',
  0,
  {},
  'Breathe Stormlight : refusée, « Aucune sphère chargée ». Le pouvoir : refusé par le système.',
);
export const FIGHTER = scenario(
  '2 Au combat',
  0,
  { 'spheres:mark': 4, 'spheres:broam': 2 },
  "À mettre dans une rencontre. Au lancement : 5/5, 1 broam (4 points) et 1 mark deviennent dun, aucune action dépensée. Le pouvoir marche ensuite et coûte 1 point d'investiture.",
);
export const WANDERER = scenario(
  '3 Hors combat',
  0,
  { 'spheres:mark': 4, 'spheres:broam': 2 },
  'À laisser hors de la rencontre. Le pouvoir est refusé ; après Breathe Stormlight : 5/5, 1 broam et 1 mark dun, et le pouvoir marche.',
);
export const PARTIAL = scenario(
  '4 Entamé',
  3,
  { 'spheres:mark': 4 },
  'Breathe Stormlight : 5/5, 2 marks seulement deviennent dun, 2 restent chargés.',
);
export const ALL_DUN = scenario(
  '5 Tout dun',
  2,
  { 'dun:mark': 3, 'dun:broam': 1 },
  "Breathe Stormlight : refusée, l'investiture reste à 2. Après une highstorm : 5/5 possible.",
);
export const SURPRISED = scenario(
  '6 Surpris',
  0,
  { 'spheres:mark': 5 },
  "À mettre dans la même rencontre que le 2 : surpris, il passe de 0 à 1 en drainant un mark (4 restent chargés) ; le message le dit. Avec l'option « Début de combat : la Stormlight se perd puis se recharge », même résultat ; le 2, lui, repart de 0 puis est rempli.",
  true,
);
export const ONE_MARK = scenario(
  '7 Un seul mark',
  1,
  { 'spheres:mark': 1 },
  'Breathe Stormlight : 2/5, et le chat dit que la recharge est partielle.',
);
export const FOUR_CHIPS = scenario(
  '8 Quatre chips',
  1,
  { 'spheres:chip': 4 },
  'Breathe Stormlight : refusée, il faut 5 chips pour 1 point ; les 4 chips restent chargés.',
);
export const FULL = scenario(
  '9 Plein',
  MAX,
  { 'spheres:mark': 3 },
  "Breathe Stormlight : refusée, l'investiture est déjà pleine ; rien n'est drainé.",
);

export const LOSS = scenario(
  '10 Perte',
  4,
  { 'spheres:broam': 1 },
  'Breathe Stormlight : 5/5, le broam devient dun et le chat annonce 3 points de Lumière perdus. Le réglage « Taux de Stormlight » (réglages du module) permet de comparer.',
);

export const TO_DRAIN = scenario(
  '11 Décharge',
  2,
  { 'spheres:mark': 3, 'spheres:broam': 1, 'spheres:chip': 7, 'dun:mark': 1 },
  "Choisir son jeton, puis l'outil lune des contrôles des jetons (« Décharger les sphères ») : annuler ne change rien ; confirmer rend tout dun, l'investiture reste à 2 et Breathe Stormlight est refusée. Après une highstorm, elle marche : 5/5. Sans jeton choisi, l'outil vide tout le groupe.",
);

export const EMPOWERED = scenario(
  '12 Empowered',
  1,
  { 'spheres:mark': 3 },
  "À mettre dans la même rencontre que le 2 : aucune sphère ne devient dun et le message le cite. Sans Advanced Encounters, l'investiture reste à 1 (rien ne la recharge) ; avec sa version qui recharge les Empowered, 5/5. Breathe Stormlight draine comme d'habitude.",
  false,
  true,
);

export const SCENARIOS = [
  EMPTY,
  FIGHTER,
  WANDERER,
  PARTIAL,
  ALL_DUN,
  SURPRISED,
  ONE_MARK,
  FOUR_CHIPS,
  FULL,
  LOSS,
  TO_DRAIN,
  EMPOWERED,
];
export const ADVERSARY = 'Adversaire';

const RADIANT = {
  name: 'Test Radiant path',
  type: 'path',
  img: 'icons/svg/sun.svg',
  system: { id: 'test-radiant', type: 'radiant' },
};

export const POWER = {
  name: 'Test power (1 Investiture)',
  type: 'action',
  img: 'icons/svg/lightning.svg',
  system: {
    id: 'test-power',
    type: 'basic',
    description: { value: '<p>Fictional power of the test bench.</p>' },
    activation: {
      type: 'utility',
      cost: { value: 1, type: 'act' },
      consumption: [
        {
          type: 'resource',
          value: { min: POWER_COST, max: POWER_COST, actual: POWER_COST },
          resource: 'inv',
          matchDocument: {
            steps: [{ target: 'ancestor', documentType: 'Actor', matchBy: 'document-type' }],
          },
        },
      ],
    },
  },
};

const data = {
  scenarios: SCENARIOS,
  adversary: ADVERSARY,
  player: PLAYER,
  max: MAX,
  module: MODULE_ID,
  items: [RADIANT, BREATHE, POWER],
  flags: {},
  images: 'systems/cosmere-rpg/assets/icons/stormlight/items/spheres',
};

/**
 * Refait personnages, jetons et journal ; efface rencontres et messages. Tourne dans Foundry : aucune variable
 * extérieure. Sert aussi de macro au MJ du monde de recette.
 */
async function reset(d: typeof data): Promise<void> {
  for (const combat of [...game.combats]) await combat.delete();
  if (game.settings.settings.has(`${d.module}.rate`)) {
    await game.settings.set(d.module, 'rate', 'proportional');
  }
  const scene = game.scenes.active;
  await scene.deleteEmbeddedDocuments(
    'Token',
    scene.tokens.map((token: any) => token.id),
  );
  await Actor.deleteDocuments(game.actors.map((actor: any) => actor.id));
  await ChatMessage.deleteDocuments(game.messages.map((message: any) => message.id));
  const ownership = { [game.users.getName(d.player).id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER };
  const token = {
    actorLink: true,
    displayName: CONST.TOKEN_DISPLAY_MODES.ALWAYS,
    flags: d.flags,
  };
  const actors: any[] = [];
  for (const s of d.scenarios) {
    const actor = await Actor.implementation.create({
      name: s.name,
      type: 'character',
      ownership,
      flags: d.flags,
      prototypeToken: { ...token, name: s.name },
      system: {
        resources: { inv: { value: s.investiture, max: { override: d.max, useOverride: true } } },
      },
    });
    const spheres = Object.entries(s.spheres).map(([key, quantity]) => {
      const [currency, size] = key.split(':');
      return {
        name: `Diamond ${size}`,
        type: 'loot',
        img: `${d.images}/sphere_diamond_${size}.webp`,
        system: {
          isMoney: true,
          quantity,
          price: { value: 1, currency, denomination: { primary: 'mark', secondary: 'none' } },
        },
      };
    });
    await actor.createEmbeddedDocuments('Item', [...d.items, ...spheres]);
    if (s.surprised) await actor.toggleStatusEffect('surprised', { active: true });
    if (s.empowered) await actor.toggleStatusEffect('empowered', { active: true });
    actors.push(actor);
  }
  actors.push(
    await Actor.implementation.create({
      name: d.adversary,
      type: 'adversary',
      flags: d.flags,
      prototypeToken: { ...token, name: d.adversary },
    }),
  );
  const tokens = await Promise.all(
    actors.map(async (actor, index) =>
      (
        await actor.getTokenDocument(
          { x: 300 + 300 * (index % 5), y: 400 + 400 * Math.floor(index / 5) },
          { parent: scene },
        )
      ).toObject(),
    ),
  );
  await scene.createEmbeddedDocuments('Token', tokens);
}

/** `flags` : la marque du banc (aucune dans le monde de recette). */
export const resetScenarios = (page: Page, flags: object = {}): Promise<void> =>
  page.evaluate(reset, { ...data, flags });

/** Le journal des scénarios, et la macro du MJ qui remet tout à l'état de départ. */
export async function addGuide(page: Page): Promise<void> {
  const rows = SCENARIOS.map((s) => `<li><strong>${s.name}</strong> : ${s.guide}</li>`).join('');
  await page.evaluate(
    async ({ content, command }) => {
      // Un monde déjà ouvert : le journal et la macro d'avant sont remplacés.
      await game.journal.getName('Scénarios de recette')?.delete();
      await game.macros.getName('Remettre les scénarios à zéro')?.delete();
      const journal = await JournalEntry.create({
        name: 'Scénarios de recette',
        ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER },
        pages: [{ name: 'Scénarios', type: 'text', text: { content, format: 1 } }],
      });
      const macro = await Macro.create({
        name: 'Remettre les scénarios à zéro',
        type: 'script',
        img: 'icons/svg/regen.svg',
        command,
      });
      await game.user.assignHotbarMacro(macro, 1);
      journal.sheet.render(true);
    },
    {
      content: `<ul>${rows}</ul><p>La macro 1 du MJ remet tout à l'état de départ.</p>`,
      command: `await (${reset.toString()})(${JSON.stringify(data)});`,
    },
  );
}
