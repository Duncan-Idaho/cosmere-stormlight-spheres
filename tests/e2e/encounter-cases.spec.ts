// Cas rejoués de la recette (#38) : un radiant avec trois marks et un broam de diamant du système, avec Advanced
// Encounters. L'investiture ne monte jamais sans sphère drainée ni Empowered, et le message dit ce qui s'est passé.
import type { Page } from '@playwright/test';
import { ENCOUNTERS_ID, HERO, MAX_INVESTITURE, WITH_ENCOUNTERS } from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import { clickStartCombat, investiture } from './play';
import { createActors, prepareCombat } from './seed';

test.use({ extraModules: [ENCOUNTERS_ID] });

/** Copie dans l'acteur les sphères du compendium du système (retrouvées par leur image) et pose l'investiture. */
async function arm(gm: Page, uuid: string, value: number): Promise<void> {
  await gm.evaluate(
    async ({ uuid, value }) => {
      const wanted: Record<string, number> = { sphere_diamond_mark: 3, sphere_diamond_broam: 1 };
      const items: any[] = [];
      for (const pack of game.packs.filter((p: any) => p.metadata.packageName === 'cosmere-rpg')) {
        if (pack.documentName !== 'Item') continue;
        for (const entry of await pack.getIndex({ fields: ['img'] })) {
          const key = Object.keys(wanted).find((k) => entry.img?.endsWith(`/${k}.webp`));
          if (!key) continue;
          const data = (await pack.getDocument(entry._id)).toObject();
          data.system.quantity = wanted[key];
          delete wanted[key];
          items.push(data);
        }
      }
      if (items.length !== 2) throw new Error('sphères de diamant du système introuvables');
      const actor = await fromUuid(uuid);
      await actor.createEmbeddedDocuments('Item', items);
      await actor.update({ 'system.resources.inv.value': value });
    },
    { uuid, value },
  );
}

/** Sphères du personnage : `taille:monnaie:quantité`, triées. */
const spheres = (page: Page): Promise<string[]> =>
  page.evaluate(
    (name) =>
      game.actors
        .getName(name)
        .items.filter((i: any) => i.type === 'loot')
        .map(
          (i: any) =>
            `${i.img.match(/_(mark|broam)\.webp$/)[1]}:${i.system.price.currency}:${i.system.quantity}`,
        )
        .sort(),
    HERO,
  );

const UNTOUCHED = ['broam:spheres:1', 'mark:spheres:3'];

/** Les messages de ce module (le nôtre et non ceux d'Advanced Encounters). */
const summaries = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    game.messages
      .filter((m: any) => m.speaker?.alias === 'Stormlight Spheres')
      .map((m: any) => m.content),
  );

async function start(gm: Page): Promise<string> {
  await clickStartCombat(gm);
  await expect.poll(async () => (await summaries(gm)).length).toBeGreaterThan(0);
  await settled(gm, gm);
  return (await summaries(gm)).at(-1)!;
}

const empowered = (gm: Page, active: boolean) =>
  gm.evaluate(
    async ({ name, active }) => {
      await game.actors.getName(name).toggleStatusEffect('empowered', { active });
    },
    { name: HERO, active },
  );

/** La ligne du message qui nomme le personnage. */
const lineOf = (html: string) =>
  html.match(new RegExp(`<li>[^<]*${HERO}[^<]*</li>`))?.[0] ?? `(absent) ${html}`;

/** « 0 mark(s), 1 broam(s) » : sphères drainées nommées dans la ligne, quelle que soit la langue. */
const drained = (marks: number, broams: number) =>
  new RegExp(`\\b${marks} mark\\(s\\).*\\b${broams} broam\\(s\\)`);

test.describe('cas de la recette', { tag: WITH_ENCOUNTERS }, () => {
  test('investiture entamée : drainée, et le message nomme les sphères', async ({ gm }) => {
    const hero = await createActors(gm);
    await arm(gm, hero.uuid, 3);
    await prepareCombat(gm);
    const message = await start(gm);
    // 4 manquants : le broam les rend d'un coup, les trois marks restent chargés.
    expect(await investiture(gm, hero.uuid)).toBe(MAX_INVESTITURE);
    expect(await spheres(gm)).toEqual(['broam:dun:1', 'mark:spheres:3']);
    expect(lineOf(message)).toMatch(drained(0, 1));
  });

  test('Empowered retiré juste avant : drainé comme un autre', async ({ gm }) => {
    const hero = await createActors(gm);
    await arm(gm, hero.uuid, 0);
    await empowered(gm, true);
    await empowered(gm, false);
    await prepareCombat(gm);
    const message = await start(gm);
    expect(await investiture(gm, hero.uuid)).toBe(MAX_INVESTITURE);
    expect(await spheres(gm)).toEqual(['broam:dun:1', 'mark:dun:3']);
    expect(lineOf(message)).toMatch(drained(3, 1));
  });

  test('Empowered porté par un objet : rien de drainé, et le message le dit', async ({ gm }) => {
    const hero = await createActors(gm);
    await arm(gm, hero.uuid, 3);
    await gm.evaluate(async (uuid) => {
      await (
        await fromUuid(uuid)
      ).createEmbeddedDocuments('Item', [
        {
          name: 'Test lantern charm',
          type: 'action',
          effects: [{ name: 'Test glow', statuses: ['empowered'], transfer: true }],
        },
      ]);
    }, hero.uuid);
    await prepareCombat(gm);
    const message = await start(gm);
    // Advanced Encounters remplit, sans sphère.
    await expect.poll(() => investiture(gm, hero.uuid)).toBe(MAX_INVESTITURE);
    expect(await spheres(gm)).toEqual(UNTOUCHED);
    expect(lineOf(message)).toMatch(/Empowered/);
    expect(lineOf(message)).toMatch(/no sphere drained|aucune sphère drainée/);
  });

  test('combat relancé : drainé à nouveau si entamée, dit plein sinon', async ({ gm }) => {
    const hero = await createActors(gm);
    await arm(gm, hero.uuid, 3);
    const relaunch = async () => {
      await gm.evaluate(async () => {
        await game.combat.delete();
      });
      await prepareCombat(gm);
      return start(gm);
    };
    await prepareCombat(gm);
    await start(gm);
    await gm.evaluate(async (uuid) => {
      await (await fromUuid(uuid)).update({ 'system.resources.inv.value': 5 });
    }, hero.uuid);
    const second = await relaunch();
    expect(await investiture(gm, hero.uuid)).toBe(MAX_INVESTITURE);
    expect(await spheres(gm)).toEqual(['broam:dun:1', 'mark:dun:2', 'mark:spheres:1']);
    expect(lineOf(second)).toMatch(drained(2, 0));

    // Déjà pleine : rien n'est drainé, et le message le dit au lieu de taire le personnage.
    const third = await relaunch();
    expect(await investiture(gm, hero.uuid)).toBe(MAX_INVESTITURE);
    expect(await spheres(gm)).toEqual(['broam:dun:1', 'mark:dun:2', 'mark:spheres:1']);
    expect(lineOf(third)).toMatch(/already full|déjà pleine/);
  });
});
