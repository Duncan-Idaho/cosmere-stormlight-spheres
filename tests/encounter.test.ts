import { describe, expect, it } from 'vitest';
import { startPlan, summaryHtml } from '../src/encounter';
import { losesAt } from '../src/rest';
import { escapeHtml } from '../src/text';

const t = (key: string, data?: Record<string, string>) =>
  `${key}${data ? JSON.stringify(data) : ''}`;

const none = { mark: 0, broam: 0, chip: 0 };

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
