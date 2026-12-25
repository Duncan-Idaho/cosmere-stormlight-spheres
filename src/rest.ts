// Perte de l'investiture hors combat : au repos choisi par le MJ, l'investiture des personnages retombe à 0.
import { MODULE_ID } from './constants';
import { restLoss, type RestLoss } from './settings';

/** Ce repos (`short` ou `long`) agit-il selon le réglage ? */
export function losesAt(rest: string, setting: RestLoss): boolean {
  return setting === 'rest' || (setting === 'long' && rest === 'long');
}

interface Resting {
  type: string;
  system: { resources: { inv: { value: number } } };
  update(data: Record<string, unknown>): Promise<unknown>;
}

export function registerRest(): void {
  // `cosmere-rpg.rest` part chez le client qui fait le repos, une fois le dialogue confirmé : annulé, rien.
  Hooks.on(
    'cosmere-rpg.rest' as never,
    ((actor: Resting, rest: string) => {
      if (actor.type !== 'character' || !losesAt(rest, restLoss())) return;
      if (!actor.system.resources.inv.value) return;
      void actor
        .update({ 'system.resources.inv.value': 0 })
        .catch((error) => console.error(`${MODULE_ID} | rest`, error));
    }) as never,
  );
}
