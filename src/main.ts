import { MODULE_ID } from './constants';
import { registerBreathe } from './breathe';
import { registerEncounterStart } from './encounter';
import { addTool, highstorm } from './highstorm';
import { registerSettings } from './settings';
import { registerSheet } from './sheet';
import { drainActor, regroupActor, rechargeActor, toggleActor } from './spheres/actor';

registerBreathe();
registerSheet();

Hooks.once('init', () => {
  console.log(`${MODULE_ID} | init`);
  // Le cœur, pour les déclencheurs du module, les macros et le banc e2e.
  const module = game.modules?.get(MODULE_ID) as unknown as { api?: object } | undefined;
  if (module) module.api = { drainActor, regroupActor, rechargeActor, toggleActor, highstorm };
  registerSettings();
  registerEncounterStart();
});

Hooks.on('getSceneControlButtons', (controls: unknown) => addTool(controls as never));
