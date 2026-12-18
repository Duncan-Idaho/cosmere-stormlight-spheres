// Lecture et écriture des sphères d'un acteur : peu d'opérations (une création, une mise à jour,
// une suppression au plus). L'investiture n'est pas touchée ici.
import {
  CURRENCY,
  planDrain,
  planWrite,
  sizeOf,
  type Drain,
  type Operations,
  type Pile,
  type Size,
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

/** Les champs qui ne distinguent pas deux piles : identité, quantité, état, rangement. */
const IGNORED = ['_id', 'sort', 'folder', 'ownership', '_stats', 'flags'] as const;

function stable(value: unknown): string {
  return JSON.stringify(value, (_key, inner) =>
    inner && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => a.localeCompare(b)))
      : inner,
  );
}

/** Résumé de tout ce qui distingue une pile d'une autre, hors quantité et état. */
export function keyOf(data: Record<string, unknown>): string {
  const copy = foundry.utils.deepClone(data) as Record<string, unknown>;
  for (const field of IGNORED) delete copy[field];
  const system = copy.system as { quantity?: unknown; price?: { currency?: unknown } } | undefined;
  delete system?.quantity;
  delete system?.price?.currency;
  return stable(copy);
}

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
  const drain = planDrain(piles, missing);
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
export function previewRefill(actor: Actor): { missing: number; points: number } {
  const inv = investitureOf(actor);
  const missing = Math.max(0, Math.floor(inv.max.value - inv.value));
  return { missing, points: planDrain(pilesOf(actor), missing).points };
}

/** Draine les sphères de l'acteur puis écrit l'investiture rendue. */
export async function refillActor(actor: Actor): Promise<Refill> {
  const inv = investitureOf(actor);
  const missing = Math.max(0, Math.floor(inv.max.value - inv.value));
  const piles = pilesOf(actor);
  const plan = planDrain(piles, missing);
  const counts: Record<Size, number> = { mark: 0, broam: 0, chip: 0 };
  for (const pile of piles) {
    const size = sizeOf(pile.img);
    if (size && plan.toDun.has(pile.id)) counts[size] += plan.toDun.get(pile.id)!;
  }
  const unknown = plan.unknown.map((id) => actor.items.get(id)?.name ?? id);
  await drainActor(actor, missing);
  const value = Math.min(inv.max.value, inv.value + plan.points);
  if (plan.points) await actor.update({ 'system.resources.inv.value': value } as never);
  return { missing, points: plan.points, value, max: inv.max.value, counts, unknown };
}
