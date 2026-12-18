// Début de rencontre : l'investiture des personnages joueurs est remplie en drainant leurs sphères.
import { MODULE_ID } from './constants';
import { drainActor } from './spheres/actor';

export interface Line {
  name: string;
  points: number;
  missing: number;
  /** Piles chargées dont la taille est inconnue (jamais drainées). */
  unknown: number;
}

export const escapeHtml = (text: string): string =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

type Translate = (key: string, data?: Record<string, string>) => string;

/** Le message récapitulatif ; `null` s'il n'y a rien à dire. */
export function summaryHtml(lines: Line[], surprised: string[], t: Translate): string | null {
  if (!lines.length && !surprised.length) return null;
  const items = lines.map((line) => {
    const key = line.points >= line.missing ? 'CSPH.Encounter.Filled' : 'CSPH.Encounter.Partial';
    const unknown = line.unknown
      ? ` ${t('CSPH.Encounter.Unknown', { count: String(line.unknown) })}`
      : '';
    const text = t(key, {
      name: line.name,
      points: String(line.points),
      missing: String(line.missing),
    });
    return `<li>${escapeHtml(text)}${escapeHtml(unknown)}</li>`;
  });
  if (surprised.length) {
    const text = t('CSPH.Encounter.Surprised', { names: surprised.join(', ') });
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

interface Inv {
  value: number;
  max: { value: number };
}
const invOf = (actor: Actor): Inv =>
  (actor as unknown as { system: { resources: { inv: Inv } } }).system.resources.inv;

/** Remplit les personnages joueurs de la rencontre, un par acteur, hors surpris. */
export async function fillEncounter(combat: Combat): Promise<void> {
  const lines: Line[] = [];
  const surprised: string[] = [];
  const seen = new Set<string>();
  for (const combatant of combat.combatants) {
    const actor = combatant.actor as Hero | null;
    if (!actor || (actor.type as string) !== 'character') continue;
    const id = actor.isToken ? (actor.baseActor?.id ?? actor.id!) : actor.id!;
    if (seen.has(id)) continue;
    seen.add(id);
    if (actor.statuses.has('surprised')) {
      surprised.push(actor.name);
      continue;
    }
    const inv = invOf(actor);
    const missing = Math.max(0, Math.floor(inv.max.value - inv.value));
    if (!missing) continue;
    const drain = await drainActor(actor, missing);
    if (drain.points) {
      await actor.update({ 'system.resources.inv.value': inv.value + drain.points });
    }
    lines.push({
      name: actor.name,
      points: drain.points,
      missing,
      unknown: drain.unknown.length,
    });
  }
  const content = summaryHtml(lines, surprised, (key, data) =>
    data ? game.i18n!.format(key, data) : game.i18n!.localize(key),
  );
  if (content) await ChatMessage.create({ content, speaker: { alias: MODULE_ID } });
}

/** `combatStart` part une fois, chez le client qui lance la rencontre : seul le MJ y agit. */
export function registerEncounterStart(): void {
  Hooks.on('combatStart', (combat: Combat) => {
    if (!game.user?.isGM) return;
    void fillEncounter(combat).catch((error) => console.error(`${MODULE_ID} | combatStart`, error));
  });
}
