// Fiche de personnage, onglet équipement : l'état de chaque pile de sphères (texte et icône, pas la
// seule couleur) et une commande pour la basculer, en tout ou en partie. DOM natif, sans jQuery.
import { stateOf } from './spheres/core';
import { pilesOf, toggleActor } from './spheres/actor';

const t = (key: string, data?: Record<string, unknown>) =>
  data ? game.i18n!.format(`CSPH.${key}`, data as never) : game.i18n!.localize(`CSPH.${key}`);

const observers = new WeakMap<HTMLElement, MutationObserver>();

/** Pose (ou met à jour) l'état et la commande sur les lignes de sphères ; sans effet si rien ne change. */
function decorate(root: HTMLElement, actor: Actor): void {
  const piles = new Map(pilesOf(actor).map((pile) => [pile.id, pile]));
  const editable = actor.isOwner;
  for (const row of root.querySelectorAll<HTMLElement>(
    'app-actor-equipment-list li.item[data-item-id]',
  )) {
    const pile = piles.get(row.dataset.itemId ?? '');
    const state = pile && stateOf(pile.currency);
    const badge = row.querySelector<HTMLElement>('.csph-state');
    if (!pile || !state) {
      badge?.remove();
      row.querySelector('.csph-toggle')?.remove();
      continue;
    }
    const label = t(`Sheet.${state === 'dun' ? 'Dun' : 'Charged'}`);
    const name = row.querySelector<HTMLElement>('.name');
    if (name && (badge?.dataset.state !== state || !badge)) {
      badge?.remove();
      const span = document.createElement('span');
      span.className = `csph-state csph-${state}`;
      span.dataset.state = state;
      const icon = document.createElement('i');
      icon.className = `fa-solid ${state === 'dun' ? 'fa-moon' : 'fa-bolt'}`;
      icon.setAttribute('aria-hidden', 'true');
      span.append(icon, ` ${label}`);
      name.append(span);
    }
    const existing = row.querySelector<HTMLElement>('.csph-toggle');
    if (!editable) {
      existing?.remove();
      continue;
    }
    if (existing?.dataset.state === state) continue;
    existing?.remove();
    const controls = row.querySelector<HTMLElement>('.controls');
    if (!controls) continue;
    const button = document.createElement('a');
    button.role = 'button';
    button.className = 'csph-toggle';
    button.dataset.state = state;
    button.dataset.tooltip = t(state === 'dun' ? 'Sheet.Recharge' : 'Sheet.Discharge');
    button.setAttribute('aria-label', button.dataset.tooltip);
    const icon = document.createElement('i');
    icon.className = `fa-solid ${state === 'dun' ? 'fa-bolt' : 'fa-moon'}`;
    button.append(icon);
    controls.prepend(button);
  }
}

/** Combien de sphères basculer : toute la pile s'il n'y en a qu'une, sinon le joueur choisit. */
async function askCount(quantity: number, state: 'charged' | 'dun'): Promise<number | null> {
  if (quantity <= 1) return quantity;
  const result = await foundry.applications.api.DialogV2.prompt({
    window: { title: t(state === 'dun' ? 'Sheet.RechargeTitle' : 'Sheet.DischargeTitle') },
    content: `<div class="csph-dialog"><label>${t('Sheet.Count', { max: quantity })}
      <input type="number" name="count" min="1" max="${quantity}" step="1" value="${quantity}" autofocus></label></div>`,
    ok: {
      label: t('Sheet.Apply'),
      callback: (_event: unknown, button: HTMLButtonElement) => {
        const value = (button.form!.elements.namedItem('count') as HTMLInputElement).valueAsNumber;
        return Math.floor(value);
      },
    },
    rejectClose: false,
  } as never);
  const count = result as unknown as number | null;
  return Number.isFinite(count) && count! >= 1 ? Math.min(count!, quantity) : null;
}

async function onToggle(actor: Actor, row: HTMLElement): Promise<void> {
  const id = row.dataset.itemId ?? '';
  const pile = pilesOf(actor).find((candidate) => candidate.id === id);
  const state = pile && stateOf(pile.currency);
  if (!pile || !state || !actor.isOwner) return;
  const count = await askCount(pile.quantity, state);
  if (count) await toggleActor(actor, id, count);
}

function attach(app: unknown, element: HTMLElement): void {
  const actor = (app as { document?: Actor }).document;
  if (!actor || actor.documentName !== 'Actor' || (actor.type as string) !== 'character') return;
  if (!observers.has(element)) {
    element.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>('.csph-toggle');
      const row = button?.closest<HTMLElement>('li.item[data-item-id]');
      if (!button || !row) return;
      event.preventDefault();
      event.stopPropagation();
      void onToggle(actor, row);
    });
    // L'onglet se redessine seul (changement d'objet, de quantité) : on reprend la main à chaque fois.
    const observer = new MutationObserver(() => {
      observer.disconnect();
      decorate(element, actor);
      observer.observe(element, { childList: true, subtree: true });
    });
    observers.set(element, observer);
    observer.observe(element, { childList: true, subtree: true });
  }
  decorate(element, actor);
}

export function registerSheet(): void {
  Hooks.on('renderApplicationV2', (app: unknown, element: HTMLElement) => attach(app, element));
}
