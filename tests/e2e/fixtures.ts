// Fixtures du kit (tests/e2e/kit/fixtures.mjs) : une session MJ et une session joueur par worker, avec le canevas
// (Advanced Encounters lit les jetons affichés), et la remise à zéro par l'API après chaque essai.
import { expect, type Page } from '@playwright/test';
import type { SessionBanc } from './kit/fixtures.mjs';
import { creerFixtures } from './kit/fixtures.mjs';
import { ESSAIS_ID, GM, moduleErrors, PLAYER } from './content';
import { setModules } from './seed';

interface Fixtures {
  /** Modules actifs en plus du nôtre et des doublures du banc. */
  extraModules: string[];
  /** Notre module est actif (défaut) ; faux pour éprouver le système et les modules d'essai seuls. */
  shippedModule: boolean;
  /** Page du MJ, avec les modules de l'essai. */
  gm: Page;
  /** Page du joueur, avec les modules de l'essai. */
  player: Page;
  checkSessions: void;
}

/** Sessions ouvertes dans ce worker, et nombre d'erreurs déjà contrôlées. */
const checked = new Map<SessionBanc, number>();
const track = (session: SessionBanc) => checked.set(session, checked.get(session) ?? 0);

const kit = creerFixtures({
  mj: GM,
  joueur: PLAYER,
  canvas: true,
  moduleEssai: ESSAIS_ID,
  // Les messages viennent du système et de notre module : ils ne portent pas la marque du banc.
  toutSupprimer: ['combats', 'messages'],
});

export const test = kit.extend<Fixtures>({
  extraModules: [[], { option: true }],
  shippedModule: [true, { option: true }],
  gm: async ({ mj, extraModules, shippedModule }, use) => {
    track(mj);
    // Le joueur, s'il est déjà connecté, suit le MJ, même quand l'essai ne se sert pas de lui.
    const others = [...checked.keys()].filter((session) => session !== mj);
    await setModules(
      [mj, ...others].map(({ page }) => page),
      extraModules,
      shippedModule,
    );
    await use(mj.page);
  },
  player: async ({ gm, joueur, extraModules, shippedModule }, use) => {
    track(joueur);
    await setModules([gm, joueur.page], extraModules, shippedModule);
    await use(joueur.page);
  },
  // Après chaque essai, dans chaque session ouverte : aucune erreur de console ne vient de nos modules.
  checkSessions: [
    async ({ mj }, use) => {
      track(mj);
      await use();
      for (const [session, seen] of checked) {
        // Les notifications d'un essai ne doivent pas compter dans le suivant.
        await session.page.evaluate(() => void ui.notifications.clear());
        const errors = session.erreurs.slice(seen);
        checked.set(session, session.erreurs.length);
        expect
          .soft(moduleErrors(errors), `erreurs de nos modules (${session.utilisateur})`)
          .toEqual([]);
      }
    },
    { auto: true },
  ],
});

export { expect };
