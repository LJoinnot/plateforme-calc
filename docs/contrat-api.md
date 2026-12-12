# Contrat d'échange site ↔ Apps Script (version 1.1)

Toutes les requêtes sont des `POST` vers l'URL `/exec` avec l'en-tête `Content-Type: text/plain;charset=utf-8`
et un corps JSON. (`text/plain` évite la pré-vérification CORS ; la réponse JSON reste lisible.)

Réponse : toujours `{"ok": true, ...}` ou `{"ok": false, "erreur": "message lisible"}`.

`code` = code personnel (élève `XXXX-XXXX` ou professeur `XXXX-XXXX-XXXX`). Majuscules, tirets et espaces sont ignorés.

| action | envoyé | reçu (si ok) | qui |
|---|---|---|---|
| `connexion` | `code` | `role` (`eleve`/`prof`), `prenom`, `nom`, `classe`, `progression`, `activites` | tous |
| `formatif.soumettre` | `code`, `exId`, `reponses` `{ "B7": "=SOMME(B2:B6)", ... }`, `miseEnForme?`, `idEnvoi` | `enregistre`, `score`, `max`, `valide`, `essai`, `penalite`, `resultats[]` `{cell, type, ok, points, max, valeur, conseils[]}` | élève |
| `progression.enregistrer` | `code`, `exId`, `type` (`lecon`/`entrainement`), `etat` (`vue`/`commence`/`reussi` ; `reussi` refusé pour un entraînement → `commence`), `score?`, `max?`, `idEnvoi` | `enregistre`, `activites` | élève |
| `formatif.indice` | `code`, `exId` | `indice` (texte) — enregistre la pénalité | élève |
| `sommatif.etat` | `code` | `exId`, `titre`, `ouvert`, `codeEpreuveRequis` (faux si l'élève a déjà commencé), `dejaRendu`, `resultatsPublies`, `preparation[]` ({id, titre, valide} : formatifs qui préparent l'épreuve) | tous |
| `sommatif.ouvrir` | `code`, `codeEpreuve?` (exigé pour commencer quand `CodeEpreuve` = OUI ; 5 faux = 3 min d'attente ; chaque essai est noté dans `Tableur - Connexions sommatif`) | `exId`, `titre`, `consigne`, `grille`, `origine`, `largeurs`, `mise_en_forme`, `taches[]` `{id, type, cell?, plage?, consigne, points}`, `brouillon` (dernière sauvegarde ou `null`) — **jamais les formules de référence ni les critères de mise en forme** | élève (prof : test) |
| `sommatif.sauver` | `code`, `exId`, `reponses`, `miseEnForme?` ou `ping: true` (signe de vie toutes les 30 s, sans écriture) | `enregistre`, `fin`, `maintenant`, `ouvert`, `delaiDepasse?`, `dejaRendu?` : le navigateur recale son compte à rebours et envoie la copie si l'épreuve est fermée | élève |
| `sommatif.rendre` | `code`, `exId`, `reponses`, `miseEnForme?`, `journal` `{sortiesOnglet, collages}`, `idEnvoi` | `enregistre`, `message` — **aucun score** | élève |
| `resultats` | `code` | `publies`, `formatif` (comme `progression`), `sommatif[]` `{exId, titre, score, max, note20, note10, details[] {cell, ok, formule, valeur, corrige}}` (vide si non publié) | élève |
| `admin.etat` | `code` | `config`, `codeEpreuve` ({code, resteS, periodeS} si l'épreuve est ouverte), `connexions` ({eleves[], jamaisConnectes[]}), `corriges` ({source: classeur ou exemples, erreurs[]}), `ouvert`, `sommatifs[]`, `nbEleves`, `classes`, `copiesRendues`, `preparation` ({formatifs[{id, titre, commences, valides}], elevesPrets, taches[{cell, points, formatif, titreFormatif}]}) | prof |
| `admin.code.epreuve` | `code` | `codeEpreuve` (code actuel ou null) | prof |
| `admin.config` | `code`, `changements` `{EtatSommatif, SommatifActif, FinSommatif, CodeEpreuve, PublierResultats, UrlSite, EssaisMaxFormatif}` (ouvrir exige une `FinSommatif` future) | comme `admin.etat` | prof |
| `admin.recommencer` | `code`, `cible` (code élève), `exId` | sommatif : copie et sauvegarde retirées ; formatif : +2 essais | prof |
| `admin.suivi` | `code`, `classe?` | `competences[]`, `eleves[{code, nom, prenom, classe, parCompetence: {nom: {ok, total}}, remediation: [{competence, faits, total, faite}]}]` | prof |
| `admin.test.nettoyer` | `code`, `classe: "TEST-CHARGE"` | `lignes` effacées (test de charge uniquement) | prof |

Toutes les requêtes portent aussi `poste` (identifiant aléatoire du navigateur) : après 10 codes erronés depuis un même poste, ce poste attend 15 minutes. `sommatif.etat` et `sommatif.ouvrir` renvoient `fin` (heure limite) et `maintenant` (heure du serveur, pour le compte à rebours) ; `sommatif.ouvrir` renvoie aussi `version`. `sommatif.rendre` accepte `auto: true` (envoi à l'heure limite). `formatif.soumettre` renvoie `essaisMax` et refuse au-delà, et `gains[]` (boosters gagnés : {id, type, nom, etat}). `admin.etat` renvoie `suivi {enCours[], copies[]}`, `ramassees`, `formatifs[]`. `resultats` renvoie `competences` (formatifs) et, par sommatif publié, `competences`.
| `entrainement.valider` | `code`, `exId`, `reponses`, `miseEnForme?`, `graine?`, `idEnvoi` | `enregistre`, `reussi`, `score`, `max`, `activites`, `gains[]`, `remediation[]` — l'entraînement est **recorrigé par le serveur** (seul moyen de le marquer réussi) sur la grille régénérée à partir de `graine` (données variables) | élève |
| `boosters.etat` | `code` | `actif`, `pause` (sommatif en cours), `boosters[]` {id, type, nom} (à ouvrir), `reserve`, `parJour`, `eclats`, `eclatsParCarte`, `collection` {carte: {n, shiny}}, `series[]`, `cartes[]` (verso seulement pour les cartes possédées ; tout pour le prof) | tous |
| `boosters.ouvrir` | `code`, `idBooster` | comme `boosters.etat` + `ouvert` {id, type, nom, cartes[] {…, shiny, nouvelle, apercu}} + `gains[]` (série complète) | élève |
| `carte.defi` | `code`, `carteId`, `reponses`, `miseEnForme?` | comme `formatif.soumettre` (sans référence) + `shiny` (devenue shiny) + `album` | élève (prof : test) |
| `carte.echanger` | `code`, `carteId` | comme `boosters.etat` + `gains[]` | élève |
| `admin.boosters` | `code` | `actif`, `parJour`, `eleves[]` {nom, prenom, classe, cartes, total, shiny, gagnes, fermes} | prof |
| `admin.boosters.offrir` | `code`, `classe?` | comme `admin.boosters` + `offerts` | prof |
| `admin.boosters.activer` | `code`, `actif` | comme `admin.boosters` | prof |
| `admin.eleves.importer` | `code`, `liste` (texte : une ligne `Nom;Prénom;Classe`), `classe?` | `ajoutes`, `messages[]` `{code, nom, prenom, classe, texte}` | prof |
| `admin.eleves.messages` | `code`, `classe?` | `messages[]` | prof |
| `admin.bulletin` | `code`, `classe?` | `entetes[]`, `lignes[][]`, `periodes[]` (voir `schema-sheet.md`, onglet Bulletin) | prof |

`progression` : `{ "<exId>": { score, max, essais, indice, valide } }` (formatifs).
`activites` : `{ "<exId>": { type, etat, score, max } }` (leçons et entraînements, onglet Progression).

## Enregistrement fiable (`idEnvoi`)

Les actions qui écrivent (`formatif.soumettre`, `progression.enregistrer`, `entrainement.valider`, `sommatif.rendre`) passent par une file d'attente
dans le navigateur (`js/app/file-envoi.js`) : chaque envoi reçoit un identifiant unique `idEnvoi` et n'est retiré de la file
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

Champ `variables` des fichiers `content/calc/*-e*.json` (copié dans `Entrainements.gs`) : règles `{plage, min, max, pas}`,
`{plage, liste, unique}`, `{cellule, egal}`. `CalcEngine.genererGrille(ex, graine)` tire les valeurs (même graine = même grille,
côté navigateur et côté serveur) ; `{{B2}}` / `{{G1|%}}` dans la consigne et les astuces affichent les valeurs tirées.
