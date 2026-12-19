// Calculs purs sur les sphères : aucun accès à Foundry, testés hors du jeu.

export type Size = 'chip' | 'mark' | 'broam';
export type State = 'charged' | 'dun';

/** Monnaie de l'état chargé et de l'état dun (`system.price.currency`). */
export const CURRENCY: Record<State, string> = { charged: 'spheres', dun: 'dun' };

/** Chips pour un point d'investiture (règle maison, voir CLAUDE.md). */
export const CHIPS_PER_POINT = 5;

/**
 * Taux de drainage (réglage du monde) : « proportionnel » suit le poids des gemmes (un broam rend 4
 * points) ; `flat` rend 1 point par mark ou broam (v0.1.0).
 */
export type Rate = 'proportional' | 'flat';

/** Points d'un broam au taux proportionnel. */
export const BROAM_POINTS = 4;

/** Une pile de sphères, vue par les calculs. `key` résume tout sauf la quantité et l'état. */
export interface Pile {
  id: string;
  img: string;
  quantity: number;
  currency: string;
  key: string;
}

/** Taille d'après le nom de l'image `sphere_<gemme>_<taille>.webp`, sans dépendre de la langue. */
export function sizeOf(img: string): Size | null {
  const match = /(?:^|\/)sphere_[a-z]+_(chip|mark|broam)\.webp$/i.exec(img);
  return match ? (match[1]!.toLowerCase() as Size) : null;
}

export function stateOf(currency: string): State | null {
  if (currency === CURRENCY.charged) return 'charged';
  if (currency === CURRENCY.dun) return 'dun';
  return null;
}

/** Ce qui change : des piles à mettre à jour, à créer (copie d'une pile existante) et à supprimer. */
export interface Operations {
  update: { id: string; quantity: number; currency: string }[];
  create: { from: string; quantity: number; currency: string }[];
  remove: string[];
}

export interface Drain {
  /** Points d'investiture rendus. */
  points: number;
  /** Points de Stormlight perdus : une sphère se vide en entier. */
  lost: number;
  /** Sphères à passer en dun, par pile. */
  toDun: Map<string, number>;
  /** Piles chargées dont la taille est inconnue : jamais drainées. */
  unknown: string[];
}

const total = (piles: readonly Pile[]) =>
  piles.reduce((sum, pile) => sum + Math.floor(pile.quantity), 0);

/**
 * Nombre de broams au taux proportionnel : le plus de points sans dépasser `missing`, puis la plus
 * petite perte, puis le plus de broams. `small` : points que rendent marks et lots de chips.
 */
function broamCount(broams: number, small: number, missing: number): number {
  let best = { count: 0, points: Math.min(small, missing), lost: 0 };
  for (let count = 1; count <= Math.min(broams, Math.ceil(missing / BROAM_POINTS)); count++) {
    const worth = count * BROAM_POINTS;
    const sum = worth + Math.min(small, Math.max(0, missing - worth));
    const points = Math.min(sum, missing);
    const lost = sum - points;
    if (points > best.points || (points === best.points && lost <= best.lost)) {
      best = { count, points, lost };
    }
  }
  return best.count;
}

/**
 * Sphères à drainer pour `missing` points, jamais plus de points rendus. Taux `flat` : marks, puis
 * broams, puis chips par lots de 5. Taux proportionnel : broams choisis par `broamCount`, le reste en
 * marks puis en lots de chips.
 */
export function planDrain(piles: readonly Pile[], missing: number, rate: Rate): Drain {
  const toDun = new Map<string, number>();
  const unknown: string[] = [];
  const bySize: Record<Size, Pile[]> = { mark: [], broam: [], chip: [] };
  for (const pile of piles) {
    if (stateOf(pile.currency) !== 'charged' || !(pile.quantity > 0)) continue;
    const size = sizeOf(pile.img);
    if (size) bySize[size].push(pile);
    else unknown.push(pile.id);
  }
  let left = Math.max(0, Math.floor(missing));
  let points = 0;
  let lost = 0;
  /** Prend jusqu'à `wanted` sphères dans ces piles ; rend le nombre pris. */
  const take = (from: readonly Pile[], wanted: number) => {
    let rest = wanted;
    for (const pile of from) {
      const count = Math.min(Math.floor(pile.quantity), rest);
      if (count <= 0) continue;
      toDun.set(pile.id, count);
      rest -= count;
    }
    return wanted - rest;
  };
  const gain = (worth: number) => {
    const given = Math.min(worth, left);
    left -= given;
    points += given;
    lost += worth - given;
  };
  const chipLots = Math.floor(total(bySize.chip) / CHIPS_PER_POINT);
  if (rate === 'proportional') {
    const small = total(bySize.mark) + chipLots;
    const broams = broamCount(total(bySize.broam), small, left);
    gain(take(bySize.broam, broams) * BROAM_POINTS);
  }
  gain(take(bySize.mark, left));
  if (rate === 'flat') gain(take(bySize.broam, left));
  const lots = Math.min(left, chipLots);
  take(bySize.chip, lots * CHIPS_PER_POINT);
  gain(lots);
  return { points, lost, toDun, unknown };
}

/** Toutes les sphères de l'état `from`, entières, de toute taille. */
function planAll(piles: readonly Pile[], from: State): Map<string, number> {
  const moves = new Map<string, number>();
  for (const pile of piles) {
    if (stateOf(pile.currency) === from && pile.quantity > 0) moves.set(pile.id, pile.quantity);
  }
  return moves;
}

/** Highstorm : toutes les sphères dun à passer chargées (`planWrite(piles, moves, 'charged')`). */
export const planRecharge = (piles: readonly Pile[]) => planAll(piles, 'dun');

/** Décharge : toutes les sphères chargées à passer dun (`planWrite(piles, moves, 'dun')`). */
export const planDischarge = (piles: readonly Pile[]) => planAll(piles, 'charged');

/** Retire récursivement les objets vides : des `flags` vides ou absents sont égaux. */
function pruned(value: unknown): unknown {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return value;
  const entries = Object.entries(value)
    .map(([key, inner]) => [key, pruned(inner)] as const)
    .filter(
      ([, inner]) =>
        !(
          inner &&
          typeof inner === 'object' &&
          !Array.isArray(inner) &&
          !Object.keys(inner).length
        ),
    );
  return Object.fromEntries(entries);
}

/** Les champs qui ne distinguent pas deux piles : identité, quantité, état, rangement. */
const IGNORED = ['_id', 'sort', 'folder', 'ownership', '_stats'] as const;

function stable(value: unknown): string {
  return JSON.stringify(value, (_key, inner) =>
    inner && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => a.localeCompare(b)))
      : inner,
  );
}

/**
 * Résumé de tout ce qui distingue une pile d'une autre, hors quantité et état. Les `flags` des
 * autres modules comptent (vides ou absents : égaux), pour qu'une fusion n'en perde aucun.
 */
export function keyOf(data: Record<string, unknown>): string {
  const copy = structuredClone(data);
  for (const field of IGNORED) delete copy[field];
  const system = copy.system as { quantity?: unknown; price?: { currency?: unknown } } | undefined;
  delete system?.quantity;
  delete system?.price?.currency;
  return stable(pruned(copy));
}

interface Target {
  id: string | null;
  from: string;
  key: string;
  quantity: number;
  currency: string;
}

/**
 * Coupe les piles (`moves` : sphères qui passent à l'état `to`, dun par défaut ; une pile déjà à cet
 * état est ignorée), puis regroupe toutes les piles de même état et de même `key` en une seule.
 * Calcule le moins d'écritures possible.
 */
export function planWrite(
  piles: readonly Pile[],
  moves: ReadonlyMap<string, number> = new Map(),
  to: State = 'dun',
): Operations {
  const destination = CURRENCY[to];
  const targets: Target[] = [];
  for (const pile of piles) {
    const wanted = pile.currency === destination ? 0 : (moves.get(pile.id) ?? 0);
    const moved = Math.min(Math.max(0, wanted), pile.quantity);
    const kept = pile.quantity - moved;
    const base = { from: pile.id, key: pile.key };
    if (moved > 0 && kept > 0) {
      targets.push({ ...base, id: pile.id, quantity: kept, currency: pile.currency });
      targets.push({ ...base, id: null, quantity: moved, currency: destination });
    } else if (moved > 0) {
      targets.push({ ...base, id: pile.id, quantity: moved, currency: destination });
    } else {
      targets.push({ ...base, id: pile.id, quantity: kept, currency: pile.currency });
    }
  }

  const groups = new Map<string, Target[]>();
  for (const target of targets) {
    const group = `${target.currency}\u0000${target.key}`;
    groups.set(group, [...(groups.get(group) ?? []), target]);
  }

  const original = new Map(piles.map((pile) => [pile.id, pile]));
  const ops: Operations = { update: [], create: [], remove: [] };
  for (const group of groups.values()) {
    const quantity = group.reduce((sum, target) => sum + target.quantity, 0);
    if (quantity <= 0) {
      for (const target of group) if (target.id) ops.remove.push(target.id);
      continue;
    }
    // Garde la pile existante la moins changée : même état et même quantité si possible.
    const keeper =
      group.find(
        (target) =>
          target.id &&
          original.get(target.id)?.currency === target.currency &&
          original.get(target.id)?.quantity === quantity,
      ) ??
      group.find((target) => target.id && original.get(target.id)?.currency === target.currency) ??
      group.find((target) => target.id);
    if (!keeper) {
      const first = group[0]!;
      ops.create.push({ from: first.from, quantity, currency: first.currency });
      continue;
    }
    for (const target of group) if (target !== keeper && target.id) ops.remove.push(target.id);
    const before = original.get(keeper.id!)!;
    if (before.quantity !== quantity || before.currency !== keeper.currency) {
      ops.update.push({ id: keeper.id!, quantity, currency: keeper.currency });
    }
  }
  return ops;
}

/** Applique des opérations à des piles : sert aux tests (valeur conservée, état final). */
export function applyOperations(piles: readonly Pile[], ops: Operations): Pile[] {
  const byId = new Map(piles.map((pile) => [pile.id, pile]));
  const result = new Map(
    piles.filter((pile) => !ops.remove.includes(pile.id)).map((p) => [p.id, p]),
  );
  for (const { id, quantity, currency } of ops.update) {
    result.set(id, { ...byId.get(id)!, quantity, currency });
  }
  const created = ops.create.map(({ from, quantity, currency }, index) => ({
    ...byId.get(from)!,
    id: `new-${index}`,
    quantity,
    currency,
  }));
  return [...result.values(), ...created];
}

/**
 * Cible d'une highstorm : un `character`, comme pour Breathe Stormlight et le début de rencontre
 * (qui drainent tout `character`) ; sans sélection, seulement ceux qui ont un joueur propriétaire.
 */
export function isTarget(type: string, hasPlayerOwner: boolean, selected: boolean): boolean {
  return type === 'character' && (selected || hasPlayerOwner);
}

/** L'état opposé : une pile chargée passe dun, une pile dun passe chargée ; `null` si la monnaie est inconnue. */
export function oppositeOf(currency: string): State | null {
  const state = stateOf(currency);
  return state === 'charged' ? 'dun' : state === 'dun' ? 'charged' : null;
}
