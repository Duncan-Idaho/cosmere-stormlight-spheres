// Début de rencontre : l'investiture des personnages joueurs est remplie en drainant leurs sphères.
import { MODULE_ID } from './constants';
import { investitureOf, refillActor } from './spheres/actor';
import type { Size } from './spheres/core';
import { resetAtStart } from './settings';
import { escapeHtml } from './text';

/**
 * Investiture de départ d'un personnage (ni Empowered, ni exclu) : d'où l'on part (`from`) et jusqu'où
 * l'on remplit (`goal`). Règle du livre : plein, ou 1 s'il est surpris sans jamais baisser ; avec
 * l'option, on part de 0.
 */
export function startPlan(
  value: number,
  max: number,
  surprised: boolean,
  reset: boolean,
): { from: number; goal: number } {
  const from = reset ? 0 : value;
  const goal = surprised ? Math.min(1, max) : max;
  return { from, goal: Math.max(goal, from) };
}

export interface Line {
  name: string;
  points: number;
  missing: number;
  /** Sphères drainées, par taille. */
  counts: Record<Size, number>;
  /** Points de Stormlight perdus. */
  lost: number;
  /** Piles chargées dont la taille est inconnue (jamais drainées). */
  unknown: number;
  /** Investiture de départ d'un personnage surpris. */
  surprisedFrom?: number;
}

type Translate = (key: string, data?: Record<string, string>) => string;

/** Le message récapitulatif ; `null` s'il n'y a rien à dire. */
export function summaryHtml(
  lines: Line[],
  surprised: string[],
  t: Translate,
  empowered: string[] = [],
  full: string[] = [],
): string | null {
  if (!lines.length && !surprised.length && !empowered.length && !full.length) return null;
  const items = lines.map((line) => {
    const key = line.points >= line.missing ? 'CSPH.Encounter.Filled' : 'CSPH.Encounter.Partial';
    const unknown = line.unknown
      ? ` ${t('CSPH.Encounter.Unknown', { count: String(line.unknown) })}`
      : '';
    const lost = line.lost ? ` ${t('CSPH.Encounter.Lost', { lost: String(line.lost) })}` : '';
    const text = t(line.surprisedFrom === undefined ? key : `${key}Surprised`, {
      from: String(line.surprisedFrom ?? ''),
      name: line.name,
      points: String(line.points),
      missing: String(line.missing),
    });
    const { mark, broam, chip } = line.counts;
    const drained =
      mark || broam || chip
        ? ` ${t('CSPH.Encounter.Drained', { marks: String(mark), broams: String(broam), chips: String(chip) })}`
        : '';
    return `<li>${escapeHtml(text)}${escapeHtml(drained)}${escapeHtml(lost)}${escapeHtml(unknown)}</li>`;
  });
  if (surprised.length) {
    const text = t('CSPH.Encounter.Surprised', { names: surprised.join(', ') });
    items.push(`<li>${escapeHtml(text)}</li>`);
  }
  if (full.length) {
    const text = t('CSPH.Encounter.Full', { names: full.join(', ') });
    items.push(`<li>${escapeHtml(text)}</li>`);
  }
  if (empowered.length) {
    const text = t('CSPH.Encounter.Empowered', { names: empowered.join(', ') });
    items.push(`<li>${escapeHtml(text)}</li>`);
  }
  return `<p><strong>${escapeHtml(t('CSPH.Encounter.Title'))}</strong></p><ul>${items.join('')}</ul>`;
}

/** L'acteur tel que le module le lit (le système n'est pas typé ici). */
type Hero = Actor & {
  isToken: boolean;
  baseActor?: Actor;
  statuses: Set<string>;
  update(data: Record<string, unknown>): Promise<unknown>;
};

/** Remplit les personnages joueurs de la rencontre, un par acteur, hors surpris. */
export async function fillEncounter(combat: Combat): Promise<void> {
  const lines: Line[] = [];
  const surprised: string[] = [];
  const empowered: string[] = [];
  const full: string[] = [];
  const seen = new Set<string>();
  for (const combatant of combat.combatants) {
    const actor = combatant.actor as Hero | null;
    if (!actor || (actor.type as string) !== 'character') continue;
    const id = actor.isToken ? (actor.baseActor?.id ?? actor.id!) : actor.id!;
    if (seen.has(id)) continue;
    seen.add(id);
    // Empowered : l'investiture remonte sans sphère (Advanced Encounters) ; ce module ne draine pas.
    if (actor.statuses.has('empowered')) {
      empowered.push(actor.name);
      continue;
    }
    const isSurprised = actor.statuses.has('surprised');
    const inv = investitureOf(actor);
    const start = inv.value;
    const { from, goal } = startPlan(start, inv.max.value, isSurprised, resetAtStart());
    // Rien à remplir et rien à remettre à 0 : un surpris déjà à 1 ou plus reste où il est.
    if (from >= goal && from === start) {
      if (isSurprised) surprised.push(`${actor.name} (${start})`);
      // Sans investiture (personnage non radiant), rien à dire.
      else if (inv.max.value > 0) full.push(actor.name);
      continue;
    }
    const r = await refillActor(actor, goal, from);
    lines.push({
      name: actor.name,
      points: r.points,
      missing: r.missing,
      counts: r.counts,
      lost: r.lost,
      unknown: r.unknown.length,
      surprisedFrom: isSurprised ? start : undefined,
    });
  }
  const content = summaryHtml(
    lines,
    surprised,
    (key, data) => (data ? game.i18n!.format(key, data) : game.i18n!.localize(key)),
    empowered,
    full,
  );
  if (content)
    await ChatMessage.create({ content, speaker: { alias: game.i18n!.localize('CSPH.Title') } });
}

/** `combatStart` part une fois, chez le client qui lance la rencontre : seul le MJ y agit. */
export function registerEncounterStart(): void {
  Hooks.on('combatStart', (combat: Combat) => {
    if (!game.user?.isGM) return;
    void fillEncounter(combat).catch((error) => console.error(`${MODULE_ID} | combatStart`, error));
  });
}
