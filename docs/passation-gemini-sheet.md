# Passation à Gemini : création et mise en page du Google Sheet

Ce document donne à Gemini (ou à toute personne qui prépare le classeur) **tout ce qu'il faut** pour créer le
Google Sheet de la plateforme, le rendre agréable à lire et produire l'export pour le bulletin, **sans casser
le lien avec le site**. Le site écrit et lit ce classeur par l'intermédiaire du script Apps Script
(`apps-script/Plateforme-tout-en-un.gs`).

## 1. Règles impératives (à recopier telles quelles dans la demande à Gemini)

1. **Ne jamais renommer un onglet** existant : `Configuration`, `Élèves`, `Formatif`, `Sommatif`, `Progression`, `Brouillons`, `Périodes`, `Bulletin`, `Boosters`, `Cartes`, `Synthèse`, `Journal`.
2. **Ne jamais déplacer, supprimer ni insérer une colonne** dans ces onglets : le script lit les colonnes par position. On peut seulement **ajouter des colonnes à droite** de la dernière colonne utilisée.
3. **Ne jamais modifier les valeurs** des onglets `Formatif`, `Sommatif`, `Progression`, `Brouillons`, `Boosters`, `Cartes` : ce sont des journaux écrits par le site (une ligne par envoi). Toute analyse se fait dans **d'autres onglets** (formules qui lisent ces journaux).
4. La ligne 1 de chaque onglet contient les en-têtes : la laisser en place (on peut la mettre en forme et la figer).
5. Les formules ajoutées dans le classeur doivent être **dans des onglets nouveaux** (par exemple `Tableau de bord`) ou dans `Synthèse`.
6. Ne jamais afficher la colonne `Code` de l'onglet `Configuration` (code professeur) dans un onglet partagé.

## 2. Création du classeur (une seule fois)

1. Créer un Google Sheet vide, nommé par exemple « Plateforme tableur — 2026-2027 », réglé en **Paramètres › Langue : Français (Belgique)** et **fuseau horaire : Bruxelles**.
2. **Extensions › Apps Script** : coller tout `apps-script/Plateforme-tout-en-un.gs` dans `Code.gs`, enregistrer.
3. Exécuter la fonction `initialiserClasseur` (accepter les autorisations). Elle crée tous les onglets, les en-têtes, le code professeur (onglet `Configuration`) et 4 périodes par défaut.
4. **Déployer › Nouveau déploiement › Application Web** : exécuter en tant que « Moi », accès « Tout le monde ». Copier l'URL `/exec` et l'envoyer au développeur (elle va dans `js/app/config.js`).
5. Recharger le classeur : un menu **Plateforme** apparaît (Générer l'export bulletin, Mettre à jour la synthèse, Initialiser / réparer).

## 3. Description des onglets (colonnes dans l'ordre)

| Onglet | Colonnes (A, B, C…) | Écrit par |
|---|---|---|
| `Configuration` | Clé · Valeur · Description | Professeur (via le panneau) |
| `Élèves` | Code · Nom · Prénom · Classe · Actif · Créé le | Import du panneau enseignant |
| `Formatif` | Horodatage · Code · Nom · Prénom · Classe · Exercice · Essai · Score · Max · Indice · Validé · Détail · Id envoi | Site, à chaque essai |
| `Sommatif` | Horodatage · Code · Nom · Prénom · Classe · Épreuve · Score · Max · Note /20 · Note /10 · Début · Fin · Durée (min) · Sorties d'onglet · Collages · Détail · Id envoi · Remise · Version | Site, à chaque copie rendue (ou ramassée après l'heure limite) |
| `Progression` | Horodatage · Code · Nom · Prénom · Classe · Activité · Type · État · Score · Max · Id envoi | Site (leçons vues, entraînements) |
| `Brouillons` | Code · Épreuve · Réponses (JSON) · Mise en forme (JSON) · Mis à jour | Site, toutes les 30 s pendant un sommatif |
| `Boosters` | Horodatage · Code · Nom · Prénom · Classe · Id booster · Source · Type · Contenu (JSON) · État · Délivré le · Ouvert le · Id envoi | Script, à chaque booster gagné (cartes à collectionner, aucun effet sur les notes) |
| `Cartes` | Horodatage · Code · Carte · Événement · Éclats dépensés · Id envoi | Script (carte devenue shiny, échange d'éclats) |
| `Périodes` | Période · Début · Fin | Professeur (adapter les dates) |
| `Bulletin` | Classe · Nom · Prénom · Code · (Pn formatif (%), Pn exercices faits)… · (<épreuve> (/20))… · Moyenne sommatif (/20) | Menu Plateforme |
| `Synthèse` | Formules QUERY (A2 et K2) | Script, puis libre |
| `Journal` | Horodatage · Action · Code · Message | Script (erreurs) |

Identifiants d'exercices : `calc-01-f1`… (formatifs), `calc-02-e1`… (entraînements), `calc-02-l1`… (leçons), `S1`, `S2` (sommatifs). Les titres lisibles sont dans `content/catalogue.json`.

## 4. Mise en page demandée à Gemini (onglets existants)

Appliquer sans toucher aux valeurs :

- **Toutes les feuilles** : ligne 1 figée, en gras, fond `#1F6F43` (vert foncé), texte blanc, hauteur 28 px, retour à la ligne ; police Arial 10 ; filtre activé sur la ligne 1 (Données › Créer un filtre).
- **Élèves** : largeurs A 110 px, B-C 160 px, D 80 px ; colonne `Actif` avec validation de données (liste `OUI,NON`) et mise en forme conditionnelle : `NON` sur fond gris clair `#EEEEEE`, texte gris.
- **Formatif** : format date-heure `jj/mm/aaaa hh:mm` en A ; H et I au format nombre `0,0` ; MFC sur la colonne K : `OUI` vert clair `#D9F2D0`, `NON` rouge clair `#FAD4D4` ; colonne L (Détail) masquée ou largeur 80 px sans retour à la ligne ; M (Id envoi) masquée.
- **Sommatif** : A, K, L au format date-heure ; I et J au format `0,0` ; MFC sur I (Note /20) : < 10 rouge clair, ≥ 10 vert clair ; N et O (sorties d'onglet, collages) : MFC orange `#FFE3B3` si > 2 ; P et Q masquées ; R (Remise) : MFC orange `#FFE3B3` si le texte commence par « Hors délai », gris clair `#EEEEEE` si « Ramassée » ; S (Version) centrée.
- **Progression** : A au format date-heure ; MFC sur H : `reussi` vert clair, `vue` bleu clair `#DEE6EF`, `commence` jaune clair `#FFF5CE` ; K masquée.
- **Boosters** : A, K, L au format date-heure ; I (Contenu) largeur 120 px sans retour à la ligne ; MFC sur J : `OUVERT` vert clair, `FERME` jaune clair `#FFF5CE`, `RESERVE` gris clair `#EEEEEE` ; M masquée. Couleur d'onglet violette.
- **Cartes** : A au format date-heure ; MFC sur D : `SHINY` doré clair `#FFF1C2`, `ECHANGE` bleu clair `#DEE6EF` ; F masquée. Couleur d'onglet violette.
- **Brouillons** : onglet masqué (clic droit › Masquer la feuille) : il ne sert qu'à la reprise des copies.
- **Périodes** : B et C au format date `jj/mm/aaaa`, validation « date valide ».
- **Journal** : onglet masqué ou placé en dernier.
- **Configuration** : colonne B en gras ; protéger la plage `B2` (code professeur) en avertissement (Données › Protéger les feuilles et les plages).
- **Couleurs des onglets** : Élèves et Bulletin en vert, Formatif/Sommatif en bleu, Configuration/Périodes en gris, Brouillons/Journal en gris clair.

## 5. Onglet à créer : `Tableau de bord` (nouvel onglet, formules seulement)

Placé en premier. Paramètre en `B1` : la classe (liste déroulante alimentée par `=UNIQUE(Élèves!D2:D)`).

1. **Effectifs** : `=COUNTIF(Élèves!D2:D;B1)` élèves ; nombre de copies rendues pour l'épreuve active : `=COUNTIFS(Sommatif!E2:E;B1;Sommatif!F2:F;VLOOKUP("SommatifActif";Configuration!A:B;2;FALSE))`.
2. **Avancement formatif par exercice** (tableau croisé : lignes = Exercice, colonnes = « Commencé », « Réussi ») :
   - Commencé : nombre d'élèves distincts de la classe ayant au moins une ligne pour l'exercice : `=COUNTUNIQUE(FILTER(Formatif!B2:B;Formatif!E2:E=$B$1;Formatif!F2:F=A5))`
   - Réussi : même chose avec `Formatif!K2:K="OUI"`.
3. **Graphique** : barres groupées « Commencé / Réussi » par exercice (axe = exercices dans l'ordre du parcours, titre « Avancement des formatifs »).
4. **Notes du sommatif** : histogramme des notes /20 de la classe pour l'épreuve active (tranches de 2 points).
5. **Suivi des leçons** : nombre d'élèves ayant vu chaque leçon : `=COUNTUNIQUE(FILTER(Progression!B2:B;Progression!E2:E=$B$1;Progression!F2:F=A20;Progression!H2:H="vue"))`.
6. **Cartes à collectionner** (motivation, sans effet sur les notes) : boosters gagnés par la classe cette semaine : `=COUNTIFS(Boosters!E2:E;$B$1;Boosters!A2:A;">="&(TODAY()-7))` ; nombre d'élèves de la classe ayant au moins un booster : `=COUNTUNIQUE(FILTER(Boosters!B2:B;Boosters!E2:E=$B$1))` ; nombre de cartes devenues shiny par un défi : `=COUNTIFS(Cartes!D2:D;"SHINY")`. Le détail par élève (cartes, shiny, boosters non ouverts) est déjà dans le panneau enseignant du site.

> Rappel : dans Google Sheets réglé en français, le séparateur d'arguments est le **point-virgule**. Les noms de fonctions anglais (COUNTIFS, FILTER, VLOOKUP…) sont toujours acceptés.

## 6. Export pour le bulletin

**Source officielle** : l'onglet `Bulletin`, régénéré par le menu **Plateforme › Générer l'export bulletin** (le panneau enseignant du site propose aussi « Télécharger l'export bulletin (CSV) », même contenu, filtrable par classe).

Mise en page demandée à Gemini pour `Bulletin` (à refaire après chaque génération, ou enregistrer une macro) :
- ligne 1 figée, en-têtes en gras sur fond vert foncé, texte blanc ;
- colonnes « formatif (%) » au format `0,0" %"` ; colonnes « (/20) » au format `0,0` ;
- MFC sur les colonnes « (/20) » et « Moyenne sommatif » : < 10 rouge clair `#FAD4D4`, ≥ 10 vert clair `#D9F2D0` ;
- MFC sur les colonnes « formatif (%) » : < 50 rouge clair, entre 50 et 70 jaune clair, ≥ 70 vert clair ;
- tri par Classe puis Nom (déjà fait par le script) ; bordures fines sur tout le tableau ; impression : paysage, ajuster à la largeur, répéter la ligne 1.

Ne pas recréer ce calcul avec des formules : le menu applique exactement la règle décrite dans `schema-sheet.md` (formatifs travaillés par la classe pendant la période, meilleur score de l'élève, 0 si non fait).

## 7. Ce que Gemini ne doit pas faire

- Modifier `Code.gs` / `Plateforme-tout-en-un.gs`, ou ajouter un script qui écrit dans `Formatif`, `Sommatif`, `Progression`, `Brouillons`.
- Trier « en place » les onglets journaux (cela ne casse rien pour le site, mais rend le suivi illisible) : utiliser un filtre ou une vue filtrée.
- Partager le classeur avec les élèves : seul le site (via le script) y écrit.
