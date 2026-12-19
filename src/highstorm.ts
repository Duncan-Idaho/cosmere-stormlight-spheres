// Highstorm : un bouton du MJ recharge les sphères dun des personnages visés (voir `party.ts`).
import { runPartyAction, type PartyAction } from './party';
import { dunCount, rechargeActor } from './spheres/actor';

export const HIGHSTORM: PartyAction = {
  id: 'highstorm',
  key: 'Highstorm',
  tool: 'csphHighstorm',
  icon: 'fa-solid fa-cloud-bolt',
  count: dunCount,
  apply: rechargeActor,
};

export const highstorm = () => runPartyAction(HIGHSTORM);
