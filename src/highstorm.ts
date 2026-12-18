// Highstorm : un bouton du MJ recharge les sphères dun des personnages visés (jetons choisis, sinon le groupe).
// « Le groupe » = les personnages (type `character`) qui ont au moins un joueur pour propriétaire ;
// des jetons sélectionnés : seuls leurs personnages de ce groupe. Choix simple, à revoir si l'essai en jeu le contredit.
import { MODULE_ID } from './constants';
import { isTarget } from './spheres/core';
import { dunCount, rechargeActor } from './spheres/actor';

export const TOOL = 'csphHighstorm';

const t = (key: string, data?: Record<string, unknown>) =>
  data ? game.i18n!.format(`CSPH.${key}`, data as never) : game.i18n!.localize(`CSPH.${key}`);

const escape = (text: string) => foundry.utils.escapeHTML(text);

/** Personnages visés : tout `character` des jetons sélectionnés, sinon ceux du groupe (avec un joueur propriétaire). */
export function targets(): Actor[] {
  const controlled = (canvas?.tokens?.controlled ?? []) as unknown as { actor: Actor | null }[];
  const selected = controlled.length > 0;
  const pool = selected
    ? controlled.map((token) => token.actor)
    : [...(game.actors as unknown as Iterable<Actor>)];
  const seen = new Set<string>();
  return pool.filter((actor): actor is Actor => {
    if (!actor || !isTarget(actor.type, actor.hasPlayerOwner, selected)) return false;
    if (seen.has(actor.uuid)) return false;
    seen.add(actor.uuid);
    return true;
  });
}

export async function highstorm(): Promise<void> {
  if (!game.user?.isGM) return;
  const actors = targets();
  if (!actors.length) {
    ui.notifications?.warn(t('Highstorm.NoTarget'));
    return;
  }
  const rows = actors.map((actor) => ({ actor, dun: dunCount(actor) }));
  if (!rows.some((row) => row.dun)) {
    ui.notifications?.warn(t('Highstorm.NothingToRecharge'));
    return;
  }
  const list = rows
    .map(
      ({ actor, dun }) =>
        `<li>${escape(actor.name ?? '')} — ${t('Highstorm.Dun', { count: dun })}</li>`,
    )
    .join('');
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: t('Highstorm.Title') },
    content: `<div class="csph-highstorm"><p>${t('Highstorm.Confirm')}</p><ul>${list}</ul></div>`,
    yes: { label: t('Highstorm.Recharge') },
    no: { label: t('Highstorm.Cancel') },
    rejectClose: false,
  });
  if (!ok) return;
  const done: string[] = [];
  for (const { actor, dun } of rows) {
    if (!dun) continue;
    const count = await rechargeActor(actor);
    done.push(`${escape(actor.name ?? '')} (${count})`);
  }
  await ChatMessage.create({
    content: `<div class="csph-highstorm"><strong>${t('Highstorm.Title')}</strong><p>${t('Highstorm.Recharged', { names: done.join(', ') })}</p></div>`,
    flags: { [MODULE_ID]: { highstorm: true } },
  } as never);
}

/** Un outil du MJ dans les contrôles des jetons. */
export function addTool(controls: Record<string, { tools: Record<string, unknown> }>): void {
  if (!game.user?.isGM) return;
  const group = controls['tokens'];
  if (!group) return;
  group.tools[TOOL] = {
    name: TOOL,
    title: 'CSPH.Highstorm.Tool',
    icon: 'fa-solid fa-cloud-bolt',
    order: Object.keys(group.tools).length,
    button: true,
    visible: true,
    onChange: () => void highstorm(),
  };
}
