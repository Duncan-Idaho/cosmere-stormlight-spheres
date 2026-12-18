// Mécanismes à l'essai (#3), hors du module livré.
/* global Hooks, CONFIG, game, setTimeout */

const approche = {
  /** `condition` : filtre de l'événement `use` ; `regle` : `disabled` le temps de l'événement. */
  mode: 'condition',
  annuler: false,
  utilisations: 0,
  debuts: [],
};
globalThis.csphApproche = approche;

// L'acteur qui utilise l'action, et non `item.actor` : une action de compendium n'en a pas.
const concerne = (item, options) =>
  item.system.id === 'breathe-stormlight' && options?.actor?.type === 'character';

Hooks.once('init', () => {
  Hooks.on('cosmere-rpg.preUseItem', (item, options) => {
    if (approche.annuler && concerne(item, options)) return false;
  });

  // Enregistré à `init`, donc appelé avant le moteur d'événements du système, qui s'enregistre à `ready`.
  Hooks.on('cosmere-rpg.useItem', (item, options) => {
    if (!concerne(item, options)) return;
    approche.utilisations++;
    if (approche.mode !== 'regle') return;
    const regles = [...item.system.events].filter(
      (regle) => regle.event === 'use' && !regle.disabled,
    );
    for (const regle of regles) regle.disabled = true;
    // Le moteur lit `disabled` dans les microtâches qui suivent le hook.
    setTimeout(() => {
      for (const regle of regles) regle.disabled = false;
    });
  });

  Hooks.on('combatStart', (combat, donnees) => {
    approche.debuts.push({
      utilisateur: game.user.name,
      tour: donnees.turn,
      surpris: combat.combatants
        .filter((c) => c.actor.statuses.has('surprised'))
        .map((c) => c.name),
      combattants: combat.combatants.map((c) => c.name).sort(),
    });
  });
});

Hooks.once('setup', () => {
  // Le moteur relit `condition` à chaque événement.
  const evenement = CONFIG.COSMERE.items.events.types.use;
  const origine = evenement.condition;
  evenement.condition = (item, options, ...reste) =>
    approche.mode === 'condition' && concerne(item, options)
      ? false
      : (origine?.(item, options, ...reste) ?? true);
});
