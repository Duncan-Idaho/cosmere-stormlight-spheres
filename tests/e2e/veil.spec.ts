// Drainage caché et Veiled Paths (#40, #45, #54) : selon le lecteur, le texte complet ou l'investiture seule, sans un
// mot sur les sphères ni la Stormlight ; le MJ lit tout.
import type { Page } from '@playwright/test';
import { ALLY, BREATHE, HERO, MODULE_ID, NEIGHBOUR, PLAYER, VEILED_ID } from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import { clickStartCombat, clickUse, investiture } from './play';
import { createActors, prepareCombat } from './seed';

const SECRET = /sphere|stormlight|\blit\b|\bdun\b/i;

const sphere = (size: string, quantity: number) => ({
  name: `Test diamond ${size}`,
  type: 'loot',
  img: `icons/svg/sphere_diamond_${size}.webp`,
  system: { isMoney: true, quantity, price: { value: 1, currency: 'spheres' } },
});

interface Person {
  name: string;
  uuid: string;
  breathe: string;
}

/**
 * HERO, à la Stormlight voilée, et ALLY, non voilé : `own` est au joueur, l'autre au voisin (jamais connecté). Chacun a
 * Breathe Stormlight et 3 marks.
 */
async function setup(gm: Page, player: Page, own: string): Promise<{ own: Person; other: Person }> {
  await createActors(gm);
  const people = await gm.evaluate(
    async ({ names, own, users, breathe, spheres, veiled, id }) => {
      const [player, neighbour] = users.map((name) => game.users.getName(name).id);
      const people = [];
      for (const name of names) {
        const actor = game.actors.getName(name);
        const mine = name === own;
        await actor.update({ ownership: { [player]: mine ? 3 : 0, [neighbour]: mine ? 0 : 3 } });
        if (name === veiled) await actor.setFlag(id, 'veils', { stormlight: true });
        await actor.deleteEmbeddedDocuments(
          'Item',
          actor.items.map((item: any) => item.id),
        );
        await actor.createEmbeddedDocuments('Item', [breathe, ...spheres]);
        // Les documents créés ne reviennent pas toujours dans l'ordre demandé.
        const action = actor.items.find((item: any) => item.type === 'action');
        people.push({ name, uuid: actor.uuid, breathe: action.id });
      }
      return people;
    },
    {
      names: [HERO, ALLY],
      own,
      users: [PLAYER, NEIGHBOUR],
      breathe: BREATHE,
      spheres: [sphere('mark', 3)],
      veiled: HERO,
      id: VEILED_ID,
    },
  );
  await expect
    .poll(() =>
      player.evaluate(
        (names) => names.map((name) => game.actors.getName(name)?.items.size),
        [HERO, ALLY],
      ),
    )
    .toEqual([2, 2]);
  const find = (mine: boolean) => people.find(({ name }: Person) => (name === own) === mine)!;
  return { own: find(true), other: find(false) };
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

for (const mode of ['never', 'veiled', 'all']) {
  for (const veiled of [true, false]) {
    const complete = !veiled && mode !== 'all';
    const reader = veiled ? 'joueur voilé' : 'joueur non voilé';
    test(`« ${mode} », ${reader} : texte ${complete ? 'complet' : 'sans sphères'}, complet au MJ`, async ({
      gm,
      player,
      reglages,
    }) => {
      await reglages.poser(`${MODULE_ID}.hideDrain`, mode);
      const { own, other } = await setup(gm, player, veiled ? HERO : ALLY);

      // Son personnage, par le joueur (auteur du message) ; celui du voisin, par le MJ.
      await clickUse(player, own.breathe, own.name);
      await expect.poll(async () => (await shown(gm)).length).toBe(1);
      await clickUse(gm, other.breathe, other.name);
      await expect.poll(async () => (await shown(gm)).length).toBe(2);
      expect(await investiture(gm, own.uuid)).toBe(3);

      await gm.evaluate(
        async ({ uuids, item }) => {
          for (const uuid of uuids) {
            await (await fromUuid(uuid)).createEmbeddedDocuments('Item', [item]);
          }
        },
        { uuids: [own.uuid, other.uuid], item: sphere('broam', 1) },
      );
      await prepareCombat(gm);
      await clickStartCombat(gm);
      await expect.poll(async () => (await shown(gm)).length).toBe(3);
      await expect.poll(async () => (await shown(player)).length).toBe(3);
      await settled(gm, player);

      const pages = [
        [await shown(gm), true],
        [await shown(player), complete],
      ] as const;
      for (const [[first, second, start], full] of pages) {
        expect(first).toContain(own.name);
        expect(second).toContain(other.name);
        for (const { name } of [own, other]) {
          expect(start).toContain(`${name}: investiture filled (+4).`);
        }
        for (const text of [first, second]) {
          expect(text).toContain(
            full ? 'breathes in Stormlight: +3' : 'recharges investiture: +3 (3/7).',
          );
        }
        for (const text of [first, second, start]) {
          if (full) expect(text).toMatch(/Spheres drained/);
          else expect(text).not.toMatch(SECRET);
        }
      }
      // Le vrai journal du joueur, pas seulement un rendu refait.
      await expect(
        player.locator('#chat .chat-message', { hasText: 'investiture filled' }),
      ).toContainText(complete ? 'Spheres drained' : 'Start of the encounter');
    });
  }
}

test('avertissement de refus : neutre pour un joueur voilé', async ({ gm, player }) => {
  const { own } = await setup(gm, player, HERO);
  await gm.evaluate(
    async (uuid) => (await fromUuid(uuid)).update({ 'system.resources.inv.value': 7 }),
    own.uuid,
  );
  await expect.poll(() => investiture(player, own.uuid)).toBe(7);
  await clickUse(player, own.breathe, own.name);
  await expect(player.locator('#notifications .notification.warning')).toHaveText(
    /Nothing happens\./,
  );
});

for (const name of [HERO, ALLY]) {
  test(`repos (${name === HERO ? 'voilé' : 'non voilé'}) : au nom du personnage, même texte pour tous`, async ({
    gm,
    player,
  }) => {
    const { own } = await setup(gm, player, name);
    await gm.evaluate(
      async (uuid) => (await fromUuid(uuid)).toggleStatusEffect('empowered', { active: true }),
      own.uuid,
    );
    await expect
      .poll(() =>
        player.evaluate(async (uuid) => (await fromUuid(uuid)).statuses.has('empowered'), own.uuid),
      )
      .toBe(true);
    await player.evaluate(
      async (uuid) => (await fromUuid(uuid)).longRest({ dialog: false }),
      own.uuid,
    );
    for (const page of [player, gm]) {
      await expect.poll(async () => (await shown(page)).length).toBe(1);
      const [text] = await shown(page);
      expect(text).toContain(`${name} is no longer Empowered: the rest ended it.`);
      expect(text).not.toMatch(SECRET);
      expect(await page.evaluate(() => game.messages.contents.at(-1).speaker.alias)).toBe(name);
    }
  });
}
