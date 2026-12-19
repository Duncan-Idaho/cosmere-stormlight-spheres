// Boutons du MJ qui agissent sur les sphères des personnages visés (jetons choisis, sinon le groupe) :
// avertissement s'il n'y a personne ou rien à faire, dialogue de confirmation, message de chat.
// « Le groupe » = les personnages (type `character`) qui ont au moins un joueur pour propriétaire ;
// des jetons sélectionnés : seuls leurs personnages. Choix simple, à revoir si l'essai en jeu le contredit.
import { MODULE_ID } from './constants';
import { isTarget } from './spheres/core';
import { escapeHtml, t } from './text';

export interface PartyAction {
  /** Nom de l'action : classe CSS `csph-<id>` et drapeau du message. */
  id: string;
  /** Textes `CSPH.<key>.*` : Tool, Title, Confirm, Count, Apply, Cancel, Done, NoTarget, Nothing. */
  key: string;
  /** Nom de l'outil et son icône. */
  tool: string;
  icon: string;
  /** Sphères de l'acteur que l'action changerait. */
  count(actor: Actor): number;
  /** Les change et rend leur nombre. */
  apply(actor: Actor): Promise<number>;
}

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

export async function runPartyAction(action: PartyAction): Promise<void> {
  if (!game.user?.isGM) return;
  const text = (key: string, data?: Record<string, unknown>) => t(`${action.key}.${key}`, data);
  const actors = targets();
  if (!actors.length) {
    ui.notifications?.warn(text('NoTarget'));
    return;
  }
  const rows = actors.map((actor) => ({ actor, count: action.count(actor) }));
  if (!rows.some((row) => row.count)) {
    ui.notifications?.warn(text('Nothing'));
    return;
  }
  const list = rows
    .map(
      ({ actor, count }) =>
        `<li>${escapeHtml(actor.name ?? '')} — ${text('Count', { count })}</li>`,
    )
    .join('');
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: text('Title') },
    content: `<div class="csph-${action.id}"><p>${text('Confirm')}</p><ul>${list}</ul></div>`,
    yes: { label: text('Apply') },
    no: { label: text('Cancel') },
    rejectClose: false,
  });
  if (!ok) return;
  const done: string[] = [];
  for (const { actor, count } of rows) {
    if (!count) continue;
    done.push(`${escapeHtml(actor.name ?? '')} (${await action.apply(actor)})`);
  }
  await ChatMessage.create({
    content: `<div class="csph-${action.id}"><strong>${text('Title')}</strong><p>${text('Done', { names: done.join(', ') })}</p></div>`,
    flags: { [MODULE_ID]: { [action.id]: true } },
  } as never);
}

/** Un outil du MJ dans les contrôles des jetons, à la suite des autres. */
export function addTool(
  controls: Record<string, { tools: Record<string, unknown> }>,
  action: PartyAction,
): void {
  if (!game.user?.isGM) return;
  const group = controls['tokens'];
  if (!group) return;
  group.tools[action.tool] = {
    name: action.tool,
    title: `CSPH.${action.key}.Tool`,
    icon: action.icon,
    order: Object.keys(group.tools).length,
    button: true,
    visible: true,
    onChange: () => void runPartyAction(action),
  };
}
