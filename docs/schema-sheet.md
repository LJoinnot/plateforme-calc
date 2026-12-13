# Structure du classeur Google Sheets

> Instructions détaillées pour la mise en page du classeur par Gemini : voir `passation-gemini-sheet.md`.

Un seul classeur pour toute la plateforme : onglets communs (`Élèves`, `Configuration`, `Périodes`, `Journal`) et onglets préfixés par application (`Tableur - …`, plus tard `Word - …` et `CMD - …`), plus `Cartes - …` commun à toutes. Créée par `initialiserClasseur()` (Code.gs). **Ne pas renommer les onglets ni réordonner les colonnes** :
le script lit les colonnes par position. On peut ajouter des colonnes **à droite**, ajouter des onglets,
et mettre en forme librement.

## `Configuration` (Clé | Valeur | Description)

| Clé | Valeurs | Rôle |
|---|---|---|
| `CodeProfesseur` | texte | Code d'accès enseignant (secret) |
| `UrlSite` | URL | Adresse du site, reprise dans les messages aux élèves |
| `SommatifActif` | `S1`… | Épreuve proposée (identifiants définis dans `Exercices.gs`) |
| `EtatSommatif` | `FERME` / `OUVERT` | Ouverture de l'épreuve |
| `FinSommatif` | date-heure | Heure limite (obligatoire pour ouvrir l'épreuve). À cette heure, les copies partent automatiquement ; une copie peut encore arriver pendant 10 minutes (réseau). Fermer l'épreuve à la main met l'heure limite à « maintenant ». |
| `CodeEpreuve` | OUI / NON | OUI (défaut) : pour commencer l'épreuve, l'élève tape le code de 4 caractères affiché dans le panneau enseignant ; il change toutes les 3 minutes (le précédent reste accepté 1 minute) et n'est plus demandé pour une reprise |
| `ResultatsPublies` | ex. `S1:3TTi, S2:*` | Épreuves publiées, classe par classe (`*` = toutes). Réglé depuis le panneau enseignant (Publication des résultats) |
| `PublierResultats` | `NON` / `OUI` | Ancien réglage : `OUI` publie tout. Remis à `NON` dès que tu publies depuis le panneau |
| `PenaliteIndice` | nombre (0.5) | Points retirés quand un indice est débloqué au formatif |
| `EssaisMaxFormatif` | nombre (5) | Essais permis par formatif (0 = illimité) ; le panneau enseignant peut accorder 2 essais de plus à un élève |
| `BoostersActifs` | `OUI` / `NON` | Les entraînements et formatifs réussis rapportent des boosters de cartes |
| `BoostersParJour` | nombre (4) | Boosters gagnés au maximum par élève et par jour |
| `TauxShiny` | nombre (0.025) | Chance qu'une carte tirée soit shiny |
| `PitieBoosters` | nombre (8) | Après ce nombre de boosters sans carte épique, le suivant en contient une |
| `EclatsParCarte` | nombre (10) | Éclats nécessaires pour choisir une carte manquante |

## `Élèves`
`Code` | `Nom` | `Prénom` | `Classe` | `Actif` (`OUI`/`NON` : `NON` désactive le code) | `Créé le` | `Message à envoyer` (texte prêt à copier pour l'élève : prénom, adresse, code)

Un élève peut aussi être tapé à la main (Nom, Prénom, Classe) : le menu **Plateforme › Créer les codes et messages des élèves** lui crée un code et réécrit tous les messages (utile aussi si `UrlSite` change). Pour copier un message sans guillemets : double-cliquer la cellule, Ctrl+A, Ctrl+C.

## `Tableur - Formatif` (une ligne par essai, jamais modifiée)
`Horodatage` | `Code` | `Nom` | `Prénom` | `Classe` | `Exercice` | `Essai` | `Score` | `Max` | `Indice` (`OUI`/`NON`) | `Validé` (`OUI`/`NON`) | `Détail` (JSON : `[{c: cellule ou plage, ok, f: formule ou tâche de mise en forme, v: valeur}]`) | `Id envoi` (anti-doublon)

Score retenu pour un élève et un exercice = **maximum** de la colonne `Score`.

## `Tableur - Sommatif` (une ligne par copie)
`Horodatage` | `Code` | `Nom` | `Prénom` | `Classe` | `Épreuve` | `Score` | `Max` | `Note /20` | `Note /10` | `Début` | `Fin` | `Durée (min)` | `Sorties d'onglet` | `Collages` | `Détail` (JSON, même format) | `Id envoi` | `Remise` (`Élève`, `Automatique (heure limite)`, `Ramassée (dernière sauvegarde)` ou `Hors délai (+N min)`) | `Version` (`A`/`B`) | `Acceptée` (`OUI` quand le professeur accepte une copie « Hors délai » ; sinon elle reste hors de la moyenne du bulletin)

Après l'heure limite + 10 minutes, les élèves qui avaient commencé sans que leur copie arrive (PC éteint, page fermée) sont notés sur leur dernière sauvegarde (onglet Brouillons) : ligne « Ramassée ». Cela se fait automatiquement toutes les 5 minutes (déclencheur `ramasserAuto` installé par `initialiserClasseur`), à l'ouverture du panneau enseignant ou de l'export bulletin, ou par le menu Plateforme › Ramasser les copies. Une modification à la main des onglets Configuration ou Élèves est prise en compte immédiatement (`onEdit` vide le cache).

Pour annuler une copie (élève autorisé à recommencer) : supprimer sa ligne.

## `Tableur - Progression` (leçons vues et entraînements, une ligne par changement d'état)
`Horodatage` | `Code` | `Nom` | `Prénom` | `Classe` | `Activité` (ex. `calc-02-l1`) | `Type` (`lecon`/`entrainement`) | `État` (`vue`/`commence`/`reussi`) | `Score` | `Max` | `Id envoi`

Ne compte pas dans les notes : sert au suivi (qui a vu quoi) et à afficher le parcours de l'élève sur n'importe quel PC.

## `Cartes - Boosters` (cartes à collectionner : un booster par ligne)
`Horodatage` | `Code` | `Nom` | `Prénom` | `Classe` | `Id booster` | `Source` (exercice réussi, `cadeau:…`, `serie:<série>`, `bonus3j:<jour>`) | `Type` (`entrainement`, `parfait`, `formatif`, `premium`, `serie`, `cadeau`, `recompense`) | `Contenu (JSON)` (cartes tirées au moment du gain : `[{"id":"calc-somme","shiny":false}]`) | `État` (`RESERVE`, `FERME`, `OUVERT`) | `Délivré le` | `Ouvert le` | `Id envoi`

Le contenu est tiré par le script au moment du gain : l'élève ne peut pas le changer en rechargeant la page. `RESERVE` = gagné au-delà de la limite du jour (`BoostersParJour`), il passe en `FERME` les jours suivants. Aucun effet sur les notes.

## `Cartes - Événements` (événements de la collection)
`Horodatage` | `Code` | `Carte` | `Événement` (`SHINY` = défi de la carte réussi, `ECHANGE` = carte obtenue avec des éclats) | `Éclats dépensés` | `Id envoi`

La collection d'un élève = cartes des boosters ouverts + échanges ; les doubles donnent des éclats. Catalogue des cartes : `apps-script/noyau/Cartes.gs`.

## `Tableur - Brouillons` (copie de sommatif en cours, une ligne par élève et par épreuve)
`Code` | `Épreuve` | `Réponses (JSON)` | `Mise en forme (JSON)` | `Mis à jour` | `Journal (JSON)` (sorties d'onglet et collages, envoyés à chaque sauvegarde)

Mis à jour toutes les 30 secondes pendant l'épreuve : permet de reprendre après une coupure, même sur un autre PC. Peut être vidé après l'épreuve.

## `Périodes` (Période | Début | Fin)
Créé avec 4 périodes par défaut (P1 à P4) : **adapter les dates au calendrier de l'école**. Utilisé par l'export bulletin.

## `Tableur - Bulletin` (généré, ne pas modifier à la main)
Créé par le menu **Plateforme › Générer l'export bulletin** (ou téléchargé en CSV depuis le panneau enseignant).
Colonnes : `Classe` | `Nom` | `Prénom` | `Code` | pour chaque période : `Pn formatif (%)`, `Pn exercices faits` | pour chaque épreuve : `<titre> (/20)` | `Moyenne sommatif (/20)`.

Règle du formatif d'une période : les formatifs « travaillés » par une classe sont ceux qu'au moins un élève de la classe a envoyés pendant la période ; pour chacun, on prend le meilleur score de l'élève dans la période (0 s'il n'a rien envoyé) ; résultat = somme des meilleurs scores ÷ somme des maximums.

## `Tableur - Synthèse`
Formules `QUERY` (recalculées automatiquement) : meilleur score formatif par élève et par exercice (A2),
liste des copies sommatives (K2). Peut être enrichie (tableaux croisés, graphiques) sans risque.

## `Journal`
Erreurs du serveur (pour le dépannage).


## Tableur - Corrigés (caché, protégé)
Vraies épreuves et corrigés, jamais publiés : `Id` · `Type` (formatif ou sommatif) · `Titre` · `Exercice (JSON)` (même format que `apps-script/Exercices.exemple.gs`) · `Mis à jour`.
Rempli par `importerCorriges` (fichier privé `Import-corriges.gs`). Onglet vide = exemples publics du dépôt (avertissement dans le panneau).

## Tableur - Formatifs comptés
`Période` · `Classe` (vide = toutes) · `Formatifs comptés` (identifiants séparés par des virgules) · `Mis à jour`. Écrit par le panneau enseignant (Export pour le bulletin › Formatifs qui comptent). Sans ligne pour une période et une classe, un formatif compte dès que la moitié des élèves actifs de la classe l'ont envoyé pendant la période (un indice débloqué seul ne compte pas).

## Tableur - Connexions sommatif
Une ligne par tentative : `Horodatage` · `Code` · `Nom` · `Prénom` · `Classe` · `Épreuve` · `Événement` (Début de l'épreuve, Reprise, Code d'épreuve faux, Refusé : autre PC, Changement de PC autorisé, Nouveau PC enregistré ; « (PC sans clé) » si le navigateur ne sait pas créer de clé) · `Poste` (identifiant aléatoire du navigateur, sans donnée personnelle).
Le panneau enseignant en tire : première et dernière connexion, nombre de PC, « PC partagé » (le même navigateur a servi à plusieurs élèves) ou « PC utilisé par lui seul », et les élèves des classes concernées jamais connectés.

## `CMD - Sauvegardes` (module CMD, Cmd.gs : une ligne par élève)

Créé à la première sauvegarde. Colonnes : `Code`, `Nom`, `Prénom`, `Classe`, `Mis à jour`, `Horodatage de la partie` (ms, sert à garder la plus récente), `Taille (caractères)`, puis `Partie 1` à `Partie 8` : la partie AstroCMD en JSON, découpée en morceaux de 45 000 caractères, chacun précédé de `§` (pour que le classeur ne le prenne pas pour une formule). Ne pas modifier à la main : une partie abîmée est ignorée et l'élève repart de celle de son PC.

## `Académie - Profils` (Academie.gs : une ligne par élève)

Créé au premier gain. `Code` · `Nom` · `Prénom` · `Classe` · `Cristaux` · `Crédits` · `Grade` · `Achats (JSON)` (identifiants `theme:…`, `musique:…`) · `Réglages (JSON)` (`theme`, `musique`, `volume` douce/normale/coupee, `grille` sombre/claire) · `Sources des gains (JSON)` (chaque source ne rapporte qu'une fois) · `Mis à jour`. Les réglages du professeur sont dans la propriété du script `academie_reglages_prof`.

## `Équipage - Vaisseaux` (Equipage.gs : une ligne par classe)

Créé à la première énergie gagnée. `Classe` · `Énergie` (total depuis le début) · `Étape` (nom, recalculé depuis l'énergie) · `Semaines (JSON)` (3 dernières semaines : énergie, réussites, shiny, cmd, codes des élèves qui ont aidé, mission finie) · `Journal de bord (JSON)` (30 derniers événements) · `Mis à jour`. Propriétés du script : `eq_j_<code>` (énergie du jour de l'élève, plafond 30) et `eq_meteores` (fin de la pluie de météores par classe, `*` = toutes).
