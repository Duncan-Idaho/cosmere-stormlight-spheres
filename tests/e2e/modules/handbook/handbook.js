// Doublure du Handbook : la monnaie `dun`, avec les dénominations et les taux de `spheres`.
// L'action Breathe Stormlight fictive est dans `content.ts`, copiée dans les personnages du banc.
/* global Hooks, CONFIG, cosmereRPG, foundry */
Hooks.once('init', () => {
  const { denominations } = CONFIG.COSMERE.currencies.spheres;
  cosmereRPG.api.registerCurrency({
    source: 'cosmere-rpg-stormlight-handbook',
    id: 'dun',
    label: 'Dun spheres (test)',
    icon: 'icons/svg/circle.svg',
    denominations: foundry.utils.deepClone(denominations),
  });
});
