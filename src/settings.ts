// Réglage du monde : le taux de drainage, relu à chaque drainage (aucun rechargement).
import { MODULE_ID } from './constants';
import type { Rate } from './spheres/core';

const RATE = 'rate';
const RESET = 'resetAtStart';
const LOSS = 'restLoss';

export type RestLoss = 'never' | 'short' | 'long' | 'both';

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
      short: 'CSPH.Setting.Loss.Short',
      long: 'CSPH.Setting.Loss.Long',
      both: 'CSPH.Setting.Loss.Both',
    },
    default: 'never',
  });
}

/** Début de combat : l'investiture tombe à 0 avant d'être rechargée. */
export const resetAtStart = (): boolean => settings().get(MODULE_ID, RESET) === true;

export const restLoss = (): RestLoss => {
  const value = settings().get(MODULE_ID, LOSS);
  return value === 'short' || value === 'long' || value === 'both' ? value : 'never';
};

export const drainRate = (): Rate =>
  settings().get(MODULE_ID, RATE) === 'flat' ? 'flat' : 'proportional';
