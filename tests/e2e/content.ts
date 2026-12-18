// Monde du banc : objets fictifs, écrits pour lui. Aucun texte ni image des livres ou des modules payants.

export const MODULE_ID = 'cosmere-stormlight-spheres';
/** Doublure du Handbook (`modules/handbook/`) : même identifiant, que notre `module.json` exige. */
export const HANDBOOK_ID = 'cosmere-rpg-stormlight-handbook';
export const ENCOUNTERS_ID = 'cosmere-advanced-encounters';
/** Mécanismes à l'essai (`modules/approche/`), hors du module livré. */
export const APPROACH_ID = 'csph-e2e-approche';

export const WORLD = 'essai';
export const GM = 'Gamemaster';
export const PLAYER = 'Joueur e2e';
export const HERO = 'Test Wanderer';
export const ALLY = 'Second Wanderer';
export const FOE = 'Test Moth';

export const BREATHE_ID = 'breathe-stormlight';
export const RULE_ID = 'csphE2eRule00001';
export const MAX_INVESTITURE = 7;

/** L'action fictive : `system.id`, coût et règle de même forme que celle du Handbook. */
export const BREATHE = {
  name: 'Breathe Stormlight',
  type: 'action',
  img: 'icons/svg/light.svg',
  system: {
    id: BREATHE_ID,
    type: 'basic',
    description: { value: '<p>Test lantern refill.</p>' },
    activation: { type: 'utility', cost: { value: 2, type: 'act' } },
    events: {
      [RULE_ID]: {
        id: RULE_ID,
        description: 'Test refill',
        order: 0,
        event: 'use',
        handler: {
          type: 'execute-macro',
          inline: true,
          macro: {
            type: 'script',
            command:
              "await actor.update({ 'system.resources.inv.value': actor.system.resources.inv.max.value });",
          },
        },
      },
    },
  },
};

/** Une instance de recette de l'humain (`…recette…`) n'est jamais effacée par un banc. */
export function assertInstanceName(name: string): void {
  if (/recette/i.test(name)) {
    throw new Error(`${name} : nom réservé à la recette de l'humain, en prendre un autre`);
  }
}

/** Les erreurs de console qui viennent de nos modules (message ou pile qui les nomme). */
export const moduleErrors = (errors: readonly string[]): string[] =>
  errors.filter((error) => [MODULE_ID, HANDBOOK_ID, APPROACH_ID].some((id) => error.includes(id)));
