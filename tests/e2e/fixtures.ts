import { expect, test as base, type Page } from '@playwright/test';
import { GM, moduleErrors, PLAYER } from './content';
import { join, leave, type Session } from './foundry';
import { setModules } from './seed';

interface Fixtures {
  /** Modules actifs en plus du nôtre et de la doublure du Handbook. */
  extraModules: string[];
  /** Notre module est actif (défaut) ; faux pour éprouver le système et les modules d'essai seuls. */
  shippedModule: boolean;
  gmSession: Session;
  playerSession: Session;
  /** Page connectée en MJ. */
  gm: Page;
  /** Page connectée avec l'utilisateur joueur. */
  player: Page;
}

/** Chaque session vérifie à la fin qu'aucune erreur de console ne vient de nos modules. */
async function session(
  browser: Parameters<typeof join>[0],
  baseURL: string,
  user: string,
  use: (session: Session) => Promise<void>,
) {
  const opened = await join(browser, baseURL, user);
  try {
    await use(opened);
    expect(moduleErrors(opened.errors), `erreurs de nos modules (${user})`).toEqual([]);
  } finally {
    await leave(opened);
  }
}

export const test = base.extend<Fixtures>({
  extraModules: [[], { option: true }],
  shippedModule: [true, { option: true }],
  gmSession: async ({ browser, baseURL, extraModules, shippedModule }, use) =>
    session(browser, baseURL!, GM, async (opened) => {
      await setModules(opened.page, extraModules, shippedModule);
      await use(opened);
    }),
  playerSession: async ({ browser, baseURL, gmSession }, use) => {
    void gmSession; // demandée pour l'ordre seulement : les modules sont choisis avant que le joueur arrive
    await session(browser, baseURL!, PLAYER, use);
  },
  gm: async ({ gmSession }, use) => use(gmSession.page),
  player: async ({ playerSession }, use) => use(playerSession.page),
});

export { expect };
