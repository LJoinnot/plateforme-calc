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
   Un déclencheur est aussi installé : toutes les 5 minutes, il ramasse les copies manquantes après l'heure limite, même si tu n'ouvres pas le panneau (Google demande pour cela l'autorisation « exécuter quand vous n'êtes pas présent »).
5. **Déployer → Nouveau déploiement** → type **Application Web** :
   - Exécuter en tant que : **Moi**
   - Qui a accès : **Tout le monde**
   Copie l'URL qui se termine par `/exec`.

6. **Tes vraies épreuves (corrigés privés).** Elles ne sont jamais dans le dépôt GitHub : elles vivent dans l'onglet caché `Tableur - Corrigés` (une ligne par exercice : Id, Type `formatif` ou `sommatif`, Titre, Exercice en JSON). Pour les y mettre : ajoute dans Apps Script un fichier `Import-corriges` (reçu en privé, jamais publié), exécute `importerMesCorriges`, puis supprime ce fichier. Tant que l'onglet est vide, les exemples publics du dépôt sont utilisés et le panneau enseignant affiche un avertissement.
   Recoller `Plateforme-tout-en-un.gs` lors d'une mise à jour ne touche pas à cet onglet.
   Module HTML et CSS : même principe avec l'onglet caché `Web - Corrigés` et le fichier privé `Import-corriges-web` (fonction `importerMesCorrigesWeb`). Ses résultats vont dans `Web - Formatif` et `Web - Progression`.
   Modules Le matériel et Logiciels et systèmes (ouverts aux élèves le 13/12) : onglets cachés `Matériel - Corrigés` et `Logiciels - Corrigés`, fichier privé `Import-corriges-theorie` (fonction `importerMesCorrigesTheorie`, généré par `node tools/corriges-theorie.js <source privée>`). Résultats dans `Matériel - …` et `Logiciels - …` (Formatif, Progression, Sommatif, Brouillons, Connexions sommatif).
   Modules Utiliser le clavier et Traitement de texte (masqués aux élèves pour l'instant) : onglets cachés `Clavier - Corrigés` et `Texte - Corrigés`, fichier privé `Import-corriges-clavier-texte` (fonction `importerMesCorrigesClavierTexte`, généré par `node tools/corriges-theorie.js <theorie-formatifs.json> <clavier-texte-formatifs.json>`). Résultats dans `Clavier - …` et `Texte - …` (mêmes onglets). Après recollage du script : Initialiser/réparer crée ces onglets.

> Chaque fois que tu modifies le script, fais **Déployer → Gérer les déploiements → ✏️ → Version : Nouvelle version**, sinon l'ancienne version reste en ligne.

## 2. Le site (GitHub Pages)

1. **Envoie-moi simplement l'URL `/exec`** et je fais ce réglage. Ou bien, toi-même : dans `noyau/js/config.js`, remplace `https://script.google.com/macros/s/A_REMPLACER_PAR_VOTRE_ID/exec` par l'URL `/exec` copiée.
2. Vérifie dans `Configuration` → `UrlSite` l'adresse du site (elle apparaît dans les messages envoyés aux élèves).
   Par défaut : `https://ljoinnot.github.io/plateforme-info/`.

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
3. Au moment convenu, indique l'**heure limite** (boutons « Dans 50 min » / « Dans 1 h 40 », ou une heure précise) puis clique **Ouvrir l'épreuve maintenant**. L'heure limite est obligatoire. Les élèves voient un compte à rebours (alerte à 5 minutes et à 1 minute) ; à l'heure dite, leur copie part **automatiquement**. Tu peux repousser la fin de 5 minutes avec « +5 min ». (Facultatif : mot de passe supplémentaire.)
4. Pendant l'épreuve, « Suivi de l'épreuve » (mis à jour toutes les 30 s) liste les élèves en cours et signale ceux qui n'ont plus sauvegardé depuis 5 minutes (PC ou connexion à vérifier). Les copies arrivent dans l'onglet `Tableur - Sommatif`, notées automatiquement, avec leur mode de remise ; l'élève ne voit qu'un accusé de réception. 10 minutes après l'heure limite, les copies qui ne sont pas arrivées sont notées sur la dernière sauvegarde (« Ramassée »), automatiquement dans les 5 minutes qui suivent. À l'heure limite, les copies partent en s'étalant sur 15 secondes pour ne pas saturer le classeur. Une copie arrivée plus tard est gardée mais marquée « Hors délai ». Le bouton « Autoriser à recommencer » retire la copie d'un élève (absence justifiée, incident).
5. Quand tu le décides : **Publier les résultats** → chaque élève voit sa note et le corrigé dans « Mes résultats ».

## 5. Avant le premier vrai sommatif : test de charge (≈ 2 minutes, hors des heures de cours)

Le plus simple : ouvrir https://ljoinnot.github.io/plateforme-info/outils/test-charge.html, taper le code professeur et cliquer sur « Lancer le test ». Même test en ligne de commande : `node tools/test-charge.js --url "<URL /exec>" --prof "<code enseignant>" --eleves 30` simule 30 élèves qui rendent leur copie au même moment, affiche les temps de réponse, puis efface tout ce qu'il a créé (classe `TEST-CHARGE`).

## 6. Fin d'année : données personnelles

Menu **Plateforme › Purger l'année scolaire** (après Fichier › Créer une copie si tu dois archiver) : vide Élèves, Formatif, Sommatif, Progression, Brouillons, Bulletin et Journal. La page « Données personnelles » du site (lien en bas de page) explique aux élèves ce qui est enregistré.

## Remarque sur la confidentialité des corrigés

Le site est public (GitHub Pages gratuit) : **tout ce qui est dans le dépôt est lisible par tous**.
C'est pourquoi le dépôt ne contient **aucune réponse** : `Exercices.exemple.gs` ne garde que la structure des exercices (grille, cellules, points), sans formule de référence, sans indice et sans critère de mise en forme. Les tests ne contiennent pas non plus de réponse en clair.
Les vrais exercices (formatifs et sommatifs) et leurs corrigés vivent **uniquement dans l'onglet caché « Tableur - Corrigés »** du classeur, rempli par le fichier privé `Import-corriges.gs` (à exécuter une fois dans Apps Script, puis à supprimer). Tant que cet onglet est vide, le serveur refuse de corriger.
Pour un développeur : `node tools/corriges.js <Import-corriges.gs> <exemples-tests.json>` régénère `Exercices.exemple.gs` (public, sans réponses) et `apps-script/tableur/Exercices.gs` (privé, ignoré par Git), utilisé par les tests et le mode démo local. En ligne, le mode démo (`?demo`) montre les exercices mais ne peut pas les corriger.
Les énoncés et corrigés du sommatif n'apparaissent jamais dans le site lui-même : ils ne sont envoyés par Apps Script qu'à l'ouverture de l'épreuve, et les formules de référence ne quittent jamais Google.

## Tester en local (facultatif, pour un développeur)

```bash
cd plateforme-info
node tests/engine.test.js     # moteur de formules
node tests/server.test.js     # serveur Apps Script simulé
node tools/dev-server.js      # site + serveur simulé : http://localhost:8080/?api=/api
```
Après toute modification de `modules/tableur/js/moteur/calc-engine.js` : `node tools/sync-engine.js` puis recopier `Engine.gs` dans Apps Script.

Après toute modification d'un entraînement (`modules/tableur/contenu/*-e*.json`) ou des cartes (`apps-script/noyau/Cartes.gs`) : `node tools/sync-engine.js` (régénère `Entrainements.gs` et `Plateforme-tout-en-un.gs`) puis recoller le fichier tout-en-un dans Apps Script. Une installation existante se met à jour en recollant ce fichier puis en relançant `initialiserClasseur` : les onglets `Cartes - Boosters` et `Cartes - Événements` et les réglages des boosters sont ajoutés sans toucher aux données.
