// Kit de banc (version : fichier VERSION) : attente de repos des gestionnaires de hooks, à charger DANS la page de
// Foundry par le module d'essai.
//
// Les gestionnaires de `Hooks` (ceux du module essayé, du système et des autres) sont suivis : ceux déjà inscrits sont
// enveloppés, les suivants le sont à leur inscription. `attendre()` rend la main quand toutes leurs promesses sont
// tenues, y compris celles des gestionnaires qu'ils ont déclenchés. Un essai qui vérifie que « rien ne se passe »
// attend ce repos au lieu d'une durée.
//
// Module d'essai (ce fichier copié à côté, et chargé avant tout autre script du module d'essai) :
//   import { suivreHooks } from './repos.mjs';
//   suivreHooks();
// Essai : await attendreRepos(mj.page)   (foundry.mjs). La remise à zéro du kit oublie ce qui reste en attente.
//
// Ce qui n'est pas suivi : un travail qu'un gestionnaire lance sans l'attendre (sa promesse n'est pas rendue), les
// minuteries, et ce qu'un autre client fait en recevant le changement.

/** Où le suivi est posé dans la page (partagé avec foundry.mjs). */
export const CLE_REPOS = Symbol.for('banc.repos');

const ORIGINE = Symbol.for('banc.repos.origine');

/**
 * Suit les gestionnaires de `hooks` ; sans effet s'ils le sont déjà (même objet rendu).
 * @param {object} [hooks] Hooks de Foundry
 * @param {object} [o]
 * @param {(erreur: unknown) => void} [o.signaler] reçoit l'échec d'un gestionnaire (le suivi l'a attrapé)
 * @returns {{ attendre(limiteMs?: number): Promise<boolean>, oublier(): void, readonly enAttente: number }}
 */
export function suivreHooks(hooks = globalThis.Hooks, { signaler } = {}) {
  if (hooks[CLE_REPOS]) {
    globalThis[CLE_REPOS] = hooks[CLE_REPOS];
    return hooks[CLE_REPOS];
  }
  // Une erreur attrapée ici ne serait plus « non gérée » : on la redit, pour qu'elle reste visible dans le banc.
  const redire = signaler ?? ((e) => (globalThis.reportError ?? console.error)(e));
  const enCours = new Set();
  const reveils = new Set();

  const suivre = (resultat) => {
    if (!resultat || typeof resultat.then !== 'function') return;
    enCours.add(resultat);
    resultat.then(
      () => enCours.delete(resultat),
      (e) => { enCours.delete(resultat); redire(e); },
    );
  };
  const envelopper = (fn) => {
    if (typeof fn !== 'function' || fn[ORIGINE]) return fn;
    const enveloppe = function (...args) {
      const resultat = fn.apply(this, args);
      suivre(resultat);
      return resultat;
    };
    enveloppe[ORIGINE] = fn;
    return enveloppe;
  };

  for (const inscrits of Object.values(hooks.events)) {
    for (const inscrit of inscrits) inscrit.fn = envelopper(inscrit.fn);
  }
  const on = hooks.on.bind(hooks);
  const off = hooks.off.bind(hooks);
  hooks.on = (nom, fn, options) => on(nom, envelopper(fn), options);
  // Foundry compare la fonction inscrite : la fonction d'origine doit retrouver son enveloppe.
  hooks.off = (nom, fn) => {
    if (typeof fn === 'function') {
      const inscrit = hooks.events[nom]?.find((e) => e.fn === fn || e.fn[ORIGINE] === fn);
      if (inscrit) return off(nom, inscrit.id);
    }
    return off(nom, fn);
  };

  const repos = {
    get enAttente() {
      return enCours.size;
    },
    /**
     * Attend le repos ; rend false s'il n'est pas venu dans la limite (un gestionnaire qui attend la réponse à un
     * dialogue ne finit qu'une fois le dialogue répondu). Infinity : sans limite.
     */
    async attendre(limiteMs = 10_000) {
      // performance.now : un essai peut avancer Date.now.
      const jusque = performance.now() + limiteMs;
      while (enCours.size) {
        const reste = jusque - performance.now();
        if (reste <= 0) return false;
        let minuterie;
        let reveil;
        await Promise.race([
          Promise.allSettled([...enCours]),
          new Promise((r) => {
            reveil = r;
            reveils.add(r);
            if (reste !== Infinity) minuterie = setTimeout(r, reste);
          }),
        ]);
        clearTimeout(minuterie);
        reveils.delete(reveil);
      }
      return true;
    },
    /** Oublie ce qui reste en attente (dialogue fermé sans réponse) : l'essai suivant n'en dépend pas. */
    oublier() {
      enCours.clear();
      for (const reveiller of reveils) reveiller();
    },
  };
  hooks[CLE_REPOS] = repos;
  globalThis[CLE_REPOS] = repos;
  return repos;
}
