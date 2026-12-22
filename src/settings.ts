// Réglage du monde : le taux de drainage, relu à chaque drainage (aucun rechargement).
import { MODULE_ID } from './constants';
import type { Rate } from './spheres/core';

const RATE = 'rate';
const RESET = 'resetAtStart';
const LOSS = 'restLoss';
const EMPOWERED = 'restEmpowered';
const HIDE_DRAIN = 'hideDrain';

/**
 * Sphères tues aux joueurs : à personne, aux joueurs qui ont un personnage voilé (Veiled Paths), ou à tous. Ceux-là
 * restent protégés avec `never` aussi : `never` et `veiled` ont le même effet (voir `fullReaders`, veil.ts).
 */
export type HideDrain = 'never' | 'veiled' | 'all';

/** Quand un repos agit : jamais, au repos long seulement, ou à chaque repos (court ou long). */
export type RestLoss = 'never' | 'long' | 'rest';

interface Settings {
  register(module: string, key: string, data: object): void;
  get(module: string, key: string): unknown;
}
const settings = () => game.settings as unknown as Settings;

export function registerSettings(): void {
  settings().register(MODULE_ID, RATE, {
    name: 'CSPH.Setting.Rate.Name',
    hint: 'CSPH.Setting.Rate.Hint',
    scope: 'world',
    config: true,
    type: String,
    choices: {
      proportional: 'CSPH.Setting.Rate.Proportional',
      flat: 'CSPH.Setting.Rate.Flat',
    },
    default: 'proportional',
  });
  settings().register(MODULE_ID, HIDE_DRAIN, {
    name: 'CSPH.Setting.HideDrain.Name',
    hint: 'CSPH.Setting.HideDrain.Hint',
    scope: 'world',
    config: true,
    type: String,
    choices: {
      never: 'CSPH.Setting.HideDrain.Never',
      veiled: 'CSPH.Setting.HideDrain.Veiled',
      all: 'CSPH.Setting.HideDrain.All',
    },
    default: 'never',
  });
  settings().register(MODULE_ID, RESET, {
    name: 'CSPH.Setting.Reset.Name',
    hint: 'CSPH.Setting.Reset.Hint',
    scope: 'world',
    config: true,
    type: Boolean,
    default: false,
  });
  settings().register(MODULE_ID, LOSS, {
    name: 'CSPH.Setting.Loss.Name',
    hint: 'CSPH.Setting.Loss.Hint',
    scope: 'world',
    config: true,
    type: String,
    choices: {
      never: 'CSPH.Setting.Loss.Never',
      long: 'CSPH.Setting.Loss.Long',
      rest: 'CSPH.Setting.Loss.Rest',
    },
    default: 'rest',
  });
  settings().register(MODULE_ID, EMPOWERED, {
    name: 'CSPH.Setting.Empowered.Name',
    hint: 'CSPH.Setting.Empowered.Hint',
    scope: 'world',
    config: true,
    type: String,
    choices: {
      never: 'CSPH.Setting.Loss.Never',
      long: 'CSPH.Setting.Loss.Long',
      rest: 'CSPH.Setting.Loss.Rest',
    },
    default: 'rest',
  });
}

/** Début de combat : l'investiture tombe à 0 avant d'être rechargée. */
export const resetAtStart = (): boolean => settings().get(MODULE_ID, RESET) === true;

/** Anciennes valeurs de `restLoss` : `short` et `both` valent `rest` (le repos long fait aussi ce que fait le court). */
const restChoice = (value: unknown): RestLoss =>
  value === 'never' || value === 'long' ? value : 'rest';

export const restLoss = (): RestLoss => restChoice(settings().get(MODULE_ID, LOSS));

export const restEmpowered = (): RestLoss => restChoice(settings().get(MODULE_ID, EMPOWERED));

export const hideDrain = (): HideDrain => {
  const value = settings().get(MODULE_ID, HIDE_DRAIN);
  return value === 'veiled' || value === 'all' ? value : 'never';
};

export const drainRate = (): Rate =>
  settings().get(MODULE_ID, RATE) === 'flat' ? 'flat' : 'proportional';
