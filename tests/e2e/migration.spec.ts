// Depuis la 0.4.1 (#59) : le socle reprend la valeur enregistrée de `restEmpowered`, que ce module ne déclare plus, à son
// premier lancement, et un second lancement ne change rien. Le monde d'avant est reconstitué : la valeur est enregistrée
// comme la 0.4.1 le faisait, et les réglages du socle sont effacés (puis remis après l'essai).
import type { Page } from '@playwright/test';
import { MODULE_ID, SOCLE_ID } from './content';
import { expect, test } from './fixtures';
import { settled } from './foundry';
import { attendrePret } from './kit/foundry.mjs';
import { createActors } from './seed';

test.use({ extraModules: [SOCLE_ID] });

/** Dernière étape de migration connue ; le socle servi peut en ajouter. */
const FORMAT = 9;
const OLD = `${MODULE_ID}.restEmpowered`;

interface Stored {
  key: string;
  value: string;
}

/** Les réglages de monde enregistrés du socle (sauf l'offre d'actions, qui ouvrirait un dialogue). */
const socleSettings = (gm: Page): Promise<Stored[]> =>
  gm.evaluate((socle) => {
    const stored = [...game.settings.storage.get('world')] as any[];
    return stored
      .filter((s) => s.key.startsWith(`${socle}.`) && s.key !== `${socle}.actionsOffered`)
      .map((s) => ({ key: s.key as string, value: s._source.value as string }))
      .sort((a, b) => a.key.localeCompare(b.key));
  }, SOCLE_ID);

/** Remplace les réglages du socle par `settings`, et retire l'ancien réglage de ce module. */
async function replaceSettings(gm: Page, settings: Stored[]): Promise<void> {
  await gm.evaluate(
    async ({ socle, old, settings }) => {
      const stored = [...game.settings.storage.get('world')] as any[];
      const ids = stored
        .filter((s) => s.key === old || s.key.startsWith(`${socle}.`))
        .filter((s) => s.key !== `${socle}.actionsOffered`)
        .map((s) => s.id);
      await CONFIG.Setting.documentClass.deleteDocuments(ids);
      if (settings.length) await CONFIG.Setting.documentClass.create(settings);
    },
    { socle: SOCLE_ID, old: OLD, settings },
  );
}

/** Un lancement du monde par le MJ, jusqu'à la fin de la migration. */
async function launch(gm: Page): Promise<void> {
  await gm.reload();
  await attendrePret(gm);
  await expect
    .poll(() => gm.evaluate((s) => game.settings.get(s, 'formatVersion'), SOCLE_ID))
    .toBeGreaterThanOrEqual(FORMAT);
  await expect
    .poll(() => gm.evaluate((s) => game.settings.get(s, 'takenOver'), SOCLE_ID))
    .toContain(MODULE_ID);
}

// [valeur enregistrée par la 0.4.1 (`null` : jamais changée), règle en auto, repos choisi]
const cases = [
  ['never', false, 'rest'],
  ['long', true, 'long'],
  ['rest', true, 'rest'],
  [null, true, 'rest'],
] as const;

for (const [value, auto, rest] of cases) {
  test(`reprise de restEmpowered « ${value ?? 'jamais changé'} » par le socle`, async ({ gm }) => {
    const before = await socleSettings(gm);
    try {
      await replaceSettings(gm, []);
      if (value) {
        await gm.evaluate(
          async ({ id, value }) => {
            game.settings.register(id, 'restEmpowered', {
              scope: 'world',
              type: String,
              default: 'rest',
            });
            await game.settings.set(id, 'restEmpowered', value);
          },
          { id: MODULE_ID, value },
        );
      }
      await launch(gm);

      const taken = await gm.evaluate(
        (s) => ({
          rule: game.settings.get(s, 'automation').rules?.['empowered.rest'] === 'auto',
          rest: game.settings.get(s, 'empoweredRest'),
        }),
        SOCLE_ID,
      );
      expect(taken).toEqual({ rule: auto, rest });

      // La reprise se voit au repos : court puis long.
      const hero = await createActors(gm);
      const empoweredAfter = async (type: string) => {
        await gm.evaluate(
          async ({ uuid, type }) => {
            const actor = await fromUuid(uuid);
            await actor.toggleStatusEffect('empowered', { active: true });
            await actor[type]({ dialog: false });
          },
          { uuid: hero.uuid, type },
        );
        await settled(gm);
        return gm.evaluate(
          async (uuid) => (await fromUuid(uuid)).statuses.has('empowered') as boolean,
          hero.uuid,
        );
      };
      expect(await empoweredAfter('shortRest')).toBe(!(auto && rest === 'rest'));
      expect(await empoweredAfter('longRest')).toBe(!auto);

      const first = await socleSettings(gm);
      await launch(gm);
      expect(await socleSettings(gm)).toEqual(first);
    } finally {
      await replaceSettings(gm, before);
      await gm.reload();
      await attendrePret(gm);
    }
  });
}
