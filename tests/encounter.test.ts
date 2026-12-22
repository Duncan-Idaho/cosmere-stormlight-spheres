import { describe, expect, it } from 'vitest';
import en from '../lang/en.json';
import fr from '../lang/fr.json';
import { startPlan, summary, type Line, type Report } from '../src/encounter';
import { losesAt } from '../src/rest';
import { escapeHtml } from '../src/text';
import { toHtml } from '../src/veil';

const t = (key: string, data?: Record<string, string>) =>
  `${key}${data ? JSON.stringify(data) : ''}`;

const none = { mark: 0, broam: 0, chip: 0 };

const report = (part: Partial<Report>): Report => ({
  lines: [],
  surprised: [],
  empowered: [],
  full: [],
  ...part,
});

/** Le récapitulatif complet, en HTML. */
const summaryHtml = (
  lines: Line[],
  surprised: string[],
  translate: typeof t,
  empowered: string[] = [],
  full: string[] = [],
) => {
  const texts = summary(report({ lines, surprised, empowered, full }), translate);
  return texts && toHtml(texts.full);
};

describe('récapitulatif de début de rencontre', () => {
  it('ne dit rien sans personnage', () => {
    expect(summaryHtml([], [], t)).toBeNull();
  });
  it('distingue rempli, partiel, taille inconnue et surpris', () => {
    const html = summaryHtml(
      [
        {
          name: 'A',
          points: 3,
          missing: 3,
          lost: 1,
          unknown: 0,
          counts: { mark: 3, broam: 0, chip: 0 },
        },
        { name: 'B', points: 0, missing: 4, lost: 0, unknown: 2, counts: none },
      ],
      ['C'],
      t,
    )!;
    expect(html).toContain('CSPH.Encounter.Filled');
    expect(html).toContain('CSPH.Encounter.Partial');
    expect(html).toContain('CSPH.Encounter.Unknown');
    expect(html.match(/CSPH\.Encounter\.Lost/g)).toHaveLength(1);
    expect(html).toContain('CSPH.Encounter.Surprised');
    // Les sphères drainées sont nommées, sauf quand il n'y en a aucune.
    expect(html.match(/CSPH\.Encounter\.Drained/g)).toHaveLength(1);
    expect(html.match(/<li>/g)).toHaveLength(3);
  });
  it('cite les Empowered à part, même seuls', () => {
    const html = summaryHtml([], [], t, ['E'])!;
    expect(html).toContain('CSPH.Encounter.Empowered');
    expect(html.match(/<li>/g)).toHaveLength(1);
  });
  it('cite ceux déjà pleins, même seuls', () => {
    const html = summaryHtml([], [], t, [], ['F'])!;
    expect(html).toContain('CSPH.Encounter.Full');
    expect(html.match(/<li>/g)).toHaveLength(1);
  });
  it('échappe le HTML', () => {
    expect(escapeHtml('<b>"x"&')).toBe('&#60;b&#62;&#34;x&#34;&#38;');
  });
});

describe('récapitulatif sans sphères', () => {
  /** Traduit avec les vrais textes. */
  const real = (texts: object) => (key: string, data?: Record<string, string>) => {
    const text = key.split('.').reduce((o, k) => (o as Record<string, never>)[k]!, texts) as never;
    return (text as string).replace(/\{(\w+)\}/g, (_, name: string) => data![name]!);
  };
  const line = (name: string, points: number, surprisedFrom?: number): Line => ({
    name,
    points,
    missing: 3,
    lost: 2,
    unknown: 1,
    counts: { mark: points, broam: 0, chip: 0 },
    surprisedFrom,
  });
  const everything = report({
    lines: [line('A', 3), line('B', 1), line('C', 3, 0), line('D', 0, 0)],
    surprised: ['E (1)'],
    empowered: ['F'],
    full: ['G'],
  });

  it.each([
    ['en', en, /sphere|stormlight|\blit\b|\bdun\b/i],
    ['fr', fr, /sph[èe]re|stormlight|lumière|chargée|\bdun\b/i],
  ])('dit l’investiture de chacun, sans un mot sur les sphères (%s)', (_, texts, secret) => {
    const { full, safe } = summary(everything, real(texts))!;
    expect(safe.lines).toHaveLength(full.lines.length);
    expect(toHtml(full)).toMatch(secret);
    expect(toHtml(safe)).not.toMatch(secret);
    for (const name of 'ABCDEFG')
      expect(safe.lines.join('\n')).toMatch(new RegExp(`\\b${name}\\b`));
    // Tous les textes destinés aux joueurs, signature et Breathe Stormlight compris.
    expect(Object.values(texts.CSPH.NoSpheres).join('\n')).not.toMatch(secret);
    expect(texts.CSPH.Rest.EmpoweredRemoved).not.toMatch(secret);
  });
});

describe('investiture de départ', () => {
  it("non surpris : plein, ou plein depuis 0 avec l'option", () => {
    expect(startPlan(3, 5, false, false)).toEqual({ from: 3, goal: 5 });
    expect(startPlan(3, 5, false, true)).toEqual({ from: 0, goal: 5 });
  });
  it('surpris : monte à 1, ne baisse jamais', () => {
    expect(startPlan(0, 5, true, false)).toEqual({ from: 0, goal: 1 });
    expect(startPlan(4, 5, true, false)).toEqual({ from: 4, goal: 4 });
  });
  it("surpris avec l'option : 0 puis 1", () => {
    expect(startPlan(4, 5, true, true)).toEqual({ from: 0, goal: 1 });
  });
});

describe('perte au repos', () => {
  it('suit le réglage', () => {
    expect(losesAt('short', 'never')).toBe(false);
    expect(losesAt('long', 'never')).toBe(false);
    expect(losesAt('short', 'long')).toBe(false);
    expect(losesAt('long', 'long')).toBe(true);
    expect(losesAt('short', 'rest') && losesAt('long', 'rest')).toBe(true);
  });
});
