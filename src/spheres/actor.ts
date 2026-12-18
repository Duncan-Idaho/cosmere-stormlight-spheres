// Lecture et écriture des sphères d'un acteur : peu d'opérations (une création, une mise à jour,
// une suppression au plus). L'investiture n'est pas touchée ici.
import { CURRENCY, planDrain, planWrite, type Drain, type Operations, type Pile } from './core';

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
