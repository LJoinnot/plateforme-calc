# Audit du réalisme (comparaison avec LibreOffice Calc) — 11/12/2026

| Élément de Calc | Avant | Maintenant |
|---|---|---|
| Barre de titre « fichier.ods » | absente | ✔ |
| Barre de menus (Fichier … Aide) | absente | ✔ (Annuler, Rétablir, Insertion › Fonction, Aide actifs ; le reste grisé « non disponible dans cet exercice ») |
| Ordre barre d'outils → ligne de saisie → grille | ligne de saisie au-dessus des outils | ✔ ordre de Calc |
| Zone de nom, ƒx, Σ, = | ƒx décoratif | ✔ ƒx ouvre l'Assistant Fonctions (Ctrl+F2) |
| Assistant Fonctions | absent | ✔ catégories, recherche, syntaxe, description, exemple, « Insérer » |
| Suggestions pendant la frappe | anglaises (SUM…) dans la cellule, aucune dans la ligne de saisie | ✔ françaises dans la cellule et dans la ligne de saisie |
| Infobulle de syntaxe (SOMME(Nombre 1; Nombre 2; …)) | absente | ✔ |
| F2 / double-clic sur une formule | édition renvoyée vers la ligne de saisie | ✔ édition dans la cellule, en français |
| Codes d'erreur dans la grille | anglais (#NAME?, #VALUE!, #N/A) | ✔ #NOM?, #VALEUR!, #N/D, #NOMBRE! |
| Nombres décimaux | 12.5 | ✔ 12,5 (format Standard français) |
| Police et tailles par défaut | Arial 11, lignes de 24 px | ✔ Liberation Sans 10, lignes de 18 px, colonnes de 85 px |
| Barre d'état (Feuille 1 sur 1, langue, Moyenne ; Somme) | absente | ✔ |
| Onglets de feuilles, poignée de recopie, menu contextuel, annuler/rétablir | ✔ (Univer) | ✔ |

## Limites restantes
- Les valeurs logiques s'affichent TRUE/FALSE dans la grille (VRAI/FAUX dans la ligne de saisie et les corrections). Rare dans les exercices.
- La barre d'outils est celle d'Univer (icônes proches mais pas identiques à Calc) ; certains menus sont grisés.
- Après F2 sur une formule, « Annuler » demande un clic de plus (étape technique de traduction).
- Pas d'ouverture/enregistrement de vrais fichiers .ods (le classeur vit dans l'exercice).
- Premier chargement du tableur ≈ 3 Mo (mis en cache ensuite).
