import { describe, expect, it } from 'vitest';
import { summaryHtml } from '../src/encounter';
import { escapeHtml } from '../src/text';

const t = (key: string, data?: Record<string, string>) =>
  `${key}${data ? JSON.stringify(data) : ''}`;

describe('récapitulatif de début de rencontre', () => {
  it('ne dit rien sans personnage', () => {
    expect(summaryHtml([], [], t)).toBeNull();
  });
  it('distingue rempli, partiel, taille inconnue et surpris', () => {
    const html = summaryHtml(
      [
        { name: 'A', points: 3, missing: 3, lost: 1, unknown: 0 },
        { name: 'B', points: 1, missing: 4, lost: 0, unknown: 2 },
      ],
      ['C'],
      t,
    )!;
    expect(html).toContain('CSPH.Encounter.Filled');
    expect(html).toContain('CSPH.Encounter.Partial');
    expect(html).toContain('CSPH.Encounter.Unknown');
    expect(html.match(/CSPH\.Encounter\.Lost/g)).toHaveLength(1);
    expect(html).toContain('CSPH.Encounter.Surprised');
    expect(html.match(/<li>/g)).toHaveLength(3);
  });
  it('cite les Empowered à part, même seuls', () => {
    const html = summaryHtml([], [], t, ['E'])!;
    expect(html).toContain('CSPH.Encounter.Empowered');
    expect(html.match(/<li>/g)).toHaveLength(1);
  });
  it('échappe le HTML', () => {
    expect(escapeHtml('<b>"x"&')).toBe('&#60;b&#62;&#34;x&#34;&#38;');
  });
});
