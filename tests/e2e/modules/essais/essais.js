// Module d'essai du banc, toujours actif : `api.auRepos()` attend que ce client n'ait plus rien en cours.
/* global Hooks, game, performance, setTimeout */
import { suivreHooks } from './repos.mjs';

const repos = suivreHooks();

// Le suivi du kit ne voit que les promesses rendues par les gestionnaires de hooks. Notre module et le clic du système
// lancent les leurs sans les rendre (`void …`) : on suit donc aussi les demandes au serveur qui attendent une réponse
// (documents, modèles de rendu), par lesquelles passe tout ce qu'ils font.
const demandes = new Set();
let parties = 0;
let emettre;

Hooks.once('init', () => {
  emettre = game.socket.emit.bind(game.socket);
  game.socket.emit = (evenement, ...args) => {
    const reponse = args.at(-1);
    if (typeof reponse !== 'function') return emettre(evenement, ...args);
    const demande = Symbol(evenement);
    demandes.add(demande);
    parties++;
    args[args.length - 1] = (...recu) => {
      demandes.delete(demande);
      return reponse(...recu);
    };
    return emettre(evenement, ...args);
  };
  game.modules.get('csph-e2e-essais').api = { auRepos };
});

/**
 * Attend le repos ; rend `false` s'il n'est pas venu dans la limite (ms). Au repos : deux allers-retours de suite avec
 * le serveur sans gestionnaire ni demande en cours, ni demande nouvelle. L'aller-retour garantit aussi que ce que le
 * serveur avait déjà diffusé à ce client est arrivé.
 */
async function auRepos(limite) {
  const jusque = performance.now() + limite;
  for (let calmes = 0; calmes < 2;) {
    const reste = jusque - performance.now();
    if (reste <= 0 || !(await repos.attendre(reste))) return false;
    const avant = parties;
    await new Promise((resolve) => emettre('time', resolve));
    // Laisse passer les suites (microtâches) de ce qui vient d'arriver.
    await new Promise((resolve) => setTimeout(resolve));
    calmes = demandes.size || repos.enAttente || parties !== avant ? 0 : calmes + 1;
  }
  return true;
}
