import { afterEach, describe, expect, it, vi } from 'vitest';
import { asBody, isVeiled, isVeiledReader, post, registerVeil, toHtml } from '../src/veil';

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

describe('texte selon le lecteur', () => {
  const users = [
    { id: 'gm', isGM: true },
    { id: 'veiled', isGM: false },
    { id: 'other', isGM: false },
  ];
  /** Un acteur du monde ; le MJ possède tout. */
  const owned = (owner: string, stormlight: boolean) => ({
    ...actor({ stormlight }),
    testUserPermission: (user: { id: string; isGM: boolean }) => user.isGM || user.id === owner,
  });
  const world = [owned('veiled', true), owned('veiled', false), owned('other', false)];

  /** Le message créé, `mode` réglé, dans un monde de ces acteurs. */
  const sent = async (mode: string, actors: object[], concerned: object[] = [], active = true) => {
    const create = vi.fn();
    vi.stubGlobal('ChatMessage', { create });
    vi.stubGlobal('game', {
      modules: new Map([['cosmere-veiled-paths', { active }]]),
      settings: { get: () => mode },
      actors,
      users,
    });
    await post(
      { speaker: { alias: 'F' }, body: { lines: ['full'] } },
      { speaker: { alias: 'S' }, body: { lines: ['safe'] } },
      concerned as never,
    );
    return create.mock.calls[0]![0];
  };
  const split = (readers: string[]) => ({
    speaker: { alias: 'S' },
    content: '<p>safe</p>',
    flags: { 'cosmere-stormlight-spheres': { gm: { lines: ['full'] }, readers } },
  });
  const plain = { speaker: { alias: 'F' }, content: '<p>full</p>' };

  it('« veiled » et « never » : tous sauf les joueurs qui ont un personnage voilé', async () => {
    expect(await sent('veiled', world)).toEqual(split(['gm', 'other']));
    expect(await sent('never', world)).toEqual(split(['gm', 'other']));
  });
  it('« all » : le MJ seul', async () => {
    expect(await sent('all', world)).toEqual(split(['gm']));
    expect(await sent('all', world, [], false)).toEqual(split(['gm']));
  });
  it('texte complet pour tous quand personne n’est voilé, ou sans Veiled Paths', async () => {
    expect(await sent('never', [world[1]!, world[2]!])).toEqual(plain);
    expect(await sent('veiled', [world[1]!, world[2]!])).toEqual(plain);
    expect(await sent('veiled', world, [], false)).toEqual(plain);
  });
  it('compte aussi un acteur de jeton non lié, absent du monde', async () => {
    expect(await sent('veiled', [], [world[0]!])).toEqual(split(['gm', 'other']));
    expect(isVeiledReader(users[1] as never, [world[0]!] as never)).toBe(true);
  });

  it('n’affiche le texte complet qu’à ses lecteurs, et masque les messages de la 0.4.0', () => {
    let hook!: (message: object, html: object) => void;
    vi.stubGlobal('Hooks', { on: (_: string, f: typeof hook) => (hook = f) });
    registerVeil();
    const show = (user: object, flags: object) => {
      vi.stubGlobal('game', { user });
      const content = { innerHTML: 'safe' };
      const classes: string[] = [];
      hook(
        { flags: { 'cosmere-stormlight-spheres': flags } },
        { querySelector: () => content, classList: { add: (c: string) => classes.push(c) } },
      );
      return [content.innerHTML, ...classes];
    };
    const flags = { gm: { lines: ['full'] }, readers: ['gm', 'other'] };
    expect(users.map((user) => show(user, flags)[0])).toEqual([
      '<p>full</p>',
      'safe',
      '<p>full</p>',
    ]);
    // Avant : le MJ seul, sans liste de lecteurs ; ou masqué chez le joueur auteur.
    expect(users.map((user) => show(user, { gm: { lines: ['full'] } })[0])).toEqual([
      '<p>full</p>',
      'safe',
      'safe',
    ]);
    expect(users.map((user) => show(user, { hidden: true }).length)).toEqual([1, 2, 2]);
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
