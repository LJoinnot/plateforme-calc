# Fiche de passation pour la refonte visuelle (Gemini)

## Ce que tu peux modifier librement
- `plateforme/css/theme.css` : couleurs, polices, arrondis, ombres (variables CSS). **C'est le fichier prévu pour la passe graphique.**
- Les textes affichés dans `plateforme/js/app/vues/*.js` (libellés, phrases), sans changer la logique.
- La mise en forme du classeur Google (couleurs, largeurs, onglets supplémentaires, graphiques dans `Synthèse`).

## À ne pas modifier sans repasser par le développeur
- `plateforme/js/engine/calc-engine.js` et `apps-script/*.gs` (correction et sécurité).
- Les noms d'onglets et l'ordre des colonnes : voir `schema-sheet.md`.
- Le format des échanges : voir `contrat-api.md`.
- `plateforme/vendor/univer/*` (tableur, fichier généré).

## Identifiants DOM utilisés par le code et les tests (ne pas supprimer ni renommer)
`app`, `notifications`, `utilisateur`, `boutonDeconnexion`,
`formConnexion`, `champCode`, `boutonConnexion`, `erreurConnexion`,
`vueAccueil`, `lienSommatif`, `lienResultats`,
`vueLecon`, `demo`, `boutonDemo`, `demoLegende`, `demoTableur`,
`vueExercice`, `consigne`, `listeTaches`, `boutonVerifier`, `boutonIndice`, `boutonRecommencer`, `zoneIndice`, `retourCorrection`, `exerciceTableur`,
`barreFormule`, `zoneNom`, `ligneSaisie`, `zoneTableur`,
`vueSommatif`, `sommatifFerme`, `sommatifOuvert`, `sommatifMotDePasse`, `boutonCommencer`, `sommatifTableur`, `boutonRendre`, `sommatifConfirmation`, `sommatifDejaRendu`,
`vueResultats`, `resultatsSommatif`,
`vueProf`, `profSommatif`, `profEtatEpreuve`, `profChoixEpreuve`, `profFin`, `profMotDePasse`, `boutonOuvrir`, `boutonFermer`, `boutonPublier`, `profEleves`, `profListe`, `profClasse`, `boutonImporter`, `profFiltre`, `boutonMessages`, `profMessages`,
`modaleOk`.

## Classes CSS générées par le code (peuvent être restylées, pas renommées)
`carte`, `bouton` (+ `principal`, `secondaire`, `danger`, `indice`, `lien`, `petit`), `champ`, `pastille-*`,
`etape`, `etape-lecon|entrainement|formatif`, `fait`, `en-cours`, `bilan-ok`, `bilan-ko`, `conseil`, `astuce`,
`tache-ok`, `tache-faux`, `tableur`, `tableur-*`, `modale`, `notification-*`, `ligne-ok`, `ligne-faux`.

## Le tableur
La grille, la barre d'outils et les onglets de feuilles sont dessinés par Univer (canvas) : ils ne se stylent pas en CSS.
Seule la ligne de saisie au-dessus (`.tableur-barre`) est à nous.
