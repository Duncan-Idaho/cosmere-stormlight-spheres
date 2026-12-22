import { afterEach, describe, expect, it, vi } from 'vitest';
import { asBody, hidesDrain, isVeiled, post, toHtml } from '../src/veil';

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

const withMode = (mode: string) =>
  vi.stubGlobal('game', {
    modules: new Map([['cosmere-veiled-paths', { active: true }]]),
    settings: { get: () => mode },
  });

describe('drainage caché aux joueurs', () => {
  const veiled = actor({ stormlight: true });
  it('suit le réglage : personne, les voilés, ou tous', () => {
    withMode('never');
    expect([hidesDrain(veiled), hidesDrain(actor())]).toEqual([false, false]);
    withMode('veiled');
    expect([hidesDrain(veiled), hidesDrain(actor())]).toEqual([true, false]);
    withMode('all');
    expect([hidesDrain(veiled), hidesDrain(actor())]).toEqual([true, true]);
  });
  it('rien pour les joueurs : chuchoté au MJ et masqué chez son auteur', async () => {
    const create = vi.fn();
    vi.stubGlobal('ChatMessage', { create, getWhisperRecipients: () => [{ id: 'gm' }] });
    await post({ speaker: {} }, { lines: ['a'] }, null);
    expect(create).toHaveBeenCalledWith({
      speaker: {},
      content: '<p>a</p>',
      whisper: ['gm'],
      flags: { 'cosmere-stormlight-spheres': { hidden: true } },
    });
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
