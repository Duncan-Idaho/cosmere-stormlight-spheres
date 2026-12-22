import { describe, expect, it } from 'vitest';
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

/** Le récapitulatif sans personnage voilé, en HTML. */
const summaryHtml = (
  lines: Line[],
  surprised: string[],
  translate: typeof t,
  empowered: string[] = [],
  full: string[] = [],
) => {
  const all = report({ lines, surprised, empowered, full });
  const body = summary(all, all, [], translate).full;
  return body && toHtml(body);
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

describe('récapitulatif avec un personnage voilé', () => {
  const line = (name: string, mark: number): Line => ({
    name,
    points: mark,
    missing: 3,
    lost: 0,
    unknown: 0,
    counts: { ...none, mark },
  });
  const hidden = line('Voilé', 2);
  const other = line('Autre', 3);

  it('garde tout au MJ ; les joueurs lisent les autres et les seules sphères devenues dun', () => {
    const { full, neutral } = summary(
      report({ lines: [hidden, other], full: ['Plein voilé'] }),
      report({ lines: [other] }),
      [hidden],
      t,
    );
    expect(full!.title).toBe('CSPH.Encounter.Title');
    expect(full!.lines).toHaveLength(3);
    expect(neutral!.title).toBe('CSPH.Veiled.Encounter');
    expect(neutral!.lines).toHaveLength(2);
    expect(neutral!.lines[1]).toContain('CSPH.Veiled.Dun');
    expect(neutral!.lines.join()).not.toContain('Plein voilé');
  });
  it('ne dit rien aux joueurs quand aucune sphère ne change', () => {
    const { full, neutral } = summary(report({ surprised: ['Voilé (1)'] }), report({}), [], t);
    expect(full).not.toBeNull();
    expect(neutral).toBeNull();
  });
  it('reste inchangé sans personnage voilé', () => {
    const all = report({ lines: [other] });
    expect(summary(all, all, [], t).neutral).toBeUndefined();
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
