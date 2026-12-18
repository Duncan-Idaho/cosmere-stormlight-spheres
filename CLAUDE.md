# Cosmere Stormlight Spheres

Module Foundry VTT `cosmere-stormlight-spheres` : suit les sphères chargées et déchargées (« dun ») des personnages
joueurs. Le suivi du travail est dans les issues GitHub.

@.claude/contract.md

## Décisions de l'humain (2026-12-18)

- **Toujours le suivi précis**, sans réglage de mode : qui n'en veut pas n'active pas le module.
- **Breathe Stormlight** draine les sphères chargées du personnage et rend l'investiture correspondante ; recharge
  partielle s'il n'y en a pas assez ; résultat annoncé dans le chat.
- **Taux** : 1 mark ou 1 broam = 1 point d'investiture, quelle que soit la gemme. **5 chips = 1 point** : règle maison,
  tirée du taux du registre (un mark vaut 5 chips).
- **Ordre de drainage** : marks, puis broams, puis chips par lots de 5.
- **Début de rencontre** : l'investiture des personnages est remplie en drainant leurs sphères, sans coût d'action. Un
  personnage surpris n'est ni rempli ni drainé. Un personnage ajouté en cours de rencontre : rien d'automatique.
- **Highstorm** : un bouton du MJ recharge les sphères du groupe ou des jetons choisis.
- **Équipement** : état visible, bascule de tout ou partie d'une pile, regroupement des piles identiques.
- **Personnages joueurs seulement** : les adversaires gardent la recharge gratuite.
- **Handbook Stormlight requis** : il fournit la monnaie `dun` et l'action *Breathe Stormlight*.
- **Plus tard** : décharge avec le temps ; fabriaux et Shardplate.

Choix de conception, à revoir si l'essai en jeu les contredit :

- L'état d'une sphère reste dans les données de l'objet (`system.price.currency`), sans drapeau du module : un autre
  module, une macro ou la fiche d'objet peuvent le lire et le changer.
- *Breathe Stormlight* sans rien à drainer, ou investiture pleine : action annulée avec un avertissement, sans dépense.
- Un objet de monnaie dont la taille reste inconnue n'est jamais drainé d'office : il est signalé.

## Versions visées

| Dépendance | Version | Source |
| --- | --- | --- |
| Foundry VTT | 13.351 (travail) ; 14.371 surveillée | code non public : pas de lien |
| Système `cosmere-rpg` | 3.1.2 (minimum déclaré 3.0.0) | `the-metalworks/cosmere-rpg`, tag `release-3.1.2` |
| `cosmere-rpg-stormlight-handbook` | 3.0.1 (minimum déclaré 3.0.0) | module payant : pas de lien |
| `cosmere-advanced-encounters` (facultatif) | 1.3.1.5 | `Duncan-Idaho/cosmere-advanced-encounters`, tag `release-1.3.1.5` |

Lire le code d'une dépendance à son tag (clone en lecture seule hors du dépôt), jamais sa branche principale. Ces
versions sont tenues à jour par des issues de ce dépôt quand elles changent.

## Ce qu'il faut savoir

Sources : `the-metalworks/cosmere-rpg`, tag `release-3.1.2`, sauf mention contraire. Lu dans le code et les données, pas
encore essayé en jeu.

- **État** : une sphère est un objet `loot` avec `system.isMoney` ; `system.price.currency` vaut `spheres` (chargée) ou
  `dun`. Le Handbook enregistre `dun` avec les dénominations et les taux de `spheres` ; le système seul n'a que
  `spheres` (`src/system/hooks/starter-rules/currency.ts`). Les compendiums n'ont que des sphères chargées.
- **Monnaie absente** : le calcul du prix lit la monnaie au registre sans garde (`src/system/data/item/mixins/physical.ts`) :
  un objet `dun` est en erreur si le Handbook n'est pas actif.
- **Totaux** de la fiche : dérivés des objets, une somme par monnaie (`src/system/data/actor/common.ts`).
- **Taille d'une sphère** : ni la dénomination du prix (presque toujours `mark`, même pour un broam ou un chip), ni la
  valeur seule ne la donnent (5 marks : chip d'améthyste ou mark de grenat). Le nom de l'image la donne sans dépendre
  de la langue : `sphere_<gemme>_<taille>.webp`, dans le système (`src/packs/items/stormlight/loot`) comme dans le
  Handbook. L'uuid source (`_stats.compendiumSource`) peut compléter.
- **Breathe Stormlight** : action de `system.id` `breathe-stormlight`, 2 actions, copiée dans les acteurs. Une règle sur
  l'événement `use` (macro en ligne) met l'investiture au maximum.
- **Neutraliser cette règle** : le moteur d'événements ignore une règle `disabled`
  (`src/system/hooks/item-event-system/index.ts`, `fireEvent`) ; `cosmere-rpg.preUseItem` part avant, et `false` annule
  l'action (`src/system/documents/item.ts`). Piste : désactiver la règle **en mémoire**, sans rien enregistrer, pour que
  l'action redevienne celle d'origine une fois le module désactivé.
- `cosmere-rpg.useItem` est émis après la carte de chat, sur le seul client qui utilise l'action.
- **Début de rencontre** : hook `combatStart`, émis par Foundry et par Advanced Encounters, qui remplace `startCombat`
  (`src/module/documents/combat.ts` de son dépôt). Il ne part que sur le client qui lance la rencontre.
- **Surpris** : état `surprised` (`actor.statuses`, `src/system/types/cosmere.ts`).
- Foundry 13 est la version de travail ; rien qui casse en 14 : pas d'AppV1 nouvelle, pas de jQuery dans les hooks de
  rendu, éléments DOM natifs.

## Contenu sous licence

Ce dépôt est public et MIT : ni texte, ni image, ni capture des livres ou des modules payants. Le module lit ce contenu en
jeu ; les bancs se servent d'objets fictifs.

## Connaissances nouvelles

Ce qui servirait au-delà de ce module (Foundry, système, modules tiers) s'écrit dans une section « Pour le pilote » de
l'état de l'issue en cours, ou d'une issue en `Backlog`.

## Instance de test (`tests/e2e/lanceur/`)

Les bancs et les essais à la main se font dans une instance Foundry jetable, lancée par le lanceur de ce dépôt. Il
installe les versions de `tests/e2e/lanceur/manifeste.json`, démarre Foundry sur un port libre de `127.0.0.1` et
n'écrit jamais dans les données Foundry de la machine.

```
pwsh -File tests/e2e/lanceur/instance.ps1 lancer -Nom <nom> -Module <worktree>\dist
pwsh -File tests/e2e/lanceur/instance.ps1 arreter -Nom <nom>     # par pid ; supprimer pour effacer
```

Prérequis du poste (Windows, PowerShell 7), fournis hors de ce dépôt et réglés une fois pour l'utilisateur Windows :

- `FOUNDRY_TEST_ROOT` : racine des instances (défaut `%LOCALAPPDATA%\foundry-test`), avec la copie de Foundry
  (`foundry/v<génération>/resources/app`) et la licence signée. À la première activation seulement,
  `FOUNDRY_LICENSE_KEY` dans un fichier env ignoré par Git, donné par `-Secrets` (bancs : `FOUNDRY_SECRETS_FILE`) ; une
  session ne lit jamais ce fichier.
- `FOUNDRY_TEST_PROTECTED` : dossiers de la machine où rien ne doit être écrit, séparés par « ; ».

Les fichiers du lanceur sont une copie : on ne les modifie pas ici (une nouvelle copie arrive par une issue de ce
dépôt) ; un défaut se signale dans « Pour le pilote ».

## Développement

```
npm ci
npm run build      # le module, dans dist/
npm run typecheck
npm run lint       # npm run format pour corriger
npm test
```

- Vite, une entrée (`src/main.ts`) ; `dist/` est le dossier du module.
- Tests Vitest dans `tests/**/*.test.ts` ; `tests/build.test.ts` construit le module et le charge avec une doublure.
- Textes dans `lang/en.json` et `lang/fr.json`, mêmes clés, sous `CSPH` ; classes CSS au préfixe `csph-`.
- Un essai en jeu fait le geste réel (souris, dialogues), en MJ **et** en joueur.
