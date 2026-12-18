/** Échappe le texte inséré dans un message de chat. */
export const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Texte traduit sous `CSPH.`. */
export const t = (key: string, data?: Record<string, unknown>): string =>
  data ? game.i18n!.format(`CSPH.${key}`, data as never) : game.i18n!.localize(`CSPH.${key}`);
