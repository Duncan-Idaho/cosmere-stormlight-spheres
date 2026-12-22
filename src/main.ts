import { MODULE_ID } from './constants';
import { registerBreathe } from './breathe';
import { registerEncounterStart } from './encounter';
import { DISCHARGE, discharge } from './discharge';
import { HIGHSTORM, highstorm } from './highstorm';
import { addTool } from './party';
import { registerRest } from './rest';
import { registerSettings } from './settings';
import { registerSheet } from './sheet';
import { registerVeil } from './veil';
import {
  dischargeActor,
  drainActor,
  regroupActor,
  rechargeActor,
  toggleActor,
} from './spheres/actor';

registerBreathe();
registerSheet();
registerVeil();

Hooks.once('init', () => {
  console.log(`${MODULE_ID} | init`);
  // Le cœur, pour les déclencheurs du module, les macros et le banc e2e.
  const module = game.modules?.get(MODULE_ID) as unknown as { api?: object } | undefined;
  if (module)
    module.api = {
      drainActor,
      regroupActor,
      rechargeActor,
      dischargeActor,
      toggleActor,
      highstorm,
      discharge,
    };
  registerSettings();
  registerEncounterStart();
  registerRest();
});

Hooks.on('getSceneControlButtons', (controls: unknown) => {
  addTool(controls as never, HIGHSTORM);
  addTool(controls as never, DISCHARGE);
});
