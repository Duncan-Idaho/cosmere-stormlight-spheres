// Perte de l'investiture hors combat : au repos choisi par le MJ, l'investiture des personnages retombe à 0.
import { MODULE_ID } from './constants';
import { escapeHtml, t } from './text';
import { restEmpowered, restLoss, type RestLoss } from './settings';

/** Ce repos (`short` ou `long`) agit-il selon le réglage ? */
export function losesAt(rest: string, setting: RestLoss): boolean {
  return setting === 'rest' || (setting === 'long' && rest === 'long');
}

interface Resting {
  type: string;
  name: string;
  statuses: Set<string>;
  effects: { filter(f: (e: { statuses: Set<string>; id: string }) => boolean): { id: string }[] };
  system: { resources: { inv: { value: number } } };
  deleteEmbeddedDocuments(type: string, ids: string[]): Promise<unknown>;
  update(data: Record<string, unknown>): Promise<unknown>;
}

/** Investiture à 0 (si `inv`) et état Empowered retiré (si `empowered`) : seulement un effet posé sur l'acteur, pas celui d'un objet. */
async function lose(actor: Resting, inv: boolean, empowered: boolean): Promise<void> {
  if (inv && actor.system.resources.inv.value) {
    await actor.update({ 'system.resources.inv.value': 0 });
  }
  if (!empowered || !actor.statuses.has('empowered')) return;
  const own = actor.effects.filter((e) => e.statuses.has('empowered'));
  if (!own.length) return;
  await actor.deleteEmbeddedDocuments(
    'ActiveEffect',
    own.map((e) => e.id),
  );
  // Au nom du personnage : Empowered n'est pas un secret, le nom du module (« Stormlight ») en est un.
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: actor as never }),
    content: `<p>${escapeHtml(t('Rest.EmpoweredRemoved', { name: actor.name }))}</p>`,
  } as never);
}

export function registerRest(): void {
  // `cosmere-rpg.rest` part chez le client qui fait le repos, une fois le dialogue confirmé : annulé, rien.
  Hooks.on(
    'cosmere-rpg.rest' as never,
    ((actor: Resting, rest: string) => {
      if (actor.type !== 'character') return;
      const inv = losesAt(rest, restLoss());
      const empowered = losesAt(rest, restEmpowered());
      if (!inv && !empowered) return;
      void lose(actor, inv, empowered).catch((error) =>
        console.error(`${MODULE_ID} | rest`, error),
      );
    }) as never,
  );
}
