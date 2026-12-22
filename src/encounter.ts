// Début de rencontre : l'investiture des personnages joueurs est remplie en drainant leurs sphères.
import { MODULE_ID } from './constants';
import { investitureOf, refillActor } from './spheres/actor';
import type { Size } from './spheres/core';
import { resetAtStart } from './settings';
import { hidesDrain, isVeiled, moduleSpeaker, post, type Body } from './veil';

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

/** Ce qu'il y a à dire des personnages d'une rencontre. */
export interface Report {
  lines: Line[];
  surprised: string[];
  empowered: string[];
  full: string[];
}

const emptyReport = (): Report => ({ lines: [], surprised: [], empowered: [], full: [] });

function describe({ lines, surprised, empowered, full }: Report, t: Translate): string[] {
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
    return `${text}${drained}${lost}${unknown}`;
  });
  if (surprised.length) {
    items.push(t('CSPH.Encounter.Surprised', { names: surprised.join(', ') }));
  }
  if (full.length) items.push(t('CSPH.Encounter.Full', { names: full.join(', ') }));
  if (empowered.length) {
    items.push(t('CSPH.Encounter.Empowered', { names: empowered.join(', ') }));
  }
  return items;
}

/**
 * Le message récapitulatif : `full` pour tous, sauf si des personnages voilés y figurent (`veiled`) ; les joueurs
 * lisent alors `neutral`, sans Stormlight ni investiture : les autres personnages (`open`) et, des voilés, les
 * seules sphères devenues dun. Un personnage au drainage caché n'est que dans `all`. `neutral` à `null` : rien pour les joueurs. `full` à `null` : rien à dire.
 */
export function summary(
  all: Report,
  open: Report,
  veiled: Line[],
  t: Translate,
): { full: Body | null; neutral?: Body | null } {
  const lines = describe(all, t);
  if (!lines.length) return { full: null };
  const full = { title: t('CSPH.Encounter.Title'), lines };
  const count = (r: Report) =>
    r.lines.length + r.surprised.length + r.empowered.length + r.full.length;
  if (count(all) === count(open)) return { full };
  const dun = veiled
    .filter(({ counts }) => counts.mark || counts.broam || counts.chip)
    .map(({ name }) => t('CSPH.Veiled.Dun', { name }));
  const seen = [...describe(open, t), ...dun];
  const neutral = seen.length ? { title: t('CSPH.Veiled.Encounter'), lines: seen } : null;
  return { full, neutral };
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
  const all = emptyReport();
  const open = emptyReport();
  const hidden: Line[] = [];
  let veiled = false;
  const seen = new Set<string>();
  for (const combatant of combat.combatants) {
    const actor = combatant.actor as Hero | null;
    if (!actor || (actor.type as string) !== 'character') continue;
    const id = actor.isToken ? (actor.baseActor?.id ?? actor.id!) : actor.id!;
    if (seen.has(id)) continue;
    seen.add(id);
    const isHidden = isVeiled(actor);
    // Drainage caché : le personnage n'est cité que dans le texte du MJ.
    const muted = hidesDrain(actor);
    const note = (list: 'surprised' | 'empowered' | 'full', name: string) => {
      all[list].push(name);
      if (isHidden) veiled = true;
      if (!isHidden && !muted) open[list].push(name);
    };
    // Empowered : l'investiture remonte sans sphère (Advanced Encounters) ; ce module ne draine pas.
    if (actor.statuses.has('empowered')) {
      note('empowered', actor.name);
      continue;
    }
    const isSurprised = actor.statuses.has('surprised');
    const inv = investitureOf(actor);
    const start = inv.value;
    const { from, goal } = startPlan(start, inv.max.value, isSurprised, resetAtStart());
    // Rien à remplir et rien à remettre à 0 : un surpris déjà à 1 ou plus reste où il est.
    if (from >= goal && from === start) {
      if (isSurprised) note('surprised', `${actor.name} (${start})`);
      // Sans investiture (personnage non radiant), rien à dire.
      else if (inv.max.value > 0) note('full', actor.name);
      continue;
    }
    const r = await refillActor(actor, goal, from);
    const line = {
      name: actor.name,
      points: r.points,
      missing: r.missing,
      counts: r.counts,
      lost: r.lost,
      unknown: r.unknown.length,
      surprisedFrom: isSurprised ? start : undefined,
    };
    all.lines.push(line);
    if (isHidden) veiled = true;
    if (muted) continue;
    if (isHidden) hidden.push(line);
    else open.lines.push(line);
  }
  const { full, neutral } = summary(all, open, hidden, (key, data) =>
    data ? game.i18n!.format(key, data) : game.i18n!.localize(key),
  );
  if (full) await post({ speaker: moduleSpeaker(veiled) }, full, neutral);
}

/** `combatStart` part une fois, chez le client qui lance la rencontre : seul le MJ y agit. */
export function registerEncounterStart(): void {
  Hooks.on('combatStart', (combat: Combat) => {
    if (!game.user?.isGM) return;
    void fillEncounter(combat).catch((error) => console.error(`${MODULE_ID} | combatStart`, error));
  });
}
