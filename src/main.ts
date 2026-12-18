import { MODULE_ID } from './constants';
import { registerBreathe } from './breathe';
import { registerEncounterStart } from './encounter';
import { addTool, highstorm } from './highstorm';
import { drainActor, regroupActor, rechargeActor } from './spheres/actor';

registerBreathe();

Hooks.once('init', () => {
  console.log(`${MODULE_ID} | init`);
  // Le cœur, pour les déclencheurs du module, les macros et le banc e2e.
  const module = game.modules?.get(MODULE_ID) as unknown as { api?: object } | undefined;
  if (module) module.api = { drainActor, regroupActor, rechargeActor, highstorm };
  registerEncounterStart();
});

Hooks.on('getSceneControlButtons', (controls: unknown) => addTool(controls as never));
