// Veiled Paths : devant un joueur dont le personnage a la Stormlight voilée, les messages du module ne la nomment
// pas. Le message public porte un texte neutre ; le texte complet, dans un drapeau, le remplace à l'écran du MJ.
// Un chuchotement ne suffirait pas : un joueur voit ceux dont il est l'auteur (Breathe Stormlight, repos).
import { MODULE_ID } from './constants';
import { hideDrain } from './settings';
import { escapeHtml, t } from './text';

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

/** Selon le réglage du monde, le drainage de ce personnage ne s'affiche pas du tout chez les joueurs. */
export function hidesDrain(actor: unknown): boolean {
  const mode = hideDrain();
  return mode === 'all' || (mode === 'veiled' && isVeiled(actor));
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

/**
 * Poste un message. Avec `neutral` (un personnage voilé est concerné) : le joueur lit `neutral`, le MJ `full` ;
 * `neutral` à `null` : rien à dire aux joueurs, le message n'est que pour le MJ (masqué aussi chez son auteur).
 */
export async function post(
  data: { speaker: object },
  full: Body,
  neutral?: Body | null,
): Promise<void> {
  const message =
    neutral === undefined
      ? { content: toHtml(full) }
      : neutral === null
        ? {
            content: toHtml(full),
            whisper: ChatMessage.getWhisperRecipients('GM').map((user) => user.id),
            flags: { [MODULE_ID]: { hidden: true } },
          }
        : { content: toHtml(neutral), flags: { [MODULE_ID]: { gm: full } } };
  await ChatMessage.create({ ...data, ...message } as never);
}

/** Intervenant d'un message du module : sans « Stormlight » dans son nom s'il concerne un personnage voilé. */
export const moduleSpeaker = (veiled: boolean) => ({
  alias: t(veiled ? 'Veiled.Title' : 'Title'),
});

/** Le drapeau d'un message est libre : n'en lire qu'un texte bien formé. */
export function asBody(value: unknown): Body | undefined {
  const body = value as Partial<Body> | null | undefined;
  if (!Array.isArray(body?.lines) || !body.lines.every((line) => typeof line === 'string')) return;
  if (body.title !== undefined && typeof body.title !== 'string') return;
  return { title: body.title, lines: body.lines };
}

export function registerVeil(): void {
  Hooks.on(
    'renderChatMessageHTML' as never,
    ((
      message: { flags: Record<string, { gm?: unknown; hidden?: unknown } | undefined> },
      html: HTMLElement,
    ) => {
      // Un joueur voit les chuchotements dont il est l'auteur : on les masque à l'écran.
      if (!game.user?.isGM) {
        if (message.flags[MODULE_ID]?.hidden === true) html.classList.add('csph-hidden');
        return;
      }
      const full = asBody(message.flags[MODULE_ID]?.gm);
      const content = full && html.querySelector('.message-content');
      if (full && content) content.innerHTML = toHtml(full);
    }) as never,
  );
}
