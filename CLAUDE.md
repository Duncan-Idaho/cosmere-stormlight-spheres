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
  sphère, par le socle (Cosmere Enhanced System, règle `empowered.refill`, #56) ; ce module ne l'écrit pas et le cite à part
  dans le message. *Breathe Stormlight* ne change pas.
- **Surpris au début de rencontre** (2026-12-21, #29) : règle du livre, il commence à **1** : monté à 1 en drainant s'il
  est dessous (taux réglé, perte annoncée), jamais baissé ; sans sphère, il reste où il est. Deux réglages du monde,
  `resetAtStart` (désactivé par défaut) (l'investiture tombe à 0 puis se recharge en drainant, au maximum, ou à 1 si
  surpris) et un au repos (hook `cosmere-rpg.rest`, sphères inchangées), `restLoss` (investiture à 0) : `never` / `long`
  (repos long seulement) / `rest` (court ou long), défaut `rest` (2026-12-21, #31). Mot de l'humain : le repos long fait tout
  ce que fait le court ; anciennes valeurs : `short`/`both` valent `rest`, `long` reste `long`. Empowered : jamais remis à 0
  ni drainé au début de rencontre. Le lore (la Stormlight s'enfuit) est la raison de ces options ; hors du livre.
- **Fin d'Empowered au repos** (#56) : au socle (règle `empowered.rest`, réglage `empoweredRest`), plus à ce module ; sans
  lui, rien. L'ancien réglage `restEmpowered` n'est plus déclaré mais sa valeur enregistrée **ne s'efface pas** : le socle la
  reprend.
- **Highstorm** : un bouton du MJ recharge les sphères du groupe ou des jetons choisis.
- **Décharge** (2026-12-19, #21) : un bouton du MJ, miroir de la highstorm (mêmes cibles), vide toutes les sphères
  chargées, de toute taille, pour le Weeping, Shadesmar ou une longue période sans highstorm. Rien ne se décharge tout
  seul ; l'investiture ne bouge pas.
  - Repères : une sphère garde sa lumière environ 5 jours ; le Weeping et le Midpeace durent chacun environ 20 jours.
- **Équipement** : état visible, bascule de tout ou partie d'une pile, regroupement des piles identiques.
- **Drainage caché et Veiled Paths** (2026-12-22, #40, #45, #54) : le secret est le **lien entre l'investiture et les
  sphères**, et le mot « Stormlight » ; ni l'investiture ni *Empowered* n'en sont un. Au début de rencontre et après
  *Breathe Stormlight*, deux textes : complet, ou **sans sphères** (l'investiture seule, titre et signature compris). Le MJ
  lit toujours le complet. Pour un joueur, la règle porte sur le **lecteur**, quel que soit le personnage dont parle le
  message : s'il possède un personnage au voile Stormlight baissé, il lit le texte sans sphères. Réglage du monde
  `hideDrain` : `never` (défaut) et `veiled` appliquent cette règle (même effet : un lecteur voilé reste protégé avec
  `never`), `all` donne le texte sans sphères à tous les joueurs. Avertissement de refus : neutre pour un lecteur voilé.
  Carte du système, highstorm et décharge : inchangées. Message de repos : le même pour tous, au nom du personnage.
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
| Foundry VTT | 13.351 (travail) ; 14.371 essayée | code non public : pas de lien |
| Système `cosmere-rpg` | 3.2.1 (minimum déclaré 3.0.0) ; en 14, le portage du service de bancs (3.2.0.16 essayé) | `the-metalworks/cosmere-rpg`, tag `release-3.2.1` |
| `cosmere-rpg-stormlight-handbook` | 3.1.1, jamais la 3.1.0 (casse sous Windows) ; minimum déclaré 3.0.0 | module payant : pas de lien |
| `cosmere-enhanced-system` (exigé depuis la 0.5.0) | 1.1.0 au moins ; au banc, celui servi | `Duncan-Idaho/cosmere-enhanced-system`, tag `v1.1.0` |
| `cosmere-advanced-encounters` (facultatif) | 2.0.0 au moins ; au banc, celui servi | `Duncan-Idaho/cosmere-advanced-encounters`, tag `release-2.0.0` |
| `cosmere-veiled-paths` (facultatif) | 0.1.6 | `Duncan-Idaho/cosmere-veiled-paths`, tag `v0.1.6` |

Le banc vise la **dernière release** de chaque module de Duncan-Idaho dont ce module dépend. Advanced Encounters et le
socle sont **servis par le service de bancs** (relevés une fois par jour) : la sortie du banc dit les versions essayées
(`[banc] modules actifs`), seul un minimum est contrôlé. Veiled Paths n'est pas servi : quand il publie, une issue de ce
dépôt aligne le banc. Un module qui publie et casse le banc fait l'objet d'une issue, avec publication si le code change.

Lire le code d'une dépendance à son tag (clone en lecture seule hors du dépôt), jamais sa branche principale. Ces
versions sont tenues à jour par des issues de ce dépôt quand elles changent.

## Ce qu'il faut savoir

Sources : `the-metalworks/cosmere-rpg`, tag `release-3.2.1`, sauf mention contraire. ✔ : constaté en jeu par le banc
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
- **Socle** (`docs/api.md` au tag, § 5 et 6) : avec lui, le début de rencontre passe par `ces.turns.on('combatStart')`,
  inscrit au hook `cosmere-enhanced-system.init` (posé au chargement du module, pas dans `init`), chez le MJ actif, après
  ses règles ; le hook `combatStart` s'efface alors. Le Surprised d'une blessure n'est posé qu'à ce moment. Advanced
  Encounters l'exige depuis la 2.0.0 : avec lui, le socle est toujours actif, et le début de rencontre passe par la file.
- Foundry 13 est la version de travail et la 14 est prise en charge (#62) : pas d'AppV1 nouvelle, pas de jQuery dans les
  hooks de rendu, éléments DOM natifs.
- ✔ **Foundry 14 et macro en ligne** : avec le portage 3.2.0.1 du système, la macro d'une règle d'objet (`execute-macro`,
  `inline`) n'était pas exécutée pour un joueur sans l'accord d'un MJ (« must be approved by a Gamemaster ») ; avec le
  3.2.0.16, elle l'est (#68, cause non cherchée). Sans effet sur ce module, qui neutralise cette règle.
- ✔ En 14, la réponse à `game.socket.emit('world')` n'a plus `actors` : lire un document au serveur par
  `Cls.database.get`.
- ✔ **Voile** : l'état est le drapeau d'acteur `flags['cosmere-veiled-paths'].veils`, un booléen par voile
  (`stormlight`), `true` : voilé (`src/veils.ts` de son dépôt, tag `v0.1.6`). Depuis la 0.1.3, le module a aussi une API
  (`isVeiledReader`, `src/api.ts`) ; ce module lit toujours le drapeau.
- **Texte selon le lecteur** : un joueur voit les chuchotements dont il est l'auteur, donc un chuchotement ne lui tait
  rien. Le message public porte le texte sans sphères ; le texte complet et ses lecteurs, dans les drapeaux `gm` et
  `readers`, le remplacent à leur écran (`renderChatMessageHTML`, `src/veil.ts`). Le texte du drapeau est libre : brut,
  échappé au rendu. Il reste lisible dans la console du navigateur (dit dans le README).

## Contenu sous licence

Ce dépôt est public et MIT : ni texte, ni image, ni capture des livres ou des modules payants. Le module lit ce contenu en
jeu ; les bancs se servent d'objets fictifs.

## Connaissances nouvelles

Ce qui servirait au-delà de ce module (Foundry, système, modules tiers) se fait savoir aussitôt par l'outil `remonter`
du gouverneur (skill `remontee`) : un sujet par appel, compréhensible seul.

## Bancs

Kit de banc copié tel quel dans `tests/e2e/kit/` (version dans `VERSION`, guide complet dans `BANCS.md`) ; on ne le modifie
pas ici : un écart se signale par l'outil `remonter`, et une nouvelle copie arrive par une issue de ce dépôt.

`npm run test:e2e` construit le module et joue les essais Playwright, en MJ et en joueur, par le **service de bancs** du
poste : il tient la file d'attente, lance une instance Foundry prête, la suit et la nettoie. Le banc ne lance jamais Foundry
lui-même. Sans service ou sans jeton : « banc en jeu non disponible », et rien d'autre (pas de repli). Pas dans la CI.
`npm run test:e2e` joue en Foundry 13 avec la doublure du Handbook. `CSPH_FOUNDRY=14` joue la même suite en 14 ;
`CSPH_HANDBOOK=officiel`, avec le vrai Handbook à la place de la doublure, plus `official.spec.ts`. Avant une release, les
quatre combinaisons, **une à la fois** (en parallèle, le poste manque de mémoire). Tant que le service ne sert pas la
3.2.1 par défaut, les bancs de Foundry 13 se lancent avec `FOUNDRY_BANCS_SYSTEME=3.2.1`.

`npx playwright install chromium` au besoin. Environnement (jamais dans le dépôt) : `FOUNDRY_BANCS_JETON`, seul requis ;
adresse `127.0.0.1:47300`, sauf `FOUNDRY_BANCS_URL` ou `FOUNDRY_BANCS_PORT`.

### Quand un essai e2e est justifié

Seulement pour le **geste réel** (clic, glisser, menu, fiche) et ce que seul un vrai client Foundry montre (rendu, sockets
entre MJ et joueur). La logique pure va dans **Vitest**.

### Mise en place dans ce module

- `playwright.config.ts` : un seul worker (un banc = un monde), reporter du kit, traces gardées en échec, canevas sur la
  carte graphique (`launchOptions`). Deux projets, `sans-ae` puis `avec-ae` (étiquette `WITH_ENCOUNTERS`) : changer les
  modules actifs recharge les pages, donc les essais avec Advanced Encounters sont joués ensemble. Un essai nouveau qui
  l'active porte l'étiquette ; oubliée, il passe quand même, plus lentement.
- `global-setup.ts` : `miseEnPlace` du kit. Un dossier lié prend la place du module de même identifiant installé dans
  l'instance ; `checkLinks` (`seed.ts`) vérifie que ce sont bien les nôtres :
  - `modules/handbook/`, doublure fictive du Handbook, sous son identifiant, que notre `module.json` exige : la monnaie
    `dun`. L'instance a le vrai Handbook. L'action *Breathe Stormlight* fictive est dans `content.ts` ;
  - Veiled Paths, à la version visée : l'instance ne le sert pas. `dependances.ts` télécharge la release dans `.cache/`,
    somme SHA256 vérifiée ; **version et somme s'y changent** quand il publie.
- Advanced Encounters et le socle ne sont ni téléchargés ni liés : nommés dans `modules`. Le socle n'est actif que pour
  les essais qui le demandent ou qui activent Advanced Encounters (`setModules` ; `socle.ts` règle ses règles).
  `checkLinks` exige leurs minimums (le socle : celui de `module.json`).
- `fixtures.ts` : une connexion MJ et une joueur **par worker**. `gm` et `player` sont leurs pages, avec les modules de
  l'essai : `test.use({ extraModules: [...], shippedModule })` ; seules les pages dont la liste change sont rechargées.
  Après chaque essai, aucune erreur de console ne doit venir de nos modules, dans chaque session ouverte.
- `modules/approche/` : mécanismes à l'essai ; `approach.spec.ts` les éprouve avec notre module **désactivé**
  (`shippedModule: false`), puisqu'il neutralise lui-même la règle : le comportement livré est couvert par
  `breathe.spec.ts` et `journey.spec.ts` (parcours entier, valeur des sphères constante).
- `modules/essais/` : attente du repos, actif partout sauf dans `boot.spec.ts`, qui démarre le module sans lui (celui du
  socle a masqué une panne au démarrage). `repos.mjs` y est la copie du kit (`tests/kit.test.ts` le vérifie).
- `recette.spec.ts` : recette technique, par les personnages de `scenarios.ts`.

### Remise à zéro et attentes

- Les sessions restent ouvertes : un essai ne laisse rien. Acteurs et jetons portent `MARK` (`createActors` ; un jeton la
  reprend du prototype de son acteur), que le kit supprime après l'essai, avec combats, messages et fenêtres. Un réglage se
  change par `reglages.poser('module.cle', valeur)`, jamais par `game.settings.set`. L'état gardé en mémoire par un module
  d'essai se remet à zéro dans chaque page par son `api.remiseAZero()`, que le kit appelle ; `approach.spec.ts` le fait
  lui-même.
- **Jamais d'attente fixe** (`waitForTimeout`, `setTimeout`) : une assertion qui réessaie, ou, pour vérifier que « rien ne
  se passe », `settled(page du geste, page qui observe)` (`foundry.ts`). Il suit les gestionnaires de hooks (kit) et les
  demandes au serveur, car notre module et le système lancent des promesses sans les rendre aux hooks.
- Un dialogue se ferme en s'animant : attendre qu'il ait disparu avant d'en ouvrir un pareil.
- Une course que la lenteur cachait se corrige par une attente d'état, jamais par une pause.

### Pendant le travail et avant la PR

- Pendant le travail : `npm run build`, puis un sous-ensemble (`npx playwright test --grep "<motif>"`, `--project sans-ae`).
- Avant la PR : le banc complet (environ 2 min, plus l'attente d'une place), en arrière-plan.
- Suivi, avec l'en-tête `Authorization: Bearer <jeton>` : `GET /suivi/encours`, `/suivi/<nom>`, `/suivi/termines`, `/etat`.
- Échec : `npx playwright show-trace test-results/<essai>/trace.zip`.

## Recette de l'humain (`npm run recette`)

Ouvre, avec les personnages de `scenarios.ts`, un monde que l'humain essaie à la main : instance `csph-recette`, jamais
effacée, état gardé d'une ouverture à l'autre ; `npm run recette:stop` l'arrête. Le service de bancs efface ses instances :
la recette garde donc la sienne, par le lanceur de `tests/e2e/lanceur/` (`instance.ts`), qui ne sert plus qu'à elle. Un
scénario nouveau s'ajoute à la recette et à `recette.spec.ts`, et passe au banc avant d'être proposé à l'humain.

Le socle, exigé par Advanced Encounters, n'est pas au manifeste : la recette le télécharge (`fetchSocle`, version et
somme dans `dependances.ts`). La version d'Advanced Encounters de la recette est celle du manifeste du lanceur.

Le lanceur installe les versions de son `manifeste.json`, démarre Foundry sur un port libre de `127.0.0.1` et n'écrit jamais
dans les données Foundry de la machine. C'est une copie : on ne la modifie pas ici, sauf les versions du système et d'Advanced
Encounters du manifeste ; un défaut se signale par l'outil `remonter`.
Prérequis du poste (Windows, PowerShell 7), réglés une fois :

- `FOUNDRY_TEST_ROOT` : racine des instances (défaut `%LOCALAPPDATA%\foundry-test`), avec la copie de Foundry
  (`foundry/v<génération>/resources/app`) et la licence signée. À la première activation seulement,
  `FOUNDRY_LICENSE_KEY` dans un fichier env ignoré par Git, donné par `FOUNDRY_SECRETS_FILE` ; une session ne lit jamais ce
  fichier.
- `FOUNDRY_TEST_PROTECTED` : dossiers de la machine où rien ne doit être écrit, séparés par « ; ».

## Développement

```
npm ci
npm run build      # le module, dans dist/
npm run typecheck
npm run lint       # npm run format pour corriger
npm test
npm run test:e2e   # sur le poste seulement, par le service de bancs
npm run recette    # monde d'essai de l'humain, sur le poste seulement
```

- Vite, une entrée (`src/main.ts`) ; `dist/` est le dossier du module.
- Tests Vitest dans `tests/**/*.test.ts` ; `tests/build.test.ts` construit le module et le charge avec une doublure.
- Textes dans `lang/en.json` et `lang/fr.json`, mêmes clés, sous `CSPH` ; classes CSS au préfixe `csph-`.
- Un essai en jeu fait le geste réel (souris, dialogues), en MJ **et** en joueur.
