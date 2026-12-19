// Décharge : le miroir de la highstorm, un bouton du MJ vide les sphères chargées (Weeping, Shadesmar, longue
// période sans highstorm). Rien ne se décharge tout seul.
import { runPartyAction, type PartyAction } from './party';
import { chargedCount, dischargeActor } from './spheres/actor';

export const DISCHARGE: PartyAction = {
  id: 'discharge',
  key: 'Discharge',
  tool: 'csphDischarge',
  icon: 'fa-solid fa-moon',
  count: chargedCount,
  apply: dischargeActor,
};

export const discharge = () => runPartyAction(DISCHARGE);
