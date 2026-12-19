# Contrat d'échange site ↔ Apps Script (version 1.1)

Toutes les requêtes sont des `POST` vers l'URL `/exec` avec l'en-tête `Content-Type: text/plain;charset=utf-8`
et un corps JSON. (`text/plain` évite la pré-vérification CORS ; la réponse JSON reste lisible.)

Réponse : toujours `{"ok": true, ...}` ou `{"ok": false, "erreur": "message lisible"}`.

`code` = code personnel (élève `XXXX-XXXX` ou professeur `XXXX-XXXX-XXXX`). Majuscules, tirets et espaces sont ignorés.
**Le code n'est envoyé qu'à `connexion`.** Le serveur répond un `jeton` de session (aléatoire, lié au `poste`, valable
2 h après la dernière requête) et un `idLocal` (clé de stockage du navigateur, impossible à remonter vers le code).
Toutes les autres actions envoient `jeton` + `poste` (identifiant aléatoire du navigateur). Un élève n'a qu'une session :
une nouvelle connexion avec son code annule l'ancienne. Jeton refusé : `{"ok": false, "erreur": …, "session": "expiree" | "remplacee"}`
(le navigateur garde ses envois en attente et redemande le code).

**Sommatif lié au PC de départ** : au début, le navigateur crée une clé ECDSA P-256 non extractable (IndexedDB) et envoie
`kid` + `cle` `{x, y}` (partie publique) + `sig` = signature de `ouvrir|<exId>|<kid>|<jeton>`. `sauver` et `rendre` envoient
`kid`, `contenu` (texte JSON exact de `{reponses, miseEnForme, journal?, auto?}`) et `sig` = signature de
`<sauver|rendre>|<exId>|<kid>|<contenu>` (format WebCrypto r‖s, base64url ; vérifiée par `Crypto.gs`). Une épreuve liée
refuse toute reprise ou envoi non signé par ce PC (noté « Refusé : autre PC ») ; une signature valable suffit même si le
jeton a expiré. Le professeur peut « Autoriser à changer de PC » (`admin.sommatif.changerpc`).

| action | envoyé | reçu (si ok) | qui |
|---|---|---|---|
| `connexion` | `code` (ou `jeton` pour rafraîchir) | `jeton`, `idLocal` (connexion par code), `role` (`eleve`/`prof`), `prenom`, `nom`, `classe`, `progression`, `activites` | tous |
| `formatif.soumettre` | `jeton`, `exId`, `reponses` `{ "B7": "=SOMME(B2:B6)", ... }`, `miseEnForme?`, `idEnvoi` | `enregistre`, `score`, `max`, `valide`, `essai`, `penalite`, `resultats[]` `{cell, type, ok, points, max, valeur, conseils[]}` | élève |
| `progression.enregistrer` | `jeton`, `exId`, `type` (`lecon`/`entrainement`), `etat` (`vue`/`commence`/`reussi` ; `reussi` refusé pour un entraînement → `commence`), `score?`, `max?`, `idEnvoi` | `enregistre`, `activites` | élève |
| `formatif.indice` | `jeton`, `exId` | `indice` (texte) — enregistre la pénalité | élève |
| `sommatif.etat` | `jeton` | `exId`, `titre`, `ouvert`, `codeEpreuveRequis` (faux si l'élève a déjà commencé), `dejaRendu`, `resultatsPublies`, `preparation[]` ({id, titre, valide} : formatifs qui préparent l'épreuve) | tous |
| `sommatif.ouvrir` | `jeton`, `codeEpreuve?` (exigé pour commencer quand `CodeEpreuve` = OUI ; 5 faux = 3 min d'attente ; chaque essai est noté dans `Tableur - Connexions sommatif`) | `exId`, `titre`, `consigne`, `grille`, `origine`, `largeurs`, `mise_en_forme`, `taches[]` `{id, type, cell?, plage?, consigne, points}`, `brouillon` (dernière sauvegarde ou `null`) — **jamais les formules de référence ni les critères de mise en forme** | élève (prof : test) |
| `sommatif.sauver` | `jeton`, `exId`, `reponses`, `miseEnForme?`, `journal?` `{sortiesOnglet, collages}` (compteurs qui ne font que monter, visibles en direct dans le suivi) ou `ping: true` (signe de vie toutes les 30 s, sans écriture) | `enregistre`, `fin`, `maintenant`, `ouvert`, `delaiDepasse?`, `dejaRendu?` : le navigateur recale son compte à rebours et envoie la copie si l'épreuve est fermée | élève |
| `sommatif.rendre` | `jeton`, `exId`, `reponses`, `miseEnForme?`, `journal` `{sortiesOnglet, collages}`, `idEnvoi` | `enregistre`, `message` — **aucun score** | élève |
| `resultats` | `jeton` | `publies`, `formatif` (comme `progression`), `sommatif[]` `{exId, titre, score, max, note20, note10, details[] {cell, ok, formule, valeur, corrige}}` (vide si non publié) | élève |
| `admin.etat` | `jeton` | `config`, `codeEpreuve` ({code, resteS, periodeS} si l'épreuve est ouverte), `connexions` ({eleves[], jamaisConnectes[]}), `corriges` ({source: classeur ou exemples, erreurs[]}), `ouvert`, `sommatifs[]`, `nbEleves`, `classes`, `copiesRendues`, `preparation` ({formatifs[{id, titre, commences, valides}], elevesPrets, taches[{cell, points, formatif, titreFormatif}]}) | prof |
| `admin.code.epreuve` | `jeton` | `codeEpreuve` (code actuel ou null) | prof |
| `admin.sommatif.changerpc` | `jeton`, `cible` (code élève), `exId?` | `message` — la clé du PC de départ est oubliée : l'élève reprend sur un autre PC, avec sa dernière sauvegarde | prof |
| `admin.sommatif.sanscle` | `jeton`, `cible` (code élève), `exId?` | `message` — un navigateur sans clé est refusé par défaut (`Refusé : PC sans clé` dans les connexions) ; le professeur peut autoriser cet élève à composer sans clé | prof |
| `admin.publication` | `jeton`, `exId`, `classe` (`*` = toutes), `publier` | `publications[]` (`épreuve:classe`), `message` — un élève ne voit sa note et le corrigé que pour une épreuve publiée pour sa classe | prof |
| `deconnexion` | `jeton` | — (le jeton est annulé) | tous |
| `session` | `jeton` | — (vérifie seulement que la session est valable ; appelé toutes les minutes) | tous |
| `admin.config` | `jeton`, `changements` `{EtatSommatif, SommatifActif, FinSommatif, CodeEpreuve, PublierResultats (ancien réglage : OUI = tout publié), UrlSite, EssaisMaxFormatif}` (ouvrir exige une `FinSommatif` future) | comme `admin.etat` | prof |
| `admin.recommencer` | `jeton`, `cible` (code élève), `exId` | sommatif : copie et sauvegarde retirées ; formatif : +2 essais | prof |
| `admin.suivi` | `jeton`, `classe?` | `competences[]`, `eleves[{code, nom, prenom, classe, parCompetence: {nom: {ok, total}}, remediation: [{competence, faits, total, faite}]}]` | prof |
| `admin.test.nettoyer` | `jeton`, `classe: "TEST-CHARGE"` | `lignes` effacées (test de charge uniquement) | prof |

Toutes les requêtes portent aussi `poste` (identifiant aléatoire du navigateur) : après 10 codes erronés depuis un même poste, ce poste attend 15 minutes. `sommatif.etat` et `sommatif.ouvrir` renvoient `fin` (heure limite) et `maintenant` (heure du serveur, pour le compte à rebours) ; `sommatif.ouvrir` renvoie aussi `version`. `sommatif.rendre` accepte `auto: true` (envoi à l'heure limite). `formatif.soumettre` renvoie `essaisMax` et refuse au-delà, et `gains[]` (boosters gagnés : {id, type, nom, etat}). `admin.etat` renvoie `suivi {enCours[] (avec sortiesOnglet, collages), copies[]}`, `ramassees`, `formatifs[]`, `copiesParEpreuve` ({épreuve: {classe: n}}) et `config.ResultatsPublies[]` ; chaque élève de `connexions.eleves[]` porte `refusSansCle`, `sansCle`, `sansCleAutorise`. Les envois d'un élève (formatif, indice, progression, entraînement, boosters) ne prennent le verrou du classeur que quelques millisecondes ; deux envois simultanés du même élève donnent au second une erreur `temporaire` (réessayée). Tâche `{type: "recopie", plage: "C2:C7"}` : chaque cellule doit contenir la formule de la première, recopiée (compétence « Recopie »). Une fonction imposée doit porter sur des cellules (une plage quand la référence en a une) : `=SOMME(0)+B1+B2` est refusé (`FONCTION_DECORATIVE`). Les sessions sont gardées dans le cache et dans les propriétés du script (un cache vidé par Google ne déconnecte personne). L'épreuve fictive `TEST-CHARGE` (test de charge) n'est ouverte qu'à la classe TEST-CHARGE. `resultats` renvoie `competences` (formatifs) et, par sommatif publié, `competences`.
| `entrainement.valider` | `jeton`, `exId`, `reponses`, `miseEnForme?`, `graine?`, `idEnvoi` | `enregistre`, `reussi`, `score`, `max`, `activites`, `gains[]`, `remediation[]` — l'entraînement est **recorrigé par le serveur** (seul moyen de le marquer réussi) sur la grille régénérée à partir de `graine` (données variables) | élève |
| `boosters.etat` | `jeton` | `actif`, `pause` (sommatif en cours), `boosters[]` {id, type, nom} (à ouvrir), `reserve`, `parJour`, `eclats`, `eclatsParCarte`, `collection` {carte: {n, shiny}}, `series[]`, `cartes[]` (verso seulement pour les cartes possédées ; tout pour le prof) | tous |
| `boosters.ouvrir` | `jeton`, `idBooster` | comme `boosters.etat` + `ouvert` {id, type, nom, cartes[] {…, shiny, nouvelle, apercu}} + `gains[]` (série complète) | élève |
| `carte.defi` | `jeton`, `carteId`, `reponses`, `miseEnForme?` | comme `formatif.soumettre` (sans référence) + `shiny` (devenue shiny) + `album` | élève (prof : test) |
| `carte.echanger` | `jeton`, `carteId` | comme `boosters.etat` + `gains[]` | élève |
| `admin.boosters` | `jeton` | `actif`, `parJour`, `eleves[]` {nom, prenom, classe, cartes, total, shiny, gagnes, fermes} | prof |
| `admin.boosters.offrir` | `jeton`, `classe?` | comme `admin.boosters` + `offerts` | prof |
| `admin.boosters.activer` | `jeton`, `actif` | comme `admin.boosters` | prof |
| `cmd.sauver` | `jeton`, `partie` (JSON complet de la partie AstroCMD, 360 000 caractères max), `le` (horodatage de la partie, ms) | `enregistre`, `le` ; `plusRecente: true` si le classeur a déjà une partie plus récente (rien n'est écrasé) | élève, prof |
| `cmd.charger` | `jeton` | `partie` (texte JSON ou `null`), `le` | élève, prof |
| `admin.eleves.importer` | `jeton`, `liste` (texte : une ligne `Nom;Prénom;Classe`), `classe?` | `ajoutes`, `messages[]` `{code, nom, prenom, classe, texte}` | prof |
| `admin.eleves.messages` | `jeton`, `classe?` | `messages[]` | prof |
| `admin.bulletin` | `jeton`, `classe?` | `entetes[]`, `lignes[][]`, `periodes[]`, `comptes` ({ période: { classe: { ids, source: "choix"|"auto" } } }), `formatifs[]` (voir `schema-sheet.md`, onglet Bulletin) | prof |
| `admin.bulletin.comptes` | `jeton`, `periode`, `classe` (vide = toutes), `formatifs[]` (`null` = règle automatique), `classeBulletin?` | comme `admin.bulletin` | prof |
| `admin.copie.accepter` | `jeton`, `cible` (code élève), `exId`, `accepter?` (false = refuser à nouveau) | `message` | prof |

`progression` : `{ "<exId>": { score, max, essais, indice, valide } }` (formatifs).
`activites` : `{ "<exId>": { type, etat, score, max } }` (leçons et entraînements, onglet Progression).

## Enregistrement fiable (`idEnvoi`)

Les actions qui écrivent (`formatif.soumettre`, `progression.enregistrer`, `entrainement.valider`, `sommatif.rendre`) passent par une file d'attente
dans le navigateur (`noyau/js/file-envoi.js`) : chaque envoi reçoit un identifiant unique `idEnvoi` et n'est retiré de la file
que lorsque le serveur répond `ok`. Tant que ce n'est pas le cas, le site affiche « En attente d'enregistrement » et renvoie
automatiquement (retour du réseau, toutes les 3 à 30 s, onglet de nouveau visible, prochaine connexion sur ce PC).
Le serveur ignore un `idEnvoi` déjà enregistré (colonne `Id envoi`) : un renvoi ne crée jamais de doublon.

## Mise en forme (`miseEnForme`)

Instantané envoyé avec les réponses quand l'exercice contient des tâches de mise en forme :
`{ cellules: { "A1": { g, i, s, h, bg, cl, fmt, ret, b: { t, b, l, r } } }, fusions: ["A1:D1"], largeurs: { "A": 120 }, hauteurs: { "1": 30 }, mfc: [ { plages, type, op, valeurs, style: { bg, cl, g } } ] }`
(`g` gras, `i` italique, `s` souligné, `h` alignement, `fmt` format de nombre, `ret` renvoi à la ligne, bordures 1 = fine, 2 = épaisse).
Une tâche de mise en forme dans `Exercices.gs` : `{ id, type: "format", plage, attendu: { gras, italique, souligne, alignement, format, decimales, remplissage, couleurTexte, fusion, bordures ("toutes"/"exterieur"/"aucune"), exterieurEpais, largeurMin, hauteurMin, renvoi, mfc: { condition: { type, op, valeurs }, couleur, sur } }, points }`.

Les `reponses` sont les contenus des cellules **en syntaxe LibreOffice Calc française** (`;` entre arguments, `,` décimale).
La correction est refaite côté serveur avec `Engine.gs` : le site n'envoie jamais de note.

## Remédiation (Remediation.gs)

`connexion`, `resultats`, `formatif.soumettre` et `entrainement.valider` renvoient aussi `remediation` (élève) :
`[{ competence, ok, total, depuis, entrainements: [{id, titre, fait}], faite, boosterGagne, cartes: [{id, nom, icone, rarete, possedee, shiny}] }]`.
Une compétence est à revoir sous 50 % de tâches réussies (meilleur essai de chaque formatif). Remédiation terminée = chaque
entraînement conseillé réussi après le dernier formatif raté sur la compétence → booster `revision` (cartes de la compétence).

## Données variables des entraînements

Champ `variables` des fichiers `modules/tableur/contenu/*-e*.json` (copié dans `Entrainements.gs`) : règles `{plage, min, max, pas}`,
`{plage, liste, unique}`, `{cellule, egal}`. `CalcEngine.genererGrille(ex, graine)` tire les valeurs (même graine = même grille,
côté navigateur et côté serveur) ; `{{B2}}` / `{{G1|%}}` dans la consigne et les astuces affichent les valeurs tirées.

## Académie (Academie.gs) et équipage (Equipage.gs)

- `academie.etat` → `{ prof, cristaux, credits, grade, gradeSuivant, reglages, medailles: { "<exId>/<tache>": "bronze" | "argent" | "or" }, boutique: [{id, type, nom, description, prix, cristaux, visible, possede}], bareme }`.
- `academie.acheter` `{article}` : refusé sans les cristaux requis ou sans assez de crédits ; l'article acheté est équipé.
- `academie.reglages` `{reglages: {theme?, musique?, volume?, grille?}}` : thème et musique seulement s'ils sont possédés.
- `equipage.etat` (`{classe}` pour le prof) → `{ prof, classes?, energieGains, vaisseau: { classe, effectif, energie, etape, etapes, suivante, distance, mission: {titre, texte, objectif, valeur, reussie, fin, recompense}, equipage: {aides, objectif, recompense, moi}, meteores, journal, energieJour, energieJourMax } }`. Lire l'état donne à l'élève ses récompenses collectives (mission, 80 %) de la semaine et de la précédente s'il a aidé.
- `admin.equipage.meteores` `{classe | "*", minutes 5…60}` : énergie et plafond du jour doublés jusqu'à la fin.
- Les gains arrivent seuls avec les réussites (`gainsReussite`, défis shiny, séries, `cmd.sauver` qui renvoie `academie`).
- `mission.medaille` `{exId, tache, reponse: {code}}` (Theorie.gs) : missions chronométrées des entraînements de programmation (tâche « programme » avec `medailles: {or, argent}` en millisecondes et un `monde`). Le serveur **rejoue** le programme dans AstroPython : le temps et la médaille viennent de sa simulation, jamais du navigateur. Renvoie `{ reussi, medaille, temps, enregistre, gains?, medailles? }`. Chaque niveau n'est payé qu'une fois (sources `medaille:<exId>/<tache>:<niveau>` ; bronze 5 crédits, argent 10, or 15 et 1 cristal) ; le professeur n'enregistre rien.
