import { describe, expect, it } from 'vitest';
import { applyOperations, planDrain, planWrite, sizeOf, type Pile } from '../src/spheres/core';

let counter = 0;
const pile = (
  size: 'chip' | 'mark' | 'broam',
  quantity: number,
  currency = 'spheres',
  extra: { gem?: string; key?: string } = {},
): Pile => ({
  id: `p${++counter}`,
  img: `modules/x/sphere_${extra.gem ?? 'diamond'}_${size}.webp`,
  quantity,
  currency,
  key: extra.key ?? `${extra.gem ?? 'diamond'}-${size}`,
});

/** Valeur en chips : mark 5, broam 20 (valeur seule, l'invariant ne dépend pas du taux). */
const UNIT = { chip: 1, mark: 5, broam: 20 };
const value = (piles: Pile[]) =>
  piles.reduce((sum, p) => {
    const size = sizeOf(p.img)!;
    return sum + p.quantity * UNIT[size];
  }, 0);
const count = (piles: Pile[], currency: string, size?: string) =>
  piles
    .filter((p) => p.currency === currency && (!size || sizeOf(p.img) === size))
    .reduce((sum, p) => sum + p.quantity, 0);

function run(piles: Pile[], missing: number) {
  const drain = planDrain(piles, missing);
  const after = applyOperations(piles, planWrite(piles, drain.toDun));
  return { drain, after };
}

describe('sizeOf', () => {
  it('lit la taille dans le nom de l’image', () => {
    expect(sizeOf('systems/cosmere-rpg/x/sphere_garnet_broam.webp')).toBe('broam');
    expect(sizeOf('sphere_diamond_mark.webp')).toBe('mark');
    expect(sizeOf('icons/svg/coins.svg')).toBeNull();
  });
});

describe('planDrain', () => {
  it('rend tout : 4 manquants, 2 marks, 1 broam, 7 chips', () => {
    const { drain, after } = run([pile('mark', 2), pile('broam', 1), pile('chip', 7)], 4);
    expect(drain.points).toBe(4);
    expect(count(after, 'dun', 'mark')).toBe(2);
    expect(count(after, 'dun', 'broam')).toBe(1);
    expect(count(after, 'dun', 'chip')).toBe(5);
    expect(count(after, 'spheres', 'chip')).toBe(2);
  });

  it('manque 4, 1 mark : 1 point', () => {
    const { drain, after } = run([pile('mark', 1)], 4);
    expect(drain.points).toBe(1);
    expect(count(after, 'dun')).toBe(1);
  });

  it('4 chips ou moins ne donnent rien', () => {
    const piles = [pile('chip', 4)];
    const { drain, after } = run(piles, 3);
    expect(drain.points).toBe(0);
    expect(planWrite(piles, drain.toDun)).toEqual({ update: [], create: [], remove: [] });
    expect(count(after, 'spheres')).toBe(4);
  });

  it('jamais plus que le manque ; marks avant broams avant chips', () => {
    const marks = pile('mark', 3);
    const broams = pile('broam', 3);
    const chips = pile('chip', 50);
    const { drain } = run([chips, broams, marks], 4);
    expect(drain.points).toBe(4);
    expect(drain.toDun.get(marks.id)).toBe(3);
    expect(drain.toDun.get(broams.id)).toBe(1);
    expect(drain.toDun.has(chips.id)).toBe(false);
  });

  it('ignore les dun et signale la taille inconnue sans la drainer', () => {
    const odd: Pile = {
      id: 'odd',
      img: 'icons/svg/coins.svg',
      quantity: 9,
      currency: 'spheres',
      key: 'odd',
    };
    const { drain } = run([odd, pile('mark', 2, 'dun')], 5);
    expect(drain.points).toBe(0);
    expect(drain.unknown).toEqual(['odd']);
  });

  it('manque nul ou négatif : rien', () => {
    expect(planDrain([pile('mark', 2)], 0).points).toBe(0);
    expect(planDrain([pile('mark', 2)], -3).points).toBe(0);
  });

  it('la valeur totale ne change jamais (nombreux cas)', () => {
    let seed = 7;
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % n;
    };
    const sizes = ['chip', 'mark', 'broam'] as const;
    for (let i = 0; i < 500; i++) {
      const piles = Array.from({ length: rand(8) }, () =>
        pile(sizes[rand(3)]!, rand(30), rand(3) ? 'spheres' : 'dun', {
          gem: ['diamond', 'ruby'][rand(2)]!,
        }),
      );
      const missing = rand(12);
      const { drain, after } = run(piles, missing);
      expect(value(after)).toBe(value(piles));
      expect(drain.points).toBeLessThanOrEqual(missing);
      expect(after.every((p) => p.quantity > 0 || p.quantity === 0)).toBe(true);
      expect(after.some((p) => p.quantity < 0)).toBe(false);
      // Idempotent : regrouper une seconde fois ne change plus rien.
      const again = planWrite(after, new Map());
      expect(again.create).toEqual([]);
      expect(again.remove).toEqual([]);
    }
  });
});

describe('planWrite : regroupement', () => {
  it('fusionne deux piles identiques de même état', () => {
    const piles = [pile('mark', 2), pile('mark', 3)];
    const ops = planWrite(piles);
    const after = applyOperations(piles, ops);
    expect(after).toHaveLength(1);
    expect(after[0]!.quantity).toBe(5);
  });

  it('ne fusionne jamais deux états différents', () => {
    const piles = [pile('mark', 2, 'spheres'), pile('mark', 2, 'dun')];
    expect(planWrite(piles)).toEqual({ update: [], create: [], remove: [] });
  });

  it('ne fusionne jamais deux piles qui diffèrent par autre chose que la quantité', () => {
    const piles = [
      pile('mark', 2, 'spheres', { key: 'a' }),
      pile('mark', 2, 'spheres', { key: 'b' }),
    ];
    expect(planWrite(piles)).toEqual({ update: [], create: [], remove: [] });
  });

  it('une pile coupée rejoint la pile dun identique existante', () => {
    const charged = pile('mark', 5);
    const dun = pile('mark', 2, 'dun');
    const ops = planWrite([charged, dun], new Map([[charged.id, 3]]));
    const after = applyOperations([charged, dun], ops);
    expect(count(after, 'dun')).toBe(5);
    expect(count(after, 'spheres')).toBe(2);
    expect(after).toHaveLength(2);
    expect(ops.create).toEqual([]);
  });

  it('une pile entièrement drainée change d’état sans création', () => {
    const charged = pile('mark', 2);
    const ops = planWrite([charged], new Map([[charged.id, 2]]));
    expect(ops).toEqual({
      update: [{ id: charged.id, quantity: 2, currency: 'dun' }],
      create: [],
      remove: [],
    });
  });
});
