// Lecture et écriture des sphères d'un acteur : peu d'opérations (une création, une mise à jour,
// une suppression au plus). L'investiture n'est pas touchée ici.
import { drainRate } from '../settings';
import {
  CURRENCY,
  keyOf,
  oppositeOf,
  planDischarge,
  planDrain,
  planRecharge,
  planWrite,
  sizeOf,
  stateOf,
  type Drain,
  type Operations,
  type Pile,
  type Size,
  type State,
} from './core';

/** Objet de monnaie tel que le module le lit (le système n'est pas typé ici). */
interface SphereItem {
  id: string;
  type: string;
  img: string;
  system: { isMoney: boolean; quantity: number; price: { currency: string } };
  toObject(): ItemData;
}
type ItemData = Record<string, unknown> & {
  system: { quantity: number; price: { currency: string } };
};

/** Les sphères de l'acteur : objets `loot` marqués monnaie dont la monnaie est connue. */
export function pilesOf(actor: Actor): Pile[] {
  const items = actor.items as unknown as Iterable<SphereItem>;
  return [...items]
    .filter((item) => item.type === 'loot' && item.system.isMoney)
    .filter((item) => Object.values(CURRENCY).includes(item.system.price?.currency))
    .map((item) => ({
      id: item.id,
      img: item.img,
      quantity: item.system.quantity,
      currency: item.system.price.currency,
      key: keyOf(item.toObject()),
    }));
}

/** Écrit des opérations dans l'acteur : au plus trois appels. */
export async function writeOperations(actor: Actor, ops: Operations): Promise<void> {
  const create = ops.create.map(({ from, quantity, currency }) => {
    const data = (actor.items.get(from) as unknown as SphereItem).toObject();
    delete data._id;
    data.system.quantity = quantity;
    data.system.price.currency = currency;
    return data;
  });
  if (ops.update.length) {
    await actor.updateEmbeddedDocuments(
      'Item',
      ops.update.map(({ id, quantity, currency }) => ({
        _id: id,
        'system.quantity': quantity,
        'system.price.currency': currency,
      })),
    );
  }
  if (create.length) await actor.createEmbeddedDocuments('Item', create as never);
  if (ops.remove.length) await actor.deleteEmbeddedDocuments('Item', ops.remove);
}

/** Passe en dun les sphères qui rendent au plus `missing` points, et regroupe les piles. */
export async function drainActor(actor: Actor, missing: number): Promise<Drain> {
  const piles = pilesOf(actor);
  const drain = planDrain(piles, missing, drainRate());
  if (drain.toDun.size) await writeOperations(actor, planWrite(piles, drain.toDun));
  return drain;
}

/** Regroupe les piles identiques de même état, sans rien drainer. */
export async function regroupActor(actor: Actor): Promise<void> {
  await writeOperations(actor, planWrite(pilesOf(actor)));
}

export interface Refill {
  /** Points d'investiture manquants avant le drainage. */
  missing: number;
  /** Points rendus. */
  points: number;
  /** Points de Stormlight perdus. */
  lost: number;
  /** Investiture après le drainage, et son maximum. */
  value: number;
  max: number;
  /** Sphères passées en dun, par taille. */
  counts: Record<Size, number>;
  /** Noms des piles chargées de taille inconnue, laissées intactes. */
  unknown: string[];
}

interface Investiture {
  value: number;
  max: { value: number };
}
export const investitureOf = (actor: Actor): Investiture =>
  (actor.system as unknown as { resources: { inv: Investiture } }).resources.inv;

/** Points manquants et points que les sphères rendraient, sans rien écrire. */
export function previewRefill(
  actor: Actor,
  goal?: number,
  from?: number,
): {
  missing: number;
  points: number;
  /** Au moins une sphère chargée, même si elle ne rend rien (moins de 5 chips, taille inconnue). */
  charged: boolean;
} {
  const inv = investitureOf(actor);
  const missing = Math.max(0, Math.floor((goal ?? inv.max.value) - (from ?? inv.value)));
  const piles = pilesOf(actor);
  const charged = piles.some((pile) => stateOf(pile.currency) === 'charged' && pile.quantity > 0);
  return { missing, points: planDrain(piles, missing, drainRate()).points, charged };
}

/**
 * Draine les sphères de l'acteur puis écrit l'investiture rendue : de `from` (sa valeur par défaut)
 * jusqu'à `goal` (son maximum par défaut) au plus.
 */
export async function refillActor(actor: Actor, goal?: number, from?: number): Promise<Refill> {
  const inv = investitureOf(actor);
  const target = Math.min(goal ?? inv.max.value, inv.max.value);
  const start = from ?? inv.value;
  const missing = Math.max(0, Math.floor(target - start));
  const piles = pilesOf(actor);
  // Un seul calcul : ce qui est annoncé est ce qui est écrit, même si le réglage change entre-temps.
  const plan = planDrain(piles, missing, drainRate());
  const counts: Record<Size, number> = { mark: 0, broam: 0, chip: 0 };
  for (const pile of piles) {
    const size = sizeOf(pile.img);
    if (size && plan.toDun.has(pile.id)) counts[size] += plan.toDun.get(pile.id)!;
  }
  const unknown = plan.unknown.map((id) => actor.items.get(id)?.name ?? id);
  if (plan.toDun.size) await writeOperations(actor, planWrite(piles, plan.toDun));
  const value = Math.min(Math.max(target, start), start + plan.points);
  if (value !== inv.value) await actor.update({ 'system.resources.inv.value': value } as never);
  return {
    missing,
    points: plan.points,
    lost: plan.lost,
    value,
    max: inv.max.value,
    counts,
    unknown,
  };
}

const sumOf = (moves: ReadonlyMap<string, number>) =>
  [...moves.values()].reduce((sum, count) => sum + count, 0);

/** Fait passer à l'état `to` les sphères de `plan` et regroupe ; rend leur nombre. L'investiture ne bouge pas. */
async function moveAll(actor: Actor, plan: typeof planRecharge, to: State): Promise<number> {
  const piles = pilesOf(actor);
  const moves = plan(piles);
  if (!moves.size) return 0;
  await writeOperations(actor, planWrite(piles, moves, to));
  return sumOf(moves);
}

/** Highstorm : passe chargées toutes les sphères dun. */
export const rechargeActor = (actor: Actor) => moveAll(actor, planRecharge, 'charged');

/** Décharge : passe dun toutes les sphères chargées. */
export const dischargeActor = (actor: Actor) => moveAll(actor, planDischarge, 'dun');

/** Nombre de sphères dun de l'acteur. */
export const dunCount = (actor: Actor) => sumOf(planRecharge(pilesOf(actor)));

/** Nombre de sphères chargées de l'acteur. */
export const chargedCount = (actor: Actor) => sumOf(planDischarge(pilesOf(actor)));

/**
 * Fiche d'équipement : fait passer `count` sphères de la pile `id` à l'état opposé (la pile entière
 * par défaut), puis regroupe. Les deux sens, une seule écriture ; la valeur totale ne change pas.
 */
export async function toggleActor(actor: Actor, id: string, count?: number): Promise<boolean> {
  const piles = pilesOf(actor);
  const pile = piles.find((candidate) => candidate.id === id);
  const to = pile && oppositeOf(pile.currency);
  if (!pile || !to) return false;
  const moved = Math.min(Math.floor(count ?? pile.quantity), pile.quantity);
  if (!(moved > 0)) return false;
  await writeOperations(actor, planWrite(piles, new Map([[id, moved]]), to));
  return true;
}
