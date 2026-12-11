# Installation (≈ 15 minutes, gratuit)

## 1. Le classeur Google et le serveur Apps Script

1. Crée un **nouveau** Google Sheet (par ex. « Atelier Tableur — Résultats 2026-2027 »).
   L'ancien classeur (`Résultats - LibreOffice Calc (Test Formatif)`) peut rester tel quel : la nouvelle structure est différente.
2. Dans ce classeur : **Extensions → Apps Script**.
3. Crée trois fichiers de script et colle le contenu correspondant du dossier `plateforme/apps-script/` :
   - `Code.gs`
   - `Exercices.gs` : colle le contenu de `Exercices.exemple.gs` (exercices de démonstration), puis remplace-le par tes vraies épreuves (voir la remarque ci-dessous)
   - `Engine.gs`
4. Dans **Paramètres du projet**, coche « Afficher le fichier manifeste », ouvre `appsscript.json` et remplace son contenu par celui du dépôt.
5. Sélectionne la fonction `initialiserClasseur` puis **Exécuter**. Accepte les autorisations (c'est ton propre script).
   Les onglets sont créés et ton **code professeur** est écrit dans l'onglet `Configuration` (clé `CodeProfesseur`).
6. **Déployer → Nouveau déploiement → Application Web** :
   - Exécuter en tant que : **Moi**
   - Qui a accès : **Tout le monde**
   Copie l'URL qui se termine par `/exec`.

> Chaque fois que tu modifies un fichier `.gs`, fais **Déployer → Gérer les déploiements → Modifier → Nouvelle version**, sinon l'ancienne version reste en ligne.

## 2. Le site (GitHub Pages)

1. Dans `plateforme/js/app/config.js`, remplace `https://script.google.com/macros/s/A_REMPLACER_PAR_VOTRE_ID/exec` par l'URL `/exec` copiée.
2. Vérifie dans `Configuration` → `UrlSite` l'adresse du site (elle apparaît dans les messages envoyés aux élèves).
   Par défaut : `https://ljoinnot.github.io/plateforme-calc/plateforme/`.

## 3. Les élèves

1. Connecte-toi au site avec ton code professeur → **Panneau enseignant**.
2. Colle la liste de la classe (une ligne par élève : `Nom;Prénom;Classe`, ou trois colonnes copiées depuis un tableur) → **Créer les codes**.
3. Copie les messages prêts à l'emploi (un par élève ou tous d'un coup) dans ta messagerie.

## 4. Le jour de l'évaluation sommative

1. Les élèves se connectent et ouvrent « Évaluation sommative » : ils voient un écran d'attente qui se met à jour seul.
2. Au moment convenu, clique **Ouvrir l'épreuve maintenant**. (Facultatif : fermeture automatique à une heure donnée, mot de passe supplémentaire.)
3. Les copies arrivent dans l'onglet `Sommatif`, notées automatiquement. L'élève ne voit qu'un accusé de réception.
4. Quand tu le décides : **Publier les résultats** → chaque élève voit sa note et le corrigé dans « Mes résultats ».

## Remarque sur la confidentialité des corrigés

Le site est public (GitHub Pages gratuit) : **tout ce qui est dans le dépôt est lisible par tous**.
C'est pourquoi le dépôt ne contient que `Exercices.exemple.gs` (exercices de démonstration).
Les **vraies** épreuves et leurs corrigés doivent vivre **uniquement dans l'éditeur Apps Script** (fichier `Exercices.gs`).
Si tu les gardes aussi sur ton ordinateur, nomme le fichier `apps-script/Exercices.gs` : il est ignoré par Git et ne sera jamais publié.
Les énoncés et corrigés du sommatif n'apparaissent jamais dans le site lui-même : ils ne sont envoyés par Apps Script qu'à l'ouverture de l'épreuve, et les formules de référence ne quittent jamais Google.

## Tester en local (facultatif, pour un développeur)

```bash
cd plateforme
node tests/engine.test.js     # moteur de formules
node tests/server.test.js     # serveur Apps Script simulé
node tools/dev-server.js      # site + serveur simulé : http://localhost:8080/?api=/api
```
Après toute modification de `js/engine/calc-engine.js` : `node tools/sync-engine.js` puis recopier `Engine.gs` dans Apps Script.
