import { afterEach, describe, expect, it, vi } from 'vitest';
import { asBody, isVeiled, toHtml } from '../src/veil';

const actor = (veils?: object) => ({
  flags: veils ? { 'cosmere-veiled-paths': { veils } } : {},
});

const withVeiledPaths = (active: boolean) =>
  vi.stubGlobal('game', { modules: new Map([['cosmere-veiled-paths', { active }]]) });

afterEach(() => vi.unstubAllGlobals());

describe('voile Stormlight', () => {
  it('suit le seul voile Stormlight du personnage', () => {
    withVeiledPaths(true);
    expect(isVeiled(actor({ stormlight: true }))).toBe(true);
    expect(isVeiled(actor({ stormlight: false, spren: true }))).toBe(false);
    expect(isVeiled(actor())).toBe(false);
  });
  it('est sans effet sans Veiled Paths actif', () => {
    withVeiledPaths(false);
    expect(isVeiled(actor({ stormlight: true }))).toBe(false);
    vi.stubGlobal('game', { modules: new Map() });
    expect(isVeiled(actor({ stormlight: true }))).toBe(false);
  });
});

describe('texte d’un message', () => {
  it('échappe paragraphes, titre et liste', () => {
    expect(toHtml({ lines: ['<a>'] })).toBe('<p>&#60;a&#62;</p>');
    expect(toHtml({ title: '<t>', lines: ['<a>'] })).toBe(
      '<p><strong>&#60;t&#62;</strong></p><ul><li>&#60;a&#62;</li></ul>',
    );
  });
  it('ne lit d’un drapeau qu’un texte bien formé', () => {
    expect(asBody({ lines: ['a'] })).toEqual({ title: undefined, lines: ['a'] });
    for (const bad of [null, 'a', {}, { lines: 'a' }, { lines: [1] }, { title: 1, lines: [] }]) {
      expect(asBody(bad)).toBeUndefined();
    }
  });
});
