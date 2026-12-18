// Calculs purs sur les sphères : aucun accès à Foundry, testés hors du jeu.

export type Size = 'chip' | 'mark' | 'broam';
export type State = 'charged' | 'dun';

/** Monnaie de l'état chargé et de l'état dun (`system.price.currency`). */
export const CURRENCY: Record<State, string> = { charged: 'spheres', dun: 'dun' };

/** Chips pour un point d'investiture (règle maison, voir CLAUDE.md). */
export const CHIPS_PER_POINT = 5;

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
  /** Sphères à passer en dun, par pile. */
  toDun: Map<string, number>;
  /** Piles chargées dont la taille est inconnue : jamais drainées. */
  unknown: string[];
}

/** Marks, puis broams, puis chips par lots de 5 ; jamais plus que `missing` points. */
export function planDrain(piles: readonly Pile[], missing: number): Drain {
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
  const take = (pile: Pile, count: number) => {
    toDun.set(pile.id, (toDun.get(pile.id) ?? 0) + count);
  };
  for (const size of ['mark', 'broam'] as const) {
    for (const pile of bySize[size]) {
      const count = Math.min(Math.floor(pile.quantity), left);
      if (count <= 0) continue;
      take(pile, count);
      left -= count;
      points += count;
    }
  }
  const lots = Math.min(
    left,
    Math.floor(
      bySize.chip.reduce((sum, pile) => sum + Math.floor(pile.quantity), 0) / CHIPS_PER_POINT,
    ),
  );
  points += lots;
  let chips = lots * CHIPS_PER_POINT;
  for (const pile of bySize.chip) {
    if (chips <= 0) break;
    const count = Math.min(Math.floor(pile.quantity), chips);
    take(pile, count);
    chips -= count;
  }
  return { points, toDun, unknown };
}

/** Highstorm : toutes les sphères dun, entières, à passer chargées (`planWrite(piles, moves, 'charged')`). */
export function planRecharge(piles: readonly Pile[]): Map<string, number> {
  const moves = new Map<string, number>();
  for (const pile of piles) {
    if (stateOf(pile.currency) === 'dun' && pile.quantity > 0) moves.set(pile.id, pile.quantity);
  }
  return moves;
}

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
