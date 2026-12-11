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
apps-script/          serveur : Code.gs, Exercices.exemple.gs (démo ; les vrais corrigés restent dans Apps Script), Engine.gs (copie du moteur)
vendor/univer/        tableur Univer (Apache-2.0), construit par tools/vendor
tests/                tests automatiques (Node.js)
tools/                simulateur Apps Script, serveur local, synchronisation du moteur
```

## Où sont les réponses ?
| Type | Corrigé | Visible par un élève qui fouille le code ? |
|---|---|---|
| Entraînement | `content/calc/*-e*.json` | Oui, et ce n'est pas grave : rien n'est noté |
| Formatif | `Exercices.gs` dans Apps Script uniquement (le dépôt n'a qu'un exemple) | Non (pas envoyé au navigateur) |
| Sommatif | `Exercices.gs` dans Apps Script uniquement (le dépôt n'a qu'un exemple) | Non : énoncé servi seulement pendant l'épreuve, corrigé jamais envoyé avant publication |

L'ancien quiz théorique (base de départ) est conservé dans [ancien-quiz/](ancien-quiz/).

## ASTRO CMD

Copie d'[AstroCMD](https://github.com/LJoinnot/AstroCMD) (commit bb9205f, 11/12/2026) dans [cmd/](cmd/), en vue de regrouper toutes les plateformes sur un seul site avec un seul login. Le dépôt AstroCMD reste la version utilisée en classe pour l'instant.
