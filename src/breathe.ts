// Breathe Stormlight d'un personnage joueur : draine ses sphères chargées et rend l'investiture.
// La règle d'origine (investiture au maximum) est neutralisée à `setup` ; le drainage se fait après la carte de chat.
import { MODULE_ID } from './constants';
import { drainActor, pilesOf } from './spheres/actor';
import { planDrain, sizeOf, type Size } from './spheres/core';

const BREATHE_ID = 'breathe-stormlight';

interface UseOptions {
  actor?: Actor;
}
interface UsedItem {
  system: { id?: string };
}
interface Investiture {
  value: number;
  max: { value: number };
}

const t = (key: string, data?: Record<string, unknown>): string =>
  data ? game.i18n!.format(`CSPH.${key}`, data as never) : game.i18n!.localize(`CSPH.${key}`);

const escape = (text: string): string => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Action Breathe Stormlight utilisée par un personnage joueur (pas `item.actor` : une action de compendium n'en a pas). */
export function concerns(item: UsedItem, options?: UseOptions): boolean {
  return (
    item?.system?.id === BREATHE_ID && (options?.actor?.type as string | undefined) === 'character'
  );
}

const investitureOf = (actor: Actor): Investiture =>
  (actor.system as unknown as { resources: { inv: Investiture } }).resources.inv;

/** Points manquants et points que les sphères rendraient. */
function preview(actor: Actor): { missing: number; points: number } {
  const inv = investitureOf(actor);
  const missing = Math.max(0, inv.max.value - inv.value);
  return { missing, points: planDrain(pilesOf(actor), missing).points };
}

function count(actor: Actor, toDun: Map<string, number>): Record<Size, number> {
  const counts: Record<Size, number> = { mark: 0, broam: 0, chip: 0 };
  for (const pile of pilesOf(actor)) {
    const size = sizeOf(pile.img);
    if (size && toDun.has(pile.id)) counts[size] += toDun.get(pile.id)!;
  }
  return counts;
}

async function onUse(item: UsedItem, options: UseOptions): Promise<void> {
  if (!concerns(item, options)) return;
  const actor = options.actor!;
  const { missing } = preview(actor);
  const piles = pilesOf(actor);
  const plan = planDrain(piles, missing);
  const counts = count(actor, plan.toDun);
  const unknownNames = plan.unknown.map((id) => actor.items.get(id)?.name ?? id);
  await drainActor(actor, missing);
  const inv = investitureOf(actor);
  const value = Math.min(inv.max.value, inv.value + plan.points);
  await actor.update({ 'system.resources.inv.value': value } as never);

  const lines = [
    `<p>${escape(t('Breathe.Result', { name: actor.name, points: plan.points, value, max: inv.max.value }))}</p>`,
    `<p>${escape(
      t('Breathe.Drained', { marks: counts.mark, broams: counts.broam, chips: counts.chip }),
    )}</p>`,
  ];
  if (plan.points < missing) lines.push(`<p>${escape(t('Breathe.Partial'))}</p>`);
  if (unknownNames.length) {
    lines.push(`<p>${escape(t('Breathe.Unknown', { names: unknownNames.join(', ') }))}</p>`);
  }
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: lines.join(''),
  } as never);
}

export function registerBreathe(): void {
  // La règle d'origine remplit l'investiture : ignorée pour cette action, la carte de chat reste.
  Hooks.once('setup', () => {
    const cosmere = (
      CONFIG as unknown as {
        COSMERE: {
          items: {
            events: { types: Record<string, { condition?: (...args: never[]) => boolean }> };
          };
        };
      }
    ).COSMERE;
    const event = cosmere.items.events.types.use;
    if (!event) return;
    const origin = event.condition;
    event.condition = ((item: UsedItem, options: UseOptions, ...rest: never[]) =>
      concerns(item, options)
        ? false
        : ((origin as ((...args: unknown[]) => boolean) | undefined)?.(item, options, ...rest) ??
          true)) as never;
  });

  Hooks.once('init', () => {
    Hooks.on(
      'cosmere-rpg.preUseItem' as never,
      ((item: UsedItem, options: UseOptions) => {
        if (!concerns(item, options)) return;
        const { missing, points } = preview(options.actor!);
        if (missing <= 0) {
          ui.notifications!.warn(t('Breathe.Full'));
          return false;
        }
        if (points <= 0) {
          ui.notifications!.warn(t('Breathe.Nothing'));
          return false;
        }
      }) as never,
    );
    Hooks.on(
      'cosmere-rpg.useItem' as never,
      ((item: UsedItem, options: UseOptions) => {
        void onUse(item, options).catch((error) => console.error(`${MODULE_ID} | Breathe`, error));
      }) as never,
    );
  });
}
