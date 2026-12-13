# Passation à Gemini : le classeur unique de la plateforme

Un seul Google Sheet pour toute la plateforme. Il contient des onglets communs (`Élèves`, `Configuration`,
`Périodes`, `Journal`) et des onglets préfixés par application : `Tableur - …` aujourd'hui, `Word - …` et
`CMD - …` plus tard, et `Cartes - …` pour les cartes à collectionner, communes à toutes les applications.
Le site écrit et lit ce classeur par le script `apps-script/Plateforme-tout-en-un.gs`. Le détail des colonnes
est dans `schema-sheet.md`.

Le jeu CMD (dossier `modules/cmd/`) garde pour l'instant son propre script et son propre classeur, pour ne pas
perturber les élèves. Il rejoindra ce classeur plus tard (voir la section 4).

## 1. À faire soi-même avant Gemini (une seule fois)

Gemini ne peut ni coller ni déployer le script : ces étapes sont manuelles.

1. Créer un Google Sheet vide, nommé par exemple « Plateforme — 2026-2027 ». Dans Fichier › Paramètres : langue Français (Belgique), fuseau horaire Bruxelles.
2. Extensions › Apps Script : remplacer le contenu de `Code.gs` par tout `apps-script/Plateforme-tout-en-un.gs`, enregistrer.
3. Choisir la fonction `initialiserClasseur`, cliquer sur Exécuter et accepter les autorisations. Elle crée tous les onglets et leurs en-têtes, le code professeur (onglet `Configuration`), 4 périodes par défaut et le déclencheur qui ramasse les copies après l'heure limite.
4. Déployer › Nouveau déploiement › Application Web. Exécuter en tant que « Moi », accès « Tout le monde ». Copier l'URL qui finit par `/exec` et l'envoyer au développeur (elle va dans `noyau/js/config.js`).
5. Recharger le classeur : le menu **Plateforme** apparaît.
   **Élèves** : le plus simple est le panneau enseignant du site (coller la liste Nom;Prénom;Classe, « Créer les codes »). On peut aussi taper les élèves directement dans l'onglet `Élèves` (Nom, Prénom, Classe, sans code), puis menu Plateforme › Créer les codes et messages des élèves. Dans les deux cas, la colonne G « Message à envoyer » contient le message prêt à copier pour chaque élève (double-cliquer la cellule, Ctrl+A, Ctrl+C, pour copier sans guillemets).
6. Ouvrir Gemini dans le classeur et coller le prompt de la section 2. S'il est trop long pour Gemini, le coller en deux fois : les sections 1 à 4, puis les sections 5 à 7 (en recollant la section 1, les règles).

Si l'ancien classeur du tableur existe déjà avec des onglets sans préfixe (`Formatif`, `Sommatif`…), le plus
simple est d'en créer un nouveau : aucune donnée réelle n'y a encore été enregistrée.

## 2. Le prompt à coller dans Gemini

Le même texte est disponible seul dans `docs/prompt-gemini-sheet.md`.

````text
Tu es mon assistant dans Google Sheets. Ce classeur est le classeur UNIQUE de ma plateforme scolaire (site pour mes élèves, hébergé sur GitHub Pages). Un script Apps Script, déjà installé, y écrit et y lit les données : les noms d'onglets et l'ordre des colonnes sont donc fixés par le script. Ta mission est de rendre ce classeur clair, lisible et agréable à utiliser, et d'ajouter un tableau de bord. Tu ne dois rien casser.

Réponds et écris tout en français. Le classeur est réglé en Français (Belgique), fuseau Bruxelles : dans les formules, le séparateur d'arguments est le point-virgule ; les noms de fonctions anglais (FILTER, COUNTIFS…) sont acceptés. Les noms d'onglets contenant des espaces s'écrivent entre apostrophes dans les formules, par exemple 'Tableur - Formatif'!B2:B.

## 1. Règles impératives

1. Ne renomme, ne supprime et ne recrée aucun onglet existant.
2. Dans les onglets existants, ne déplace, ne supprime et n'insère aucune colonne, et ne trie rien « en place ». Tu peux seulement ajouter des colonnes à droite de la dernière colonne utilisée.
3. Ne modifie aucune valeur dans les onglets écrits par le site : 'Tableur - Formatif', 'Tableur - Sommatif', 'Tableur - Progression', 'Tableur - Brouillons', 'Cartes - Boosters', 'Cartes - Événements', 'Tableur - Connexions sommatif', 'Tableur - Corrigés', 'Journal'. Ce sont des journaux (une ligne par envoi).
4. Laisse la ligne 1 (en-têtes) en place partout. Tu peux la mettre en forme et la figer.
5. Tes formules vont uniquement dans un nouvel onglet « Tableau de bord » ou dans 'Tableur - Synthèse'.
6. N'affiche jamais la valeur de la clé CodeProfesseur (onglet Configuration) ailleurs que dans Configuration.
7. Ne modifie pas le script Apps Script et n'en ajoute aucun.
8. Ne crée PAS encore d'onglets « Word - … » ni « CMD - … » (voir la section 6, pour information).

## 2. Les onglets et leurs colonnes (dans l'ordre, A, B, C…)

Onglets communs à toute la plateforme :
- Configuration : Clé · Valeur · Description (réglages, modifiés depuis le panneau enseignant du site).
- Élèves : Code · Nom · Prénom · Classe · Actif · Créé le · Message à envoyer. Un seul code par élève pour toutes les applications. La colonne G contient, pour chaque élève, le message prêt à copier (prénom, adresse du site, code) ; elle est écrite par le script.
- Périodes : Période · Début · Fin (P1 à P4, dates à adapter par moi).
- Journal : Horodatage · Action · Code · Message (erreurs techniques).

Application Tableur (préfixe « Tableur - ») :
- Tableur - Formatif : Horodatage · Code · Nom · Prénom · Classe · Exercice · Essai · Score · Max · Indice · Validé · Détail · Id envoi (une ligne par essai).
- Tableur - Sommatif : Horodatage · Code · Nom · Prénom · Classe · Épreuve · Score · Max · Note /20 · Note /10 · Début · Fin · Durée (min) · Sorties d'onglet · Collages · Détail · Id envoi · Remise · Version · Acceptée (une ligne par copie ; Remise = « Élève », « Automatique (heure limite) », « Ramassée (dernière sauvegarde) » ou « Hors délai (+N min) » ; Version = A ou B ; Acceptée = OUI quand le professeur accepte une copie hors délai, sinon vide : une copie hors délai non acceptée ne compte pas dans la moyenne).
- Tableur - Progression : Horodatage · Code · Nom · Prénom · Classe · Activité · Type · État · Score · Max · Id envoi (leçons vues et entraînements ; État = vue, commence ou reussi).
- Tableur - Brouillons : Code · Épreuve · Réponses (JSON) · Mise en forme (JSON) · Mis à jour · Journal (JSON) (sauvegarde des copies en cours).
- Tableur - Bulletin : Classe · Nom · Prénom · Code · puis pour chaque période « Pn formatif (%) » et « Pn exercices faits » · puis une colonne « (/20) » par épreuve · Moyenne sommatif (/20). Cet onglet est régénéré par le menu Plateforme › Générer l'export bulletin : ne recalcule pas ces valeurs avec des formules.
- Tableur - Synthèse : deux formules QUERY en A2 et K2 (meilleur score formatif par élève et par exercice ; liste des copies).

Cartes à collectionner (commun à toutes les applications, préfixe « Cartes - », aucun effet sur les notes) :
- Cartes - Boosters : Horodatage · Code · Nom · Prénom · Classe · Id booster · Source · Type · Contenu (JSON) · État · Délivré le · Ouvert le · Id envoi (État = RESERVE, FERME ou OUVERT).
- Cartes - Événements : Horodatage · Code · Carte · Événement · Éclats dépensés · Id envoi (Événement = SHINY ou ECHANGE).
- Tableur - Connexions sommatif : Horodatage · Code · Nom · Prénom · Classe · Épreuve · Événement · Poste (A au format date-heure ; « Code d'épreuve faux » sur fond #FDE2E1).
- Tableur - Formatifs comptés : Période · Classe · Formatifs comptés · Mis à jour (écrit par le panneau enseignant : formatifs qui comptent pour le bulletin d'une période ; Classe vide = toutes les classes ; aucune ligne = règle automatique, un formatif compte quand la moitié de la classe l'a envoyé).
- Tableur - Corrigés : NE PAS TOUCHER, NE PAS AFFICHER. Onglet caché et protégé qui contient les corrigés des épreuves.

Identifiants des exercices du tableur : calc-01-f1… (formatifs, lettre f), calc-02-e1… (entraînements, lettre e), calc-02-l1… (leçons, lettre l), S1, S2 (sommatifs).

## 3. Ordre et couleurs des onglets

Range les onglets dans cet ordre, par groupes :
1. Tableau de bord (que tu vas créer), Élèves, Configuration, Périodes : couleur d'onglet vert foncé #1F6F43.
2. Tableur - Bulletin, Tableur - Formatif, Tableur - Sommatif, Tableur - Progression, Tableur - Synthèse : bleu #3A6EA5.
3. Cartes - Boosters, Cartes - Événements : violet #7B4FB0.
4. Tableur - Brouillons et Journal : gris clair #BBBBBB, placés en dernier et masqués (clic droit › Masquer la feuille).

## 4. Mise en forme (sans toucher aux valeurs)

Partout : ligne 1 figée, en gras, fond #1F6F43, texte blanc, hauteur 28 px, retour à la ligne ; police Arial 10 ; filtre sur la ligne 1.

- Élèves : largeurs A 110 px, B et C 160 px, D 80 px, G 380 px avec retour à la ligne et alignement en haut. Colonne Actif : validation par liste OUI,NON ; mise en forme conditionnelle : NON sur fond #EEEEEE, texte gris (sur toute la ligne). Ne modifie pas le texte de la colonne G.
- Configuration : colonne A en gras, colonne C en gris, retour à la ligne. Protège la ligne de la clé CodeProfesseur en mode « avertissement ».
- Périodes : B et C au format date jj/mm/aaaa, validation « date valide ».
- Tableur - Formatif : A au format jj/mm/aaaa hh:mm ; H et I au format 0,0 ; colonne K (Validé) : OUI fond #D9F2D0, NON fond #FAD4D4 ; colonne L (Détail) largeur 80 px sans retour à la ligne ; colonne M masquée.
- Tableur - Sommatif : A, K, L au format date-heure ; I et J au format 0,0 ; colonne I (Note /20) : moins de 10 fond #FAD4D4, 10 ou plus fond #D9F2D0 ; colonnes N et O : fond #FFE3B3 si la valeur dépasse 2 ; colonnes P et Q masquées ; colonne R (Remise) : fond #FFE3B3 si le texte commence par « Hors délai », fond #EEEEEE s'il commence par « Ramassée » ; colonne S centrée.
- Tableur - Progression : A au format date-heure ; colonne H : reussi fond #D9F2D0, vue fond #DEE6EF, commence fond #FFF5CE ; colonne K masquée.
- Tableur - Bulletin : colonnes « formatif (%) » au format 0,0" %" avec moins de 50 fond #FAD4D4, de 50 à 70 fond #FFF5CE, 70 ou plus fond #D9F2D0 ; colonnes « (/20) » et « Moyenne sommatif (/20) » au format 0,0 avec moins de 10 fond #FAD4D4 et 10 ou plus fond #D9F2D0 ; bordures fines ; impression en paysage, ajustée à la largeur, ligne 1 répétée. Les règles doivent porter sur des colonnes entières, parce que l'onglet est régénéré.
- Cartes - Boosters : A, K, L au format date-heure ; colonne I largeur 120 px sans retour à la ligne ; colonne J : OUVERT fond #D9F2D0, FERME fond #FFF5CE, RESERVE fond #EEEEEE ; colonne M masquée.
- Cartes - Événements : A au format date-heure ; colonne D : SHINY fond #FFF1C2, ECHANGE fond #DEE6EF ; colonne F masquée.

## 5. Nouvel onglet « Tableau de bord » (formules seulement, placé en premier)

En B1, une liste déroulante pour choisir la classe, alimentée par les classes de l'onglet Élèves (colonne D, valeurs uniques). Puis, pour la classe choisie :
1. Effectifs : nombre d'élèves actifs ; nombre de copies reçues pour l'épreuve active (la clé SommatifActif de Configuration donne l'épreuve).
2. Avancement des formatifs : un tableau avec une ligne par exercice formatif (identifiants contenant « -f », dans l'ordre), et deux colonnes : « Commencé » (élèves distincts de la classe ayant au moins un essai) et « Réussi » (élèves distincts avec Validé = OUI). Exemple de formule : =COUNTUNIQUE(IFERROR(FILTER('Tableur - Formatif'!B2:B;'Tableur - Formatif'!E2:E=$B$1;'Tableur - Formatif'!F2:F=A5;'Tableur - Formatif'!K2:K="OUI"))). Ajoute un graphique en barres groupées « Commencé / Réussi » par exercice, titré « Avancement des formatifs ».
3. Notes du sommatif actif : moyenne de la classe, nombre de notes sous 10, et un histogramme des notes /20 par tranches de 2 points.
4. Leçons : pour chaque leçon (identifiants contenant « -l »), nombre d'élèves de la classe qui l'ont vue (Type lecon, État vue, dans 'Tableur - Progression').
5. Cartes à collectionner : boosters gagnés par la classe ces 7 derniers jours, nombre d'élèves de la classe qui ont au moins un booster, nombre de cartes devenues shiny.
Mets chaque bloc sous un titre clair, avec une mise en page aérée. Toutes les formules doivent afficher 0 ou un tiret quand il n'y a pas encore de données (pas de #N/A ni de #REF!).

## 6. Pour information : la structure cible (ne rien créer maintenant)

Ce classeur deviendra le seul classeur de toute la plateforme. Plus tard viendront des onglets « Word - Formatif », « Word - Sommatif », « Word - Progression »… pour le traitement de texte, et « CMD - … » pour le jeu de ligne de commande, avec les mêmes onglets communs (Élèves avec un seul code par élève, Configuration, Périodes, Journal) et les mêmes « Cartes - … ». Organise donc le Tableau de bord et les couleurs pour qu'on puisse ajouter ces groupes sans tout refaire : un bloc par application, et un groupe de couleur par application (Word en bleu marine #2B4C7E, CMD en noir #333333 le moment venu).

## 7. Pour finir

Fais un récapitulatif : ce que tu as fait onglet par onglet, ce que tu n'as pas pu faire, et toute action que je dois faire à la main.
````

## 3. Après Gemini : vérifications rapides

- Les noms d'onglets sont inchangés et les colonnes sont au même endroit (comparer avec `schema-sheet.md`).
- Le menu Plateforme › Générer l'export bulletin fonctionne et garde la mise en forme.
- Une connexion d'essai depuis le site (code professeur) affiche bien le panneau enseignant.

## 4. Structure cible : un classeur pour tout (Tableur, Word, CMD)

| Groupe | Onglets | État |
|---|---|---|
| Commun | `Tableau de bord`, `Élèves`, `Configuration`, `Périodes`, `Journal` | En place (le tableau de bord est fait par Gemini) |
| Tableur | `Tableur - Formatif`, `Tableur - Sommatif`, `Tableur - Progression`, `Tableur - Brouillons`, `Tableur - Bulletin`, `Tableur - Synthèse` | En place |
| Cartes | `Cartes - Boosters`, `Cartes - Événements` | En place, communes à toutes les applications (la colonne `Source` dit d'où vient le booster : `calc-…`, plus tard `word-…`, `cmd-…`) |
| Word | `Word - Formatif`, `Word - Sommatif`, `Word - Progression`, `Word - Brouillons` | À venir, mêmes colonnes que le tableur |
| CMD | `CMD - Progression`, `CMD - Diplômes` | À venir |

Principes :
- **Un seul code par élève** pour toutes les applications : l'onglet `Élèves` est la seule liste. Le CMD, qui identifie aujourd'hui les élèves par prénom et nom, passera au même code au moment de la fusion.
- **Une seule URL `/exec`** : un seul script, une action par application (`formatif.soumettre` pour le tableur, plus tard des actions préfixées pour Word et le CMD).
- **Configuration commune** : les clés propres à une application seront préfixées (`Word…`, `Cmd…`) ; les clés actuelles restent valables pour le tableur.
- **Bulletin** : un onglet `… - Bulletin` par application, puis un export commun si tu en as besoin.
- **Fusion du CMD** (plus tard, hors période de cours) : ajouter les onglets `CMD - …` au script, changer l'URL du webhook dans `cmd/index.html`, puis arrêter l'ancien classeur du CMD. Rien ne change avant.

## 5. Ce que Gemini ne doit pas faire

- Modifier le script, ou ajouter un script qui écrit dans les onglets `Tableur - …` ou `Cartes - …`.
- Renommer ou réordonner des onglets ou des colonnes, ou trier « en place » un onglet journal (utiliser un filtre).
- Partager le classeur avec les élèves : seul le site, par le script, y écrit.
