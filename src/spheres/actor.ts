// Lecture et écriture des sphères d'un acteur : peu d'opérations (une création, une mise à jour,
// une suppression au plus). L'investiture n'est pas touchée ici.
import {
  CURRENCY,
  keyOf,
  oppositeOf,
  planDrain,
  planRecharge,
  planWrite,
  type Drain,
  type Operations,
  type Pile,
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
  const drain = planDrain(piles, missing);
  if (drain.toDun.size) await writeOperations(actor, planWrite(piles, drain.toDun));
  return drain;
}

/** Regroupe les piles identiques de même état, sans rien drainer. */
export async function regroupActor(actor: Actor): Promise<void> {
  await writeOperations(actor, planWrite(pilesOf(actor)));
}

/** Highstorm : passe chargées toutes les sphères dun et regroupe ; rend leur nombre. L'investiture ne bouge pas. */
export async function rechargeActor(actor: Actor): Promise<number> {
  const piles = pilesOf(actor);
  const moves = planRecharge(piles);
  if (!moves.size) return 0;
  await writeOperations(actor, planWrite(piles, moves, 'charged'));
  return [...moves.values()].reduce((sum, count) => sum + count, 0);
}

/** Nombre de sphères dun de l'acteur. */
export function dunCount(actor: Actor): number {
  return [...planRecharge(pilesOf(actor)).values()].reduce((sum, count) => sum + count, 0);
}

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
