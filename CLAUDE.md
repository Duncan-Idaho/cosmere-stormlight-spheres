# Cosmere Stormlight Spheres

Module Foundry VTT `cosmere-stormlight-spheres` : suit les sphères chargées et déchargées (« dun ») des personnages
joueurs. Le suivi du travail est dans les issues GitHub.

@.claude/contract.md

## Décisions de l'humain (2026-12-18)

- **Toujours le suivi précis**, sans réglage de mode : qui n'en veut pas n'active pas le module.
- **Breathe Stormlight** draine les sphères chargées du personnage et rend l'investiture correspondante ; recharge
  partielle s'il n'y en a pas assez ; résultat annoncé dans le chat.
- **Taux** (2026-12-19, #20) : réglage du monde `rate` choisi par le MJ, lu à chaque drainage, quelle que soit la
  gemme. `proportional` (défaut) : mark 1 point, broam 4 ; `flat` (v0.1.0) : mark ou broam 1 point. **5 chips =
  1 point** aux deux taux.
  - Sources : la règle du Handbook est 1 point par mark ou broam drainé et ne cite pas les chips ; le taux proportionnel
    et les chips sont des règles maison. Les gemmes pèsent 0,1 / 0,5 / 2 carats (chip, mark, broam), dans les mêmes
    rapports que leurs valeurs ; que la contenance suive le poids est une déduction, non confirmée par l'auteur. La
    couleur ne change pas la contenance.
- **Ordre de drainage** : une sphère se vide en entier. `flat` : marks, puis broams, puis chips par lots de 5.
  `proportional` : le plus de points rendus sans dépasser le manque, puis la plus petite perte, puis les broams avant les
  marks et les marks avant les chips ; la perte est annoncée dans le chat.
- **Début de rencontre** : l'investiture des personnages est remplie en drainant leurs sphères, sans coût d'action. Un
  personnage surpris suit la règle ci-dessous. Un personnage ajouté en cours de rencontre : rien d'automatique.
  Un personnage **Empowered** (état `empowered`) n'est pas drainé non plus (2026-12-20, #24) : son investiture remonte sans
  sphère, par Advanced Encounters (`cosmere-advanced-encounters#63`) ; ce module ne l'écrit pas et le cite à part dans le
  message. *Breathe Stormlight* ne change pas.
- **Surpris au début de rencontre** (2026-12-21, #29) : règle du livre, il commence à **1** : monté à 1 en drainant s'il
  est dessous (taux réglé, perte annoncée), jamais baissé ; sans sphère, il reste où il est. Trois réglages du monde,
  `resetAtStart` (désactivé par défaut) (l'investiture tombe à 0 puis se recharge en drainant, au maximum, ou à 1 si
  surpris) et deux au repos (hook `cosmere-rpg.rest`, sphères inchangées), chacun `never` / `long` (repos long seulement) /
  `rest` (court ou long), défaut `rest` (2026-12-21, #31) : `restLoss` (investiture à 0) et `restEmpowered` (l'effet
  `empowered` posé sur l'acteur est retiré, un effet d'objet reste, message dans le chat). Mot de l'humain : le repos long fait
  tout ce que fait le court ; anciennes valeurs de `restLoss` : `short`/`both` valent `rest`, `long` reste `long`. Empowered :
  jamais remis à 0 ni drainé au début de rencontre. Le lore (la Stormlight s'enfuit) est la raison de ces options ; hors du livre.
- **Highstorm** : un bouton du MJ recharge les sphères du groupe ou des jetons choisis.
- **Décharge** (2026-12-19, #21) : un bouton du MJ, miroir de la highstorm (mêmes cibles), vide toutes les sphères
  chargées, de toute taille, pour le Weeping, Shadesmar ou une longue période sans highstorm. Rien ne se décharge tout
  seul ; l'investiture ne bouge pas.
  - Repères : une sphère garde sa lumière environ 5 jours ; le Weeping et le Midpeace durent chacun environ 20 jours.
- **Équipement** : état visible, bascule de tout ou partie d'une pile, regroupement des piles identiques.
- **Personnages joueurs seulement** : les adversaires gardent la recharge gratuite.
- **Handbook Stormlight requis** : il fournit la monnaie `dun` et l'action *Breathe Stormlight*.
- **Plus tard** : décharge automatique selon le calendrier, partielle ou selon la taille ; gemmes parfaites ; fabriaux et Shardplate.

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
| `cosmere-advanced-encounters` (facultatif) | 1.3.1.15 | `Duncan-Idaho/cosmere-advanced-encounters`, tag `release-1.3.1.15` |

Le banc vise la **dernière release** de chaque module de Duncan-Idaho dont ce module dépend (ici Advanced Encounters).
Quand l'un d'eux publie, une issue de ce dépôt aligne le banc, le rejoue et publie si le code a dû changer.

Lire le code d'une dépendance à son tag (clone en lecture seule hors du dépôt), jamais sa branche principale. Ces
versions sont tenues à jour par des issues de ce dépôt quand elles changent.

## Ce qu'il faut savoir

Sources : `the-metalworks/cosmere-rpg`, tag `release-3.1.2`, sauf mention contraire. ✔ : constaté en jeu par le banc
(#3, `npm run test:e2e`), avec une doublure du Handbook ; les autres sont lus dans le code et les données seulement.

- **État** : une sphère est un objet `loot` avec `system.isMoney` ; `system.price.currency` vaut `spheres` (chargée) ou
  `dun`. Le Handbook enregistre `dun` avec les dénominations et les taux de `spheres` ; le système seul n'a que
  `spheres` (`src/system/hooks/starter-rules/currency.ts`). Les compendiums n'ont que des sphères chargées.
- **Monnaie absente** : le calcul du prix lit la monnaie au registre sans garde (`src/system/data/item/mixins/physical.ts`) :
  un objet `dun` est en erreur si le Handbook n'est pas actif.
- **Totaux** de la fiche : dérivés des objets, une somme par monnaie (`src/system/data/actor/common.ts`).
- **Taille d'une sphère** : ni la dénomination du prix (presque toujours `mark`, même pour un broam ou un chip), ni la
  valeur seule ne la donnent (5 marks : chip d'améthyste ou mark de grenat). Le nom de l'image la donne sans dépendre
  de la langue : `sphere_<gemme>_<taille>.webp`, dans le système (`src/packs/items/stormlight/loot`) comme dans le
  Handbook. ✔ La copie dans un acteur garde l'image (les 30 sphères du système), aussi une fois `dun`.
- ✔ L'uuid source (`_stats.compendiumSource`) est **vide** pour un objet glissé d'un compendium sur la fiche : le dépôt du
  système ne le note pas (`src/system/applications/actor/base.ts`, `_onDrop`). Ne pas compter dessus.
- **Breathe Stormlight** : action de `system.id` `breathe-stormlight`, 2 actions, copiée dans les acteurs. Une règle sur
  l'événement `use` (macro en ligne) met l'investiture au maximum.
- ✔ **Neutraliser cette règle** : envelopper à `setup` la `condition` de l'événement `use`
  (`CONFIG.COSMERE.items.events.types.use`), relue à chaque usage (`src/system/hooks/item-event-system/index.ts`), et
  rendre `false` pour *Breathe Stormlight* utilisée par un personnage joueur (`options.actor`, non `item.actor`). Rien
  n'est touché dans l'item, la carte de chat reste, et sans le module l'action est celle d'origine. Limite : toute autre
  règle `use` posée sur cette action est ignorée aussi. Modèle : `tests/e2e/modules/approche/approche.js`.
- ✔ Repli, pour viser une seule règle : `disabled` en mémoire, posé dans un hook `cosmere-rpg.useItem` enregistré à `init`
  (donc avant le moteur, enregistré à `ready`) et retiré par `setTimeout`. Pas dès `preUseItem` : tout changement de
  l'acteur refait ses items et efface `disabled`.
- ✔ `cosmere-rpg.preUseItem` part avant, et `false` annule l'action : ni carte, ni action décomptée par Advanced
  Encounters. Menée à bout avec la règle neutralisée, l'action y coûte bien ses 2 actions.
- `cosmere-rpg.useItem` est émis après la carte de chat, ✔ sur le seul client qui utilise l'action (MJ ou joueur).
- ✔ **Début de rencontre** : hook `combatStart`, émis une fois, sur le seul client qui lance la rencontre, avec ou sans
  Advanced Encounters, qui remplace `startCombat` (`src/module/documents/combat.ts` de son dépôt). `turn` y vaut `null`
  avec lui, `0` sans lui. Le hook n'est pas attendu.
- ✔ **Surpris** : état `surprised` (`actor.statuses`, `src/system/types/cosmere.ts`), lisible dès `combatStart`.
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

## Banc e2e (`tests/e2e/`)

`npm run test:e2e` : construit le module, lance une instance neuve et joue les essais Playwright, en MJ et en joueur. Sur
le poste seulement, pas dans la CI. `npx playwright install chromium` au besoin.

- `modules/handbook/` : doublure fictive du Handbook, sous son identifiant, que notre `module.json` exige : la monnaie
  `dun`. L'action *Breathe Stormlight* fictive est dans `content.ts`. `modules/approche/` : mécanismes à l'essai ; `approach.spec.ts` les éprouve avec notre module
  **désactivé** (`shippedModule: false`), puisqu'il neutralise lui-même la règle : le comportement livré est couvert par
  `breathe.spec.ts` et `journey.spec.ts` (parcours entier, valeur des sphères constante).
- `test.use({ extraModules: [...] })` choisit les modules actifs, dont Advanced Encounters.
- `recette.spec.ts` : recette technique, par les personnages de `scenarios.ts`. `npm run recette` ouvre le **même** monde pour
  l'humain (instance `csph-recette`, jamais effacée, état gardé d'une ouverture à l'autre ; `npm run recette:stop`
  l'arrête). Un scénario nouveau s'ajoute aux deux, et passe au banc avant d'être proposé à l'humain.
- `E2E_KEEP=1` laisse l'instance en marche ; `E2E_URL=<adresse>` la reprend sans la refaire.

## Développement

```
npm ci
npm run build      # le module, dans dist/
npm run typecheck
npm run lint       # npm run format pour corriger
npm test
npm run test:e2e   # sur le poste seulement
npm run recette    # monde d'essai de l'humain, sur le poste seulement
```

- Vite, une entrée (`src/main.ts`) ; `dist/` est le dossier du module.
- Tests Vitest dans `tests/**/*.test.ts` ; `tests/build.test.ts` construit le module et le charge avec une doublure.
- Textes dans `lang/en.json` et `lang/fr.json`, mêmes clés, sous `CSPH` ; classes CSS au préfixe `csph-`.
- Un essai en jeu fait le geste réel (souris, dialogues), en MJ **et** en joueur.
