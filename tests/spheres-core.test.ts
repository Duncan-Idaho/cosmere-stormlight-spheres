import { describe, expect, it } from 'vitest';
import {
  applyOperations,
  isTarget,
  oppositeOf,
  keyOf,
  planDischarge,
  planDrain,
  planRecharge,
  planWrite,
  sizeOf,
  type Pile,
  type Rate,
} from '../src/spheres/core';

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

function run(piles: Pile[], missing: number, rate: Rate = 'flat') {
  const drain = planDrain(piles, missing, rate);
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
    expect(planDrain([pile('mark', 2)], 0, 'flat').points).toBe(0);
    expect(planDrain([pile('mark', 2)], -3, 'proportional').points).toBe(0);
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
      const { drain, after } = run(piles, missing, i % 2 ? 'flat' : 'proportional');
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

describe('planDrain : taux proportionnel (un broam rend 4 points)', () => {
  const drained = (piles: Pile[], missing: number) => {
    const { drain, after } = run(piles, missing, 'proportional');
    expect(value(after)).toBe(value(piles));
    return {
      points: drain.points,
      lost: drain.lost,
      mark: count(after, 'dun', 'mark'),
      broam: count(after, 'dun', 'broam'),
      chip: count(after, 'dun', 'chip'),
    };
  };
  const none = { mark: 0, broam: 0, chip: 0 };

  it('manque 4, 1 broam et 4 marks : seul le broam', () => {
    expect(drained([pile('mark', 4), pile('broam', 1)], 4)).toEqual({
      ...none,
      points: 4,
      lost: 0,
      broam: 1,
    });
  });

  it('manque 3, 1 broam et 3 marks : les 3 marks, rien de perdu', () => {
    expect(drained([pile('broam', 1), pile('mark', 3)], 3)).toEqual({
      ...none,
      points: 3,
      lost: 0,
      mark: 3,
    });
  });

  it('manque 1, 1 broam seul : 3 points perdus', () => {
    expect(drained([pile('broam', 1)], 1)).toEqual({ ...none, points: 1, lost: 3, broam: 1 });
  });

  it('manque 3, 1 broam et 2 marks : le broam, 1 point perdu', () => {
    expect(drained([pile('broam', 1), pile('mark', 2)], 3)).toEqual({
      ...none,
      points: 3,
      lost: 1,
      broam: 1,
    });
  });

  it('les chips partent par lots de 5, après les marks', () => {
    expect(drained([pile('chip', 12), pile('mark', 1)], 2)).toEqual({
      ...none,
      points: 2,
      lost: 0,
      mark: 1,
      chip: 5,
    });
    expect(drained([pile('chip', 4)], 2)).toEqual({ ...none, points: 0, lost: 0 });
    expect(drained([pile('chip', 4), pile('broam', 1)], 1)).toEqual({
      ...none,
      points: 1,
      lost: 3,
      broam: 1,
    });
  });

  it('la couleur ne change rien', () => {
    for (const gem of ['diamond', 'ruby', 'emerald']) {
      expect(drained([pile('broam', 1, 'spheres', { gem })], 4).points).toBe(4);
      expect(drained([pile('mark', 1, 'spheres', { gem })], 4).points).toBe(1);
    }
  });

  it('une taille inconnue n’est jamais drainée', () => {
    const odd: Pile = { id: 'odd', img: 'a.svg', quantity: 2, currency: 'spheres', key: 'odd' };
    const drain = planDrain([odd], 4, 'proportional');
    expect(drain).toMatchObject({ points: 0, lost: 0, unknown: ['odd'] });
    expect(drain.toDun.size).toBe(0);
  });

  it('optimal face à toutes les combinaisons (petits stocks)', () => {
    for (let b = 0; b <= 3; b++)
      for (let m = 0; m <= 5; m++)
        for (let c = 0; c <= 12; c += 4)
          for (let n = 0; n <= 12; n++) {
            // points, -perte, broams, marks
            let best = [0, 0, 0, 0];
            for (let k = 0; k <= b; k++)
              for (let j = 0; j <= m; j++)
                for (let l = 0; l <= Math.floor(c / 5); l++) {
                  const total = 4 * k + j + l;
                  const got = [Math.min(n, total), Math.min(n, total) - total, k, j];
                  const i = got.findIndex((v, index) => v !== best[index]);
                  if (i >= 0 && got[i]! > best[i]!) best = got;
                }
            const r = drained([pile('broam', b), pile('mark', m), pile('chip', c)], n);
            // `0 -` évite de comparer -0 à 0.
            expect([r.points, 0 - r.lost, r.broam, r.mark], `${b}/${m}/${c}/${n}`).toEqual(best);
          }
  });

  it('au taux « un point », jamais de perte', () => {
    expect(planDrain([pile('broam', 1)], 3, 'flat')).toMatchObject({ points: 1, lost: 0 });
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

describe('planWrite : dans les deux sens', () => {
  it('une partie d’une pile dun redevient chargée', () => {
    const dun = pile('mark', 5, 'dun');
    const ops = planWrite([dun], new Map([[dun.id, 2]]), 'charged');
    const after = applyOperations([dun], ops);
    expect(count(after, 'spheres')).toBe(2);
    expect(count(after, 'dun')).toBe(3);
  });

  it('une pile dun entière rejoint la pile chargée identique', () => {
    const charged = pile('mark', 1);
    const dun = pile('mark', 4, 'dun');
    const after = applyOperations(
      [charged, dun],
      planWrite([charged, dun], planRecharge([charged, dun]), 'charged'),
    );
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ quantity: 5, currency: 'spheres' });
  });

  it('ignore une pile déjà dans l’état visé', () => {
    const charged = pile('mark', 3);
    expect(planWrite([charged], new Map([[charged.id, 3]]), 'charged')).toEqual({
      update: [],
      create: [],
      remove: [],
    });
  });

  it('recharger conserve la valeur ; rien à recharger : rien à écrire', () => {
    const piles = [
      pile('mark', 2, 'dun'),
      pile('broam', 1, 'dun'),
      pile('chip', 4),
      pile('chip', 3, 'dun'),
    ];
    const after = applyOperations(piles, planWrite(piles, planRecharge(piles), 'charged'));
    expect(value(after)).toBe(value(piles));
    expect(count(after, 'dun')).toBe(0);
    expect(after).toHaveLength(3);
    const none = [pile('mark', 2)];
    expect(planRecharge(none).size).toBe(0);
  });
});

describe('planDischarge', () => {
  it('vide toutes les tailles, inconnue comprise, et regroupe', () => {
    const coin = { ...pile('mark', 2), img: 'icons/svg/coins.svg', key: 'coin' };
    const piles = [
      pile('mark', 2),
      pile('broam', 1),
      pile('chip', 7),
      pile('mark', 3, 'dun'),
      coin,
    ];
    const after = applyOperations(piles, planWrite(piles, planDischarge(piles), 'dun'));
    expect(count(after, 'spheres')).toBe(0);
    expect(count(after, 'dun')).toBe(15);
    expect(after).toHaveLength(4);
  });

  it('puis highstorm : même valeur totale ; rien à vider : rien à écrire', () => {
    const piles = [pile('mark', 2), pile('broam', 1, 'dun'), pile('chip', 7)];
    const empty = applyOperations(piles, planWrite(piles, planDischarge(piles), 'dun'));
    expect(value(empty)).toBe(value(piles));
    const full = applyOperations(empty, planWrite(empty, planRecharge(empty), 'charged'));
    expect(value(full)).toBe(value(piles));
    expect(count(full, 'dun')).toBe(0);
    expect(planDischarge([pile('mark', 2, 'dun')]).size).toBe(0);
  });
});

describe('keyOf : flags', () => {
  const base = () => ({
    name: 'x',
    img: 'a.webp',
    system: { quantity: 3, price: { currency: 'dun', value: 1 } },
  });

  it('flags vides ou absents : égaux', () => {
    expect(keyOf({ ...base(), flags: {} })).toBe(keyOf(base()));
    expect(keyOf({ ...base(), flags: { other: {} } })).toBe(keyOf(base()));
  });

  it('des flags différents distinguent deux piles', () => {
    const a = keyOf({ ...base(), flags: { other: { tag: 1 } } });
    expect(a).not.toBe(keyOf(base()));
    expect(a).not.toBe(keyOf({ ...base(), flags: { other: { tag: 2 } } }));
    expect(a).toBe(
      keyOf({
        ...base(),
        flags: { other: { tag: 1 } },
        system: { quantity: 9, price: { currency: 'spheres', value: 1 } },
      }),
    );
  });
});

describe('isTarget', () => {
  it('jetons choisis : tout personnage, même sans joueur propriétaire', () => {
    expect(isTarget('character', false, true)).toBe(true);
  });
  it('sans sélection : seulement le groupe, avec un joueur propriétaire', () => {
    expect(isTarget('character', true, false)).toBe(true);
    expect(isTarget('character', false, false)).toBe(false);
  });
  it('jamais un adversaire', () => {
    expect(isTarget('adversary', true, true)).toBe(false);
  });
});

describe("bascule d'une pile (fiche d'équipement)", () => {
  it('oppositeOf : chargée ↔ dun, inconnue → null', () => {
    expect(oppositeOf('spheres')).toBe('dun');
    expect(oppositeOf('dun')).toBe('charged');
    expect(oppositeOf('gp')).toBeNull();
  });

  it("une partie d'une pile dun passe chargée, se regroupe avec les chargées, valeur conservée", () => {
    const dun = pile('mark', 5, 'dun');
    const charged = pile('mark', 2, 'spheres');
    const after = applyOperations(
      [dun, charged],
      planWrite([dun, charged], new Map([[dun.id, 3]]), 'charged'),
    );
    expect(count(after, 'spheres', 'mark')).toBe(5);
    expect(count(after, 'dun', 'mark')).toBe(2);
    expect(after).toHaveLength(2);
    expect(value(after)).toBe(value([dun, charged]));
  });

  it("deux piles d'état différent ne fusionnent jamais", () => {
    const a = pile('chip', 4, 'dun');
    const b = pile('chip', 4, 'spheres');
    expect(planWrite([a, b])).toEqual({ update: [], create: [], remove: [] });
  });
});
