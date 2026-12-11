# Contrat d'échange site ↔ Apps Script (version 1.0)

Toutes les requêtes sont des `POST` vers l'URL `/exec` avec l'en-tête `Content-Type: text/plain;charset=utf-8`
et un corps JSON. (`text/plain` évite la pré-vérification CORS ; la réponse JSON reste lisible.)

Réponse : toujours `{"ok": true, ...}` ou `{"ok": false, "erreur": "message lisible"}`.

`code` = code personnel (élève `XXXX-XXXX` ou professeur `XXXX-XXXX-XXXX`). Majuscules, tirets et espaces sont ignorés.

| action | envoyé | reçu (si ok) | qui |
|---|---|---|---|
| `connexion` | `code` | `role` (`eleve`/`prof`), `prenom`, `nom`, `classe`, `progression` | tous |
| `formatif.soumettre` | `code`, `exId`, `reponses` `{ "B7": "=SOMME(B2:B6)", ... }` | `score`, `max`, `valide`, `essai`, `penalite`, `resultats[]` `{cell, ok, points, max, valeur, conseils[]}` | élève |
| `formatif.indice` | `code`, `exId` | `indice` (texte) — enregistre la pénalité | élève |
| `sommatif.etat` | `code` | `exId`, `titre`, `ouvert`, `motDePasseRequis`, `dejaRendu`, `resultatsPublies`, `preparation[]` ({id, titre, valide} : formatifs qui préparent l'épreuve) | tous |
| `sommatif.ouvrir` | `code`, `motDePasse?` | `exId`, `titre`, `consigne`, `grille`, `origine`, `largeurs`, `mise_en_forme`, `taches[]` `{id, cell, consigne, points}` — **jamais les formules de référence** | élève (prof : test) |
| `sommatif.rendre` | `code`, `exId`, `reponses`, `journal` `{sortiesOnglet, collages}` | `message` — **aucun score** | élève |
| `resultats` | `code` | `publies`, `formatif` (comme `progression`), `sommatif[]` `{exId, titre, score, max, note20, note10, details[] {cell, ok, formule, valeur, corrige}}` (vide si non publié) | élève |
| `admin.etat` | `code` | `config`, `ouvert`, `sommatifs[]`, `nbEleves`, `classes`, `copiesRendues`, `preparation` ({formatifs[{id, titre, commences, valides}], elevesPrets, taches[{cell, points, formatif, titreFormatif}]}) | prof |
| `admin.config` | `code`, `changements` `{EtatSommatif, SommatifActif, FinSommatif, MotDePasseSommatif, PublierResultats, UrlSite}` | comme `admin.etat` | prof |
| `admin.eleves.importer` | `code`, `liste` (texte : une ligne `Nom;Prénom;Classe`), `classe?` | `ajoutes`, `messages[]` `{code, nom, prenom, classe, texte}` | prof |
| `admin.eleves.messages` | `code`, `classe?` | `messages[]` | prof |

`progression` : `{ "<exId>": { score, max, essais, indice, valide } }`.

Les `reponses` sont les contenus des cellules **en syntaxe LibreOffice Calc française** (`;` entre arguments, `,` décimale).
La correction est refaite côté serveur avec `Engine.gs` : le site n'envoie jamais de note.
