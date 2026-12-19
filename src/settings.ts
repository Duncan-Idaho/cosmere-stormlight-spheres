// Réglage du monde : le taux de drainage, relu à chaque drainage (aucun rechargement).
import { MODULE_ID } from './constants';
import type { Rate } from './spheres/core';

const RATE = 'rate';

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
}

export const drainRate = (): Rate =>
  settings().get(MODULE_ID, RATE) === 'flat' ? 'flat' : 'proportional';
