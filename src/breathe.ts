// Breathe Stormlight d'un personnage joueur : draine ses sphères chargées et rend l'investiture.
// La règle d'origine (investiture au maximum) est neutralisée à `setup` ; le drainage se fait après la carte de chat.
import { MODULE_ID } from './constants';
import { previewRefill, refillActor } from './spheres/actor';
import { t } from './text';
import { hidesDrain, isVeiled, post } from './veil';

const BREATHE_ID = 'breathe-stormlight';

interface UseOptions {
  actor?: Actor;
}
interface UsedItem {
  system: { id?: string };
}
/** Action Breathe Stormlight utilisée par un personnage joueur (pas `item.actor` : une action de compendium n'en a pas). */
export function concerns(item: UsedItem, options?: UseOptions): boolean {
  return (
    item?.system?.id === BREATHE_ID && (options?.actor?.type as string | undefined) === 'character'
  );
}

async function onUse(item: UsedItem, options: UseOptions): Promise<void> {
  if (!concerns(item, options)) return;
  const actor = options.actor!;
  const r = await refillActor(actor);
  const lines = [
    t('Breathe.Result', { name: actor.name, points: r.points, value: r.value, max: r.max }),
    t('Breathe.Drained', { marks: r.counts.mark, broams: r.counts.broam, chips: r.counts.chip }),
  ];
  if (r.lost) lines.push(t('Breathe.Lost', { lost: r.lost }));
  if (r.points < r.missing) lines.push(t('Breathe.Partial'));
  if (r.unknown.length) lines.push(t('Breathe.Unknown', { names: r.unknown.join(', ') }));
  // Drainage caché : rien aux joueurs. Voilé : ils apprennent seulement ce qu'ils voient, des sphères devenues dun.
  const neutral = hidesDrain(actor)
    ? null
    : isVeiled(actor)
      ? { lines: [t('Veiled.Dun', { name: actor.name })] }
      : undefined;
  await post({ speaker: ChatMessage.getSpeaker({ actor }) }, { lines }, neutral);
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
        const { missing, points, charged } = previewRefill(options.actor!);
        const refusal =
          missing <= 0
            ? 'Breathe.Full'
            : points <= 0
              ? charged
                ? 'Breathe.NotEnough'
                : 'Breathe.Nothing'
              : undefined;
        if (!refusal) return;
        const hidden = isVeiled(options.actor) && !game.user?.isGM;
        ui.notifications!.warn(t(hidden ? 'Veiled.NothingHappens' : refusal));
        return false;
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
