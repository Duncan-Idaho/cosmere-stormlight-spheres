import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fillEncounter } from '../src/encounter';
import { resetAtStart } from '../src/settings';
import { post } from '../src/veil';

vi.mock('../src/settings', () => ({ resetAtStart: vi.fn(), drainRate: () => 'proportional' }));
vi.mock('../src/veil', () => ({ post: vi.fn() }));

/** Personnage joueur sans sphère : son investiture, et l'état Surprised au choix. */
const hero = (name: string, value: number, max: number, surprised: boolean) => ({
  id: name,
  name,
  type: 'character',
  isToken: false,
  statuses: new Set(surprised ? ['surprised'] : []),
  items: [],
  system: { resources: { inv: { value, max: { value: max } } } },
  update: vi.fn(),
});

const start = (...actors: ReturnType<typeof hero>[]) =>
  fillEncounter({ combatants: actors.map((actor) => ({ actor })) } as never);

/** Les lignes du message complet. */
const lines = () => vi.mocked(post).mock.calls[0]![0].body.lines;

describe('personnage sans investiture au début de rencontre', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(resetAtStart).mockReturnValue(false);
    vi.stubGlobal('game', {
      i18n: {
        localize: (key: string) => key,
        format: (key: string, data: object) => `${key}${JSON.stringify(data)}`,
      },
    });
  });

  it.each([
    ['surpris', true, false],
    ['surpris, avec la remise à 0', true, true],
    ['non surpris', false, false],
    ['non surpris, avec la remise à 0', false, true],
  ])('seul (%s) : pas de carte', async (_, surprised, reset) => {
    vi.mocked(resetAtStart).mockReturnValue(reset);
    await start(hero('Nul', 0, 0, surprised));
    expect(post).not.toHaveBeenCalled();
  });

  it('Empowered : pas cité non plus', async () => {
    const actor = hero('Nul', 0, 0, false);
    actor.statuses.add('empowered');
    await start(actor);
    expect(post).not.toHaveBeenCalled();
  });

  it('n’est pas cité à côté d’un surpris déjà à 1 ou plus, qui reste annoncé', async () => {
    await start(hero('Nul', 0, 0, true), hero('Kal', 2, 5, true));
    expect(lines()).toEqual(['CSPH.Encounter.Surprised{"names":"Kal (2)"}']);
  });
});
