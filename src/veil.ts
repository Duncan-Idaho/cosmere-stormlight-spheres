// Ce que les joueurs lisent du drainage. Le secret est le lien entre l'investiture et les sphères, et le mot
// « Stormlight » ; ni l'investiture ni Empowered n'en sont un. Le message public porte le texte sans sphères ; le
// texte complet, dans un drapeau, le remplace à l'écran du MJ et des joueurs qui ont le droit de le lire.
import { MODULE_ID } from './constants';
import { hideDrain } from './settings';
import { escapeHtml } from './text';

const VEILED_PATHS_ID = 'cosmere-veiled-paths';

/**
 * Voile « Stormlight » baissé sur cet acteur, Veiled Paths actif. Veiled Paths n'expose pas d'API : son état est
 * le drapeau `veils` de l'acteur.
 */
export function isVeiled(actor: unknown): boolean {
  if (!game.modules?.get(VEILED_PATHS_ID)?.active) return false;
  const flags = (actor as { flags?: Record<string, { veils?: { stormlight?: unknown } }> }).flags;
  return flags?.[VEILED_PATHS_ID]?.veils?.stormlight === true;
}

/** Ce joueur possède un personnage au voile « Stormlight » baissé. `concerned` : acteurs du message (jetons non liés). */
export function isVeiledReader(user: User, concerned: Iterable<Actor> = []): boolean {
  const actors = [...(game.actors as unknown as Iterable<Actor>), ...concerned];
  return actors.some((actor) => isVeiled(actor) && actor.testUserPermission(user, 'OWNER'));
}

/**
 * Lecteurs du texte complet : le MJ toujours ; les autres selon le réglage, jamais un joueur au personnage voilé
 * (« never » compris). La règle porte sur le lecteur, quel que soit le personnage dont parle le message.
 */
function fullReaders(users: User[], concerned: Actor[]): User[] {
  const all = hideDrain() === 'all';
  return users.filter((user) => user.isGM || (!all && !isVeiledReader(user, concerned)));
}

/** Texte d'un message : des paragraphes, ou un titre suivi d'une liste. Texte brut, échappé au rendu. */
export interface Body {
  title?: string;
  lines: string[];
}

export function toHtml({ title, lines }: Body): string {
  if (title === undefined) return lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
  const items = lines.map((line) => `<li>${escapeHtml(line)}</li>`).join('');
  return `<p><strong>${escapeHtml(title)}</strong></p><ul>${items}</ul>`;
}

/** Un texte et sa signature. */
export interface Version {
  speaker: object;
  body: Body;
}

/**
 * Poste un message sur le drainage de `concerned`. `full` tel quel si tout le monde peut le lire ; sinon le message
 * est `safe` (sans sphères ni « Stormlight », signature comprise) et `full` va dans un drapeau, avec ses lecteurs.
 * Ils sont fixés à l'envoi : changer le réglage ou lever un voile ne révèle pas les anciens messages.
 */
export async function post(full: Version, safe: Version, concerned: Actor[]): Promise<void> {
  const users = [...(game.users as unknown as Iterable<User>)];
  const readers = fullReaders(users, concerned);
  const message =
    readers.length === users.length
      ? { speaker: full.speaker, content: toHtml(full.body) }
      : {
          speaker: safe.speaker,
          content: toHtml(safe.body),
          flags: { [MODULE_ID]: { gm: full.body, readers: readers.map((user) => user.id) } },
        };
  await ChatMessage.create(message as never);
}

/** Le drapeau d'un message est libre : n'en lire qu'un texte bien formé. */
export function asBody(value: unknown): Body | undefined {
  const body = value as Partial<Body> | null | undefined;
  if (!Array.isArray(body?.lines) || !body.lines.every((line) => typeof line === 'string')) return;
  if (body.title !== undefined && typeof body.title !== 'string') return;
  return { title: body.title, lines: body.lines };
}

interface Flags {
  /** Texte complet. */
  gm?: unknown;
  /** Joueurs qui le lisent aussi (absent des messages d'avant : le MJ seul). */
  readers?: unknown;
  /** Messages de la version 0.4.0 : chuchotés au MJ, masqués chez leur auteur. */
  hidden?: unknown;
}

export function registerVeil(): void {
  Hooks.on(
    'renderChatMessageHTML' as never,
    ((message: { flags: Record<string, Flags | undefined> }, html: HTMLElement) => {
      const flags = message.flags[MODULE_ID];
      const user = game.user;
      if (!flags || !user) return;
      if (!user.isGM) {
        if (flags.hidden === true) html.classList.add('csph-hidden');
        if (!Array.isArray(flags.readers) || !flags.readers.includes(user.id)) return;
      }
      const full = asBody(flags.gm);
      const content = full && html.querySelector('.message-content');
      if (full && content) content.innerHTML = toHtml(full);
    }) as never,
  );
}
