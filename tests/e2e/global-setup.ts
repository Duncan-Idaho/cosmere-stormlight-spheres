// Banc par le service de bancs du poste : réserve une place, lie nos dossiers dans l'instance, active les modules,
// prépare le monde ; la fonction rendue libère la place, même en échec. Sans service : « banc en jeu non disponible ».
import { miseEnPlace } from './kit/mise-en-place.mjs';
import {
  ENCOUNTERS_ID,
  ESSAIS_ID,
  GM,
  HANDBOOK_ID,
  MODULE_ID,
  NEIGHBOUR,
  PLAYER,
  VEILED_ID,
} from './content';
import { assurerUtilisateur } from './kit/foundry.mjs';
import { ENCOUNTERS, fetchEncounters, fetchSocle, fetchVeiledPaths, SOCLE } from './dependances';
import { checkLinks, seedWorld, setModules, skipReleaseNotes } from './seed';

export default async function globalSetup(): Promise<() => Promise<void>> {
  // Téléchargé avant la réservation : la place n'attend pas le réseau.
  const encounters = await fetchEncounters();
  const veiled = await fetchVeiledPaths();
  const socle = await fetchSocle();
  return miseEnPlace({
    module: MODULE_ID,
    // dist/ : le module construit (`npm run build`, fait par le script npm du banc). Un dossier lié prend la place du
    // module de même identifiant installé dans l'instance.
    liens: [
      'dist',
      'tests/e2e/modules/handbook',
      'tests/e2e/modules/essais',
      'tests/e2e/modules/approche',
      encounters,
      veiled,
      // Lié mais pas activé ici : il déclare un conflit avec l'Advanced Encounters visé.
      socle,
    ],
    modules: [HANDBOOK_ID, ESSAIS_ID, ENCOUNTERS_ID, VEILED_ID],
    mj: GM,
    joueurs: [PLAYER],
    preparer: async (page) => {
      await checkLinks(page, ENCOUNTERS.version, SOCLE.version);
      await skipReleaseNotes(page);
      await seedWorld(page);
      await assurerUtilisateur(page, NEIGHBOUR);
      await setModules([page], []);
    },
  })();
}
