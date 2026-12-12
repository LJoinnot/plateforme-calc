# Atelier Tableur — prototype

Plateforme gratuite d'apprentissage du tableur (syntaxe LibreOffice Calc en français) :
leçons, démonstrations animées dans un vrai tableur, entraînements (droit à l'erreur, conseils immédiats),
exercices formatifs et évaluations sommatives corrigés par Google Apps Script, résultats dans Google Sheets.

- Installation : [docs/installation.md](docs/installation.md)
- Échanges site ↔ serveur : [docs/contrat-api.md](docs/contrat-api.md)
- Classeur Google : [docs/schema-sheet.md](docs/schema-sheet.md)
- Passe graphique : [docs/passation-gemini.md](docs/passation-gemini.md)

## Organisation

```
index.html            page unique (chargée une fois)
css/base.css          mise en page
css/theme.css         couleurs et polices (passe graphique)
js/engine/            moteur de formules FR, partagé avec Apps Script (aucun corrigé)
js/app/               application : connexion, vues, tableur, échanges serveur
content/              catalogue, leçons, entraînements (avec corrigés, sans enjeu), énoncés formatifs (sans corrigés)
apps-script/          serveur : Code.gs, Exercices.exemple.gs (structure des exercices, sans aucune réponse ; les corrigés sont dans l'onglet caché « Tableur - Corrigés » du classeur), Engine.gs (copie du moteur), Cartes.gs + Boosters.gs (cartes à collectionner), Remediation.gs (remédiation des compétences à revoir), Entrainements.gs (copie automatique)
vendor/univer/        tableur Univer (Apache-2.0), construit par tools/vendor
tests/                tests automatiques (Node.js)
tools/                simulateur Apps Script, serveur local, synchronisation du moteur
```

## Où sont les réponses ?
| Type | Corrigé | Visible par un élève qui fouille le code ? |
|---|---|---|
| Entraînement | `content/calc/*-e*.json` | Oui, et ce n'est pas grave : rien n'est noté |
| Formatif | Onglet caché `Tableur - Corrigés` du classeur (le dépôt n'a que des exemples publics) | Non (pas envoyé au navigateur) |
| Sommatif | Onglet caché `Tableur - Corrigés` du classeur (le dépôt n'a que des exemples publics) | Non : énoncé servi seulement pendant l'épreuve, à un élève qui a tapé le code d'épreuve du moment (il change toutes les 3 minutes) ; corrigé jamais envoyé avant publication |
| Défi de carte | `apps-script/Cartes.gs` | Oui, comme un entraînement : il ne rapporte qu'un effet shiny, jamais de points |

## Contre l'usage du code d'un camarade
- Le code personnel ne sert qu'à se connecter : le navigateur ne garde qu'un jeton de session (lié au PC, valable 2 h après la dernière activité). Le code n'est jamais enregistré sur le PC, et le champ est masqué à la saisie.
- Un élève n'a qu'une session : se connecter avec son code ailleurs coupe la session précédente (l'élève voit pourquoi).
- Déconnexion automatique après 20 minutes sans activité (sauf pendant une épreuve).
- Sommatif lié au PC de départ : le navigateur crée une clé non extractable (elle ne peut être ni lue ni copiée) ; chaque sauvegarde et la copie sont signées et vérifiées par le serveur (`apps-script/Crypto.gs`). Avec le code d'un camarade, on peut se connecter, mais pas reprendre ni rendre son épreuve : la tentative apparaît chez le professeur (« Autre PC refusé »), qui peut « Autoriser à changer de PC » en cas de panne.

## Cartes à collectionner (boosters)
Chaque entraînement ou formatif réussi pour la première fois rapporte un booster de cartes (une carte = une notion : théorie, exemple animé, défi). Tout est décidé par Apps Script (`Boosters.gs`) : l'entraînement est recorrigé côté serveur avant de rapporter un booster (`entrainement.valider`), le contenu est tiré au moment du gain et enregistré dans l'onglet `Cartes - Boosters`, les cartes shiny et les échanges dans l'onglet `Cartes - Événements`. Catalogue : `apps-script/Cartes.gs` (champ `app` : `calc`, `word` ou `commun`, pour la future partie Word). Réglages dans l'onglet `Configuration` (`BoostersActifs`, `BoostersParJour`, `TauxShiny`, `PitieBoosters`, `EclatsParCarte`) ; interrupteur et cadeau à la classe dans le panneau enseignant. Aucun effet sur les notes.

**Remédiation et données variables.** Les entraînements tirent de nouveaux nombres à chaque essai (bouton « Nouvelles données ») ; le serveur recorrige sur la même grille grâce à la graine. Quand une compétence est à revoir (moins de 50 % au meilleur essai des formatifs), `Remediation.gs` propose à l'élève 1 ou 2 entraînements ciblés et les cartes de la compétence (accueil, résultats, sous la correction du formatif) ; une fois ces entraînements refaits, il gagne un booster de révision. Le professeur suit l'avancement dans « Suivi par compétence ».

L'ancien quiz théorique (base de départ) est conservé dans [ancien-quiz/](ancien-quiz/).

## ASTRO CMD

Copie d'[AstroCMD](https://github.com/LJoinnot/AstroCMD) (commit bb9205f, 11/12/2026) dans [cmd/](cmd/), en vue de regrouper toutes les plateformes sur un seul site avec un seul login. Le dépôt AstroCMD reste la version utilisée en classe pour l'instant.
