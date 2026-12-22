// Veiled Paths (#40) : devant un joueur dont le personnage a la Stormlight voilée, les messages ne la nomment pas ;
// le MJ lit le texte complet.
import type { Page } from '@playwright/test';
import { ALLY, HERO, VEILED_ID } from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import { clickStartCombat, clickUse, investiture } from './play';
import { createActors, prepareCombat } from './seed';

const NAMES = /Stormlight|investiture/i;

const sphere = (size: string, quantity: number) => ({
  name: `Test diamond ${size}`,
  type: 'loot',
  img: `icons/svg/sphere_diamond_${size}.webp`,
  system: { isMoney: true, quantity, price: { value: 1, currency: 'spheres' } },
});

/** Deux personnages avec des sphères ; la Stormlight du premier voilée (`veiled`). */
async function setup(gm: Page, veiled: boolean) {
  const hero = await createActors(gm);
  await gm.evaluate(
    async ({ uuid, ally, items, id, veiled }) => {
      const actor = await fromUuid(uuid);
      await actor.createEmbeddedDocuments('Item', items);
      await game.actors.getName(ally).createEmbeddedDocuments('Item', items);
      if (veiled) await actor.setFlag(id, 'veils', { stormlight: true });
    },
    { uuid: hero.uuid, ally: ALLY, items: [sphere('mark', 3)], id: VEILED_ID, veiled },
  );
  return hero;
}

/** Messages du module tels qu'affichés dans le chat (en-tête compris), sans les cartes du système. */
const shown = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    const messages = game.messages.filter(
      (m: any) => !m.flags['cosmere-rpg'] && !m.flags.core?.nue && m.visible,
    );
    const rendered = await Promise.all(messages.map((m: any) => m.renderHTML()));
    return rendered
      .filter((html: any) => !html.classList.contains('csph-hidden'))
      .map((html: any) => html.textContent.replace(/\s+/g, ' '));
  });

test.use({ extraModules: [VEILED_ID] });

test('Breathe Stormlight et début de rencontre : neutres au joueur, complets au MJ', async ({
  gm,
  player,
}) => {
  const hero = await setup(gm, true);
  await expect
    .poll(() => player.evaluate(async (uuid) => (await fromUuid(uuid)).items.size, hero.uuid))
    .toBe(2);
  await clickUse(player, hero.breathe);
  await expect.poll(() => investiture(gm, hero.uuid)).toBe(3);
  await expect.poll(async () => (await shown(player)).length).toBe(1);
  await expect.poll(async () => (await shown(gm)).length).toBe(1);
  expect((await shown(player))[0]).toContain(HERO);
  expect((await shown(player))[0]).not.toMatch(NAMES);
  expect((await shown(gm))[0]).toContain('+3');

  await prepareCombat(gm);
  await clickStartCombat(gm);
  await expect.poll(async () => (await shown(player)).length).toBe(2);
  await settled(gm, player);
  const [, neutral] = await shown(player);
  // L'allié, non voilé, garde sa ligne ; rien du personnage voilé sur l'investiture.
  expect(neutral).not.toContain('Stormlight Spheres');
  expect(neutral).not.toContain('Stormlight at the start');
  expect(neutral).toContain(ALLY);
  expect(neutral).not.toContain(`${HERO}:`);
  const [, full] = await shown(gm);
  expect(full).toContain('Stormlight at the start');
  expect(full).toContain(HERO);
});

test('personnage non voilé : messages inchangés', async ({ gm, player }) => {
  const hero = await setup(gm, false);
  await expect
    .poll(() => player.evaluate(async (uuid) => (await fromUuid(uuid)).items.size, hero.uuid))
    .toBe(2);
  await clickUse(player, hero.breathe);
  await expect.poll(async () => (await shown(player)).length).toBe(1);
  expect((await shown(player))[0]).toContain('breathes in Stormlight');
});

for (const [mode, veiled] of [
  ['veiled', true],
  ['all', false],
] as const) {
  test(`drainage caché (${mode}) : rien du personnage chez le joueur, complet au MJ`, async ({
    gm,
    player,
    reglages,
  }) => {
    await reglages.poser('cosmere-stormlight-spheres.hideDrain', mode);
    const hero = await setup(gm, veiled);
    await expect
      .poll(() => player.evaluate(async (uuid) => (await fromUuid(uuid)).items.size, hero.uuid))
      .toBe(2);
    await clickUse(player, hero.breathe);
    await expect.poll(() => investiture(gm, hero.uuid)).toBe(3);
    await expect.poll(async () => (await shown(gm)).length).toBe(1);
    expect((await shown(gm))[0]).toContain('+3');

    await gm.evaluate(async (uuid) => {
      await (await fromUuid(uuid)).update({ 'system.resources.inv.value': 0 });
    }, hero.uuid);
    await gm.evaluate(
      async ({ uuid, item }) => (await fromUuid(uuid)).createEmbeddedDocuments('Item', [item]),
      { uuid: hero.uuid, item: sphere('broam', 1) },
    );
    await prepareCombat(gm);
    await clickStartCombat(gm);
    await expect.poll(async () => (await shown(gm)).length).toBe(2);
    await settled(gm, player);
    expect((await shown(gm))[1]).toContain(HERO);

    // Chez le joueur : ni le Breathe (dont il est l'auteur) ni le personnage dans le récapitulatif.
    const seen = await shown(player);
    expect(seen.join()).not.toContain(HERO);
    expect(seen).toHaveLength(mode === 'all' ? 0 : 1);
    await expect(player.locator('#chat .chat-message:visible', { hasText: HERO })).toHaveCount(0);
  });
}

test('refus et repos : ni l’avertissement ni le message ne nomment au joueur', async ({
  gm,
  player,
}) => {
  const hero = await setup(gm, true);
  await gm.evaluate(async (uuid) => {
    const actor = await fromUuid(uuid);
    await actor.update({ 'system.resources.inv.value': 7 });
    await actor.toggleStatusEffect('empowered', { active: true });
  }, hero.uuid);
  await clickUse(player, hero.breathe);
  await expect(player.locator('#notifications .notification.warning')).toHaveText(
    /Nothing happens\./,
  );

  await player.evaluate(
    async (uuid) => (await fromUuid(uuid)).longRest({ dialog: false }),
    hero.uuid,
  );
  await expect.poll(async () => (await shown(player)).length).toBe(1);
  await expect.poll(async () => (await shown(gm)).length).toBe(1);
  expect((await shown(player))[0]).not.toMatch(/Empowered|Stormlight|investiture/i);
  expect((await shown(gm))[0]).toContain('no longer Empowered');
});
