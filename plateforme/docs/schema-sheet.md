# Structure du classeur Google Sheets

Créée par `initialiserClasseur()` (Code.gs). **Ne pas renommer les onglets ni réordonner les colonnes** :
le script lit les colonnes par position. On peut ajouter des colonnes **à droite**, ajouter des onglets,
et mettre en forme librement.

## `Configuration` (Clé | Valeur | Description)

| Clé | Valeurs | Rôle |
|---|---|---|
| `CodeProfesseur` | texte | Code d'accès enseignant (secret) |
| `UrlSite` | URL | Adresse du site, reprise dans les messages aux élèves |
| `SommatifActif` | `S1`… | Épreuve proposée (identifiants définis dans `Exercices.gs`) |
| `EtatSommatif` | `FERME` / `OUVERT` | Ouverture de l'épreuve |
| `FinSommatif` | date-heure ou vide | Fermeture automatique |
| `MotDePasseSommatif` | texte ou vide | Mot de passe supplémentaire |
| `PublierResultats` | `NON` / `OUI` | Les élèves voient-ils leur note et le corrigé ? |
| `PenaliteIndice` | nombre (0.5) | Points retirés quand un indice est débloqué au formatif |

## `Élèves`
`Code` | `Nom` | `Prénom` | `Classe` | `Actif` (`OUI`/`NON` : `NON` désactive le code) | `Créé le`

## `Formatif` (une ligne par essai, jamais modifiée)
`Horodatage` | `Code` | `Nom` | `Prénom` | `Classe` | `Exercice` | `Essai` | `Score` | `Max` | `Indice` (`OUI`/`NON`) | `Validé` (`OUI`/`NON`) | `Détail` (JSON : `[{c: cellule, ok, f: formule, v: valeur}]`)

Score retenu pour un élève et un exercice = **maximum** de la colonne `Score`.

## `Sommatif` (une ligne par copie)
`Horodatage` | `Code` | `Nom` | `Prénom` | `Classe` | `Épreuve` | `Score` | `Max` | `Note /20` | `Note /10` | `Début` | `Fin` | `Durée (min)` | `Sorties d'onglet` | `Collages` | `Détail` (JSON, même format)

Pour annuler une copie (élève autorisé à recommencer) : supprimer sa ligne.

## `Synthèse`
Formules `QUERY` (recalculées automatiquement) : meilleur score formatif par élève et par exercice (A2),
liste des copies sommatives (K2). Peut être enrichie (tableaux croisés, graphiques) sans risque.

## `Journal`
Erreurs du serveur (pour le dépannage).
