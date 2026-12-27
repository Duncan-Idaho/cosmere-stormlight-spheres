// Début de rencontre : l'investiture des personnages joueurs est remplie en drainant leurs sphères.
import { MODULE_ID, SOCLE_ID } from './constants';
import { investitureOf, refillActor } from './spheres/actor';
import type { Size } from './spheres/core';
import { resetAtStart } from './settings';
import { t } from './text';
import { post, type Body } from './veil';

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

/** Les mêmes personnages, sans un mot sur les sphères : l'investiture seulement. */
function describeSafe({ lines, surprised, empowered, full }: Report, t: Translate): string[] {
  const items = lines.map((line) => {
    const key = line.points >= line.missing ? 'Filled' : 'Partial';
    return t(`CSPH.NoSpheres.${key}${line.surprisedFrom === undefined ? '' : 'Surprised'}`, {
      from: String(line.surprisedFrom ?? ''),
      name: line.name,
      points: String(line.points),
      missing: String(line.missing),
    });
  });
  const groups = { Surprised: surprised, Full: full, Empowered: empowered };
  for (const [key, names] of Object.entries(groups)) {
    if (names.length) items.push(t(`CSPH.NoSpheres.${key}`, { names: names.join(', ') }));
  }
  return items;
}

/** Le message récapitulatif : texte complet et texte sans sphères ; `null` : rien à dire. */
export function summary(report: Report, t: Translate): { full: Body; safe: Body } | null {
  const lines = describe(report, t);
  if (!lines.length) return null;
  return {
    full: { title: t('CSPH.Encounter.Title'), lines },
    safe: { title: t('CSPH.NoSpheres.Encounter'), lines: describeSafe(report, t) },
  };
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
  const report = emptyReport();
  const concerned: Actor[] = [];
  const seen = new Set<string>();
  for (const combatant of combat.combatants) {
    const actor = combatant.actor as Hero | null;
    if (!actor || (actor.type as string) !== 'character') continue;
    const id = actor.isToken ? (actor.baseActor?.id ?? actor.id!) : actor.id!;
    if (seen.has(id)) continue;
    seen.add(id);
    concerned.push(actor);
    const inv = investitureOf(actor);
    // Sans investiture (personnage non radiant) : rien à remplir ni à dire de lui.
    if (inv.max.value <= 0) continue;
    // Empowered : l'investiture remonte sans sphère (le socle) ; ce module ne draine pas.
    if (actor.statuses.has('empowered')) {
      report.empowered.push(actor.name);
      continue;
    }
    const isSurprised = actor.statuses.has('surprised');
    const start = inv.value;
    const { from, goal } = startPlan(start, inv.max.value, isSurprised, resetAtStart());
    // Rien à remplir et rien à remettre à 0 : un surpris déjà à 1 ou plus reste où il est.
    if (from >= goal && from === start) {
      if (isSurprised) report.surprised.push(`${actor.name} (${start})`);
      else report.full.push(actor.name);
      continue;
    }
    const r = await refillActor(actor, goal, from);
    report.lines.push({
      name: actor.name,
      points: r.points,
      missing: r.missing,
      counts: r.counts,
      lost: r.lost,
      unknown: r.unknown.length,
      surprisedFrom: isSurprised ? start : undefined,
    });
  }
  const texts = summary(report, (key, data) =>
    data ? game.i18n!.format(key, data) : game.i18n!.localize(key),
  );
  if (!texts) return;
  await post(
    { speaker: { alias: t('Title') }, body: texts.full },
    { speaker: { alias: t('NoSpheres.Title') }, body: texts.safe },
    concerned,
  );
}

/** Ce que le module emploie de l'API du socle (docs/api.md, § 5). */
interface Socle {
  turns: {
    on(step: 'combatStart', id: string, handler: (turn: { combat: string }) => unknown): void;
  };
}

/**
 * Une seule fois par rencontre. Sans le socle : au hook `combatStart`, chez le client qui lance la rencontre, et seul
 * le MJ y agit. Avec lui : dans sa file, chez le MJ actif, après ses règles (le Surprised d'une blessure est alors
 * posé). L'inscription se fait au chargement du module : le socle annonce son API dès son `init`.
 */
export function registerEncounterStart(): void {
  let queued = false;
  Hooks.once(
    `${SOCLE_ID}.init` as never,
    ((socle: Socle) => {
      socle.turns.on('combatStart', MODULE_ID, async ({ combat }) => {
        const found = game.combats!.get(combat);
        if (found) await fillEncounter(found as unknown as Combat);
      });
      queued = true;
    }) as never,
  );
  Hooks.on('combatStart', (combat: Combat) => {
    if (queued || !game.user?.isGM) return;
    void fillEncounter(combat).catch((error) => console.error(`${MODULE_ID} | combatStart`, error));
  });
}
