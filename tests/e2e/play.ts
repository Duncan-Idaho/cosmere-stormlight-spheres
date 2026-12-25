// Gestes réels (souris) et lecture des données, depuis une page Foundry.
import type { Locator, Page } from '@playwright/test';
import { ENCOUNTERS_ID, HERO } from './content';
import { expect } from './fixtures';

const clearNotifications = (page: Page) => page.evaluate(() => void ui.notifications.clear());

async function showSidebarTab(page: Page, tab: string): Promise<Locator> {
  await clearNotifications(page);
  const expanded = page.locator(`#sidebar-content.expanded #${tab}.active`);
  // Un clic sur l'onglet déjà ouvert replierait la barre.
  if (!(await expanded.count())) {
    await page.locator(`#sidebar [role="tab"][data-tab="${tab}"]`).click();
  }
  await expect(expanded).toBeVisible();
  return expanded;
}

/** Ouvre la fiche du personnage depuis la barre latérale, sur l'onglet donné. */
export async function openSheet(page: Page, tab: string, name = HERO): Promise<Locator> {
  const sheet = page.locator('.application.sheet.actor').filter({ hasText: name });
  if (!(await sheet.count())) {
    const directory = await showSidebarTab(page, 'actors');
    await directory.getByText(name, { exact: true }).click();
  }
  await expect(sheet).toBeVisible();
  await sheet.locator(`nav a[data-tab="${tab}"], [data-action="tab"][data-tab="${tab}"]`).click();
  await expect(sheet.locator(`.tab[data-tab="${tab}"]`)).toBeVisible();
  return sheet;
}

/** Clique « utiliser » sur une action de la fiche. */
export async function clickUse(page: Page, itemId: string, name = HERO): Promise<void> {
  const sheet = await openSheet(page, 'actions', name);
  await clearNotifications(page);
  await sheet.locator(`li[data-item-id="${itemId}"] [data-action="use-item"]`).first().click();
}

/** Commence la rencontre par le bouton de l'onglet Combat. */
export async function clickStartCombat(page: Page): Promise<void> {
  const tracker = await showSidebarTab(page, 'combat');
  await tracker.locator('[data-action="startCombat"]').click();
  await expect.poll(() => page.evaluate(() => game.combat.round)).toBe(1);
}

export const investiture = (page: Page, uuid: string): Promise<number> =>
  page.evaluate(async (uuid) => (await fromUuid(uuid)).system.resources.inv.value, uuid);

/** Cartes de chat d'un item. */
export const cards = (page: Page, itemId: string): Promise<number> =>
  page.evaluate(
    (id) =>
      game.messages.filter((message: any) =>
        message.flags['cosmere-rpg']?.message?.item?.endsWith(`.${id}`),
      ).length,
    itemId,
  );

/** Actions restantes d'un combattant, d'après Advanced Encounters. */
export const actionsLeft = (page: Page, name = HERO): Promise<number> =>
  page.evaluate(
    ({ name, id }) =>
      game.combat.combatants
        .find((combatant: any) => combatant.actor.name === name)
        .getFlag(id, 'actionsAvailableGroups')?.[0]?.remaining ?? -1,
    { name, id: ENCOUNTERS_ID },
  );

/** Les items tels que le client les tient (`_source`) et tels que le serveur les donne à un nouvel arrivant. */
export async function readItems(page: Page, uuid: string): Promise<{ client: any[]; base: any[] }> {
  return page.evaluate(async (uuid) => {
    const actor = await fromUuid(uuid);
    // Une copie demandée au serveur, sans toucher celle que le client tient.
    const Cls: any = actor.constructor;
    const [stored] = await Cls.database.get(Cls, { query: { _id: actor.id } });
    return {
      client: JSON.parse(JSON.stringify(actor.toObject().items)),
      base: JSON.parse(JSON.stringify(stored.toObject().items)),
    };
  }, uuid);
}

/** Choisit les jetons de ces personnages, et eux seuls. */
export const selectTokens = (page: Page, names: string[]): Promise<void> =>
  page.evaluate((names) => {
    canvas.tokens.releaseAll();
    for (const token of canvas.tokens.placeables) {
      if (names.includes(token.actor.name)) token.control({ releaseOthers: false });
    }
  }, names);

/** Clique un outil du MJ (highstorm ou décharge) puis répond à son dialogue. */
export async function partyTool(
  page: Page,
  action: 'highstorm' | 'discharge',
  answer: 'yes' | 'no',
): Promise<void> {
  const name = action === 'highstorm' ? 'csphHighstorm' : 'csphDischarge';
  await clearNotifications(page);
  await page.locator(`[data-tool="${name}"]`).click();
  const dialog = page.locator('dialog').filter({ has: page.locator(`.csph-${action}`) });
  await dialog.locator(`button[data-action="${answer}"]`).click();
  await expect(dialog).toHaveCount(0);
}
