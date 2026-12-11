# Installation (≈ 15 minutes, gratuit)

## 0. Sans rien installer : le mode démonstration

Tant que l'URL Apps Script n'est pas renseignée, le site fonctionne en **mode démonstration** :
le vrai code du serveur tourne dans le navigateur, la correction automatique est identique,
mais les résultats restent sur l'ordinateur utilisé. Codes d'essai : `DEMO-ELV1`, `DEMO-ELV2` (élèves), `DEMO-PROF-2026` (professeur).

## 1. Le classeur Google et le serveur Apps Script (≈ 10 minutes)

1. Crée un **nouveau** Google Sheet (par ex. « Atelier Tableur — Résultats 2026-2027 »).
2. Dans ce classeur : **Extensions → Apps Script**.
3. Efface le contenu de `Code.gs` et colle **tout** le fichier [`apps-script/Plateforme-tout-en-un.gs`](../apps-script/Plateforme-tout-en-un.gs) (un seul copier-coller). Enregistre (icône disquette).
4. Dans la liste des fonctions en haut, choisis `initialiserClasseur` puis **Exécuter**. Accepte les autorisations (c'est ton propre script ; Google affiche un avertissement « application non validée » : *Paramètres avancés → Accéder au projet*).
   Les onglets sont créés et ton **code professeur** est écrit dans l'onglet `Configuration` (clé `CodeProfesseur`).
5. **Déployer → Nouveau déploiement** → type **Application Web** :
   - Exécuter en tant que : **Moi**
   - Qui a accès : **Tout le monde**
   Copie l'URL qui se termine par `/exec`.

> Chaque fois que tu modifies le script, fais **Déployer → Gérer les déploiements → ✏️ → Version : Nouvelle version**, sinon l'ancienne version reste en ligne.

## 2. Le site (GitHub Pages)

1. **Envoie-moi simplement l'URL `/exec`** et je fais ce réglage. Ou bien, toi-même : dans `js/app/config.js`, remplace `https://script.google.com/macros/s/A_REMPLACER_PAR_VOTRE_ID/exec` par l'URL `/exec` copiée.
2. Vérifie dans `Configuration` → `UrlSite` l'adresse du site (elle apparaît dans les messages envoyés aux élèves).
   Par défaut : `https://ljoinnot.github.io/plateforme-calc/`.

## 3. Les élèves

1. Connecte-toi au site avec ton code professeur → **Panneau enseignant**.
2. Colle la liste de la classe (une ligne par élève : `Nom;Prénom;Classe`, ou trois colonnes copiées depuis un tableur) → **Créer les codes**.
3. Copie les messages prêts à l'emploi (un par élève ou tous d'un coup) dans ta messagerie.

## 3 bis. Périodes, bulletin et mise en page du classeur

- Dans l'onglet `Périodes` du classeur, adapte les dates des périodes P1 à P4 au calendrier de l'école.
- Export bulletin : **Panneau enseignant › Export pour le bulletin** (CSV pour Calc ou Excel), ou dans le classeur, menu **Plateforme › Générer l'export bulletin**.
- Pour la mise en page du classeur par Gemini, donne-lui le fichier `docs/passation-gemini-sheet.md`.

## 4. Le jour de l'évaluation sommative

1. Avant : le **Panneau enseignant** montre, dans « Préparation de la classe », combien d'élèves ont commencé et réussi chaque formatif qui prépare l'épreuve, et quelles cellules du sommatif reposent sur chacun. Chaque tâche d'un sommatif indique son formatif avec `formatif: "calc-01-f3"` dans `Exercices.gs` (et la liste `preparation`).
2. Les élèves se connectent et ouvrent « Évaluation sommative » : ils voient un écran d'attente qui se met à jour seul et la liste des formatifs à terminer pour se préparer.
3. Au moment convenu, clique **Ouvrir l'épreuve maintenant**. (Facultatif : fermeture automatique à une heure donnée, mot de passe supplémentaire.)
4. Les copies arrivent dans l'onglet `Sommatif`, notées automatiquement. L'élève ne voit qu'un accusé de réception.
5. Quand tu le décides : **Publier les résultats** → chaque élève voit sa note et le corrigé dans « Mes résultats ».

## Remarque sur la confidentialité des corrigés

Le site est public (GitHub Pages gratuit) : **tout ce qui est dans le dépôt est lisible par tous**.
C'est pourquoi le dépôt ne contient que `Exercices.exemple.gs` (exercices de démonstration).
Les **vraies** épreuves et leurs corrigés doivent vivre **uniquement dans l'éditeur Apps Script** (fichier `Exercices.gs`).
Si tu les gardes aussi sur ton ordinateur, nomme le fichier `apps-script/Exercices.gs` : il est ignoré par Git et ne sera jamais publié.
Les énoncés et corrigés du sommatif n'apparaissent jamais dans le site lui-même : ils ne sont envoyés par Apps Script qu'à l'ouverture de l'épreuve, et les formules de référence ne quittent jamais Google.

## Tester en local (facultatif, pour un développeur)

```bash
cd plateforme-calc
node tests/engine.test.js     # moteur de formules
node tests/server.test.js     # serveur Apps Script simulé
node tools/dev-server.js      # site + serveur simulé : http://localhost:8080/?api=/api
```
Après toute modification de `js/engine/calc-engine.js` : `node tools/sync-engine.js` puis recopier `Engine.gs` dans Apps Script.
