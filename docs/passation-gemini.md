# Fiche de passation pour la refonte visuelle (Gemini)

## Ce que tu peux modifier librement
- `noyau/css/theme.css` : couleurs, polices, arrondis, ombres (variables CSS). **C'est le fichier prévu pour la passe graphique.**
- Les textes affichés dans `noyau/js/vues/*.js` et `modules/*/js/vues/*.js` (libellés, phrases), sans changer la logique.
- La mise en forme du classeur Google (couleurs, largeurs, onglets supplémentaires, graphiques dans `Tableur - Synthèse`).

## À ne pas modifier sans repasser par le développeur
- `modules/tableur/js/moteur/calc-engine.js` et `apps-script/*/*.gs` (correction et sécurité).
- Les noms d'onglets et l'ordre des colonnes : voir `schema-sheet.md`.
- Le format des échanges : voir `contrat-api.md`.
- `vendor/univer/*` (tableur, fichier généré).

## Identifiants DOM utilisés par le code et les tests (ne pas supprimer ni renommer)
`app`, `notifications`, `utilisateur`, `boutonDeconnexion`,
`formConnexion`, `champCode`, `boutonConnexion`, `erreurConnexion`,
`vueAccueil`, `lienSommatif`, `lienResultats`,
`vueLecon`, `demo`, `boutonDemo`, `demoLegende`, `demoTableur`,
`vueExercice`, `consigne`, `listeTaches`, `boutonVerifier`, `boutonIndice`, `boutonRecommencer`, `zoneIndice`, `retourCorrection`, `exerciceTableur`,
`barreFormule`, `zoneNom`, `ligneSaisie`, `zoneTableur`, `barreMenus`, `barreEtat`, `etatSelection`, `boutonAssistant`, `suggestionsFonctions`, `infobulleSyntaxe`, `assistantFonctions`, `assistantRecherche`, `assistantCategorie`, `assistantListe`, `assistantDetail`, `assistantInserer`,
`vueSommatif`, `sommatifFerme`, `sommatifPreparation`, `sommatifOuvert`, `sommatifCodeEpreuve`, `boutonCommencer`, `sommatifTableur`, `boutonRendre`, `sommatifConfirmation`, `sommatifDejaRendu`,
`vueResultats`, `resultatsSommatif`,
`vueProf`, `profSommatif`, `profCodeEpreuveBloc`, `profCodeAuTableau`, `codeTableau`, `profConnexions`, `profJamaisConnectes`, `profCorrigesExemples`, `profBulletin`, `profClasseBulletin`, `boutonApercuBulletin`, `boutonExportBulletin`, `profApercuBulletin`, `etatEnregistrement`, `attenteEnvoi`, `attenteCopie`, `sommatifEnFile`, `etatSauvegarde`, `barreOutils`, `outilGras`, `outilBordures`, `outilMfc`, `dialogueMfc`, `dialogueFormat`, `dialogueLargeur`, `dialogueHauteur`, `profEtatEpreuve`, `profPreparation`, `profElevesPrets`, `profChoixEpreuve`, `profFin`, `profCodeEpreuve`, `boutonOuvrir`, `boutonFermer`, `boutonPublier`, `profEleves`, `profListe`, `profClasse`, `boutonImporter`, `profFiltre`, `boutonMessages`, `profMessages`,
`modaleOk`.

## Classes CSS générées par le code (peuvent être restylées, pas renommées)
`carte`, `bouton` (+ `principal`, `secondaire`, `danger`, `indice`, `lien`, `petit`), `champ`, `pastille-*`,
`etape`, `etape-lecon|entrainement|formatif`, `fait`, `en-cours`, `bilan-ok`, `bilan-ko`, `conseil`, `astuce`,
`tache-ok`, `tache-faux`, `tableur`, `tableur-*`, `modale`, `notification-*`, `ligne-ok`, `ligne-faux`.

## Le tableur
La grille, la barre d'outils et les onglets de feuilles sont dessinés par Univer (canvas) : ils ne se stylent pas en CSS.
Le titre, la barre de menus, la ligne de saisie, les suggestions, l'assistant ƒx et la barre d'état sont à nous (`.tableur-*`, `.assistant-*`).
Les codes d'erreur français de la grille viennent de `tools/vendor/franciser.js` (à relancer après chaque mise à jour d'Univer).
