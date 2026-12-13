// WebEntrainements.gs — COPIE AUTOMATIQUE des entraînements HTML/CSS publics (modules/html-css/contenu). Ne pas modifier : lancer node tools/sync-engine.js
var WEB_ENTRAINEMENTS = {
 "web-01-e1": {
  "titre": "Ranger le site du club",
  "module": "web-01",
  "taches": [
   {
    "id": "t1",
    "type": "fichier",
    "chemin": "css/"
   },
   {
    "id": "t2",
    "type": "fichier",
    "chemin": "css/style.css"
   },
   {
    "id": "t3",
    "type": "fichier",
    "chemin": "pages/"
   },
   {
    "id": "t4",
    "type": "fichier",
    "chemin": "pages/agenda.html"
   },
   {
    "id": "t5",
    "type": "fichier",
    "chemin": "pages/membres.html"
   }
  ]
 },
 "web-01-e2": {
  "titre": "Réparer les chemins",
  "module": "web-01",
  "taches": [
   {
    "id": "t1",
    "type": "chemin",
    "libelle": "l'image de l'accueil",
    "selecteur": "img",
    "attribut": "src",
    "vers": "images/livre.svg"
   },
   {
    "id": "t2",
    "type": "chemin",
    "libelle": "le lien de l'accueil",
    "selecteur": "a",
    "vers": "pages/agenda.html"
   },
   {
    "id": "t3",
    "type": "lienCss",
    "page": "pages/agenda.html"
   },
   {
    "id": "t4",
    "type": "chemin",
    "page": "pages/agenda.html",
    "libelle": "l'image de l'agenda",
    "selecteur": "img",
    "attribut": "src",
    "vers": "images/livre.svg"
   },
   {
    "id": "t5",
    "type": "chemin",
    "page": "pages/agenda.html",
    "libelle": "le lien « Retour »",
    "selecteur": "a",
    "vers": "index.html"
   }
  ]
 },
 "web-02-e1": {
  "titre": "Ma première page",
  "module": "web-02",
  "taches": [
   {
    "id": "t1",
    "type": "texte",
    "libelle": "le titre de l'onglet",
    "selecteur": "title",
    "egal": "Club de lecture"
   },
   {
    "id": "t2",
    "type": "texte",
    "libelle": "un grand titre <h1> dans <body>",
    "selecteur": "body > h1",
    "egal": "Bienvenue au club de lecture"
   },
   {
    "id": "t3",
    "type": "element",
    "libelle": "paragraphe <p> dans <body>",
    "selecteur": "body > p",
    "min": 2
   },
   {
    "id": "t4",
    "type": "element",
    "libelle": "<strong> dans un paragraphe",
    "selecteur": "p strong"
   },
   {
    "id": "t5",
    "type": "valide"
   }
  ]
 },
 "web-02-e2": {
  "titre": "Chasse aux erreurs",
  "module": "web-02",
  "taches": [
   {
    "id": "t1",
    "type": "texte",
    "libelle": "le titre <h1>",
    "selecteur": "h1",
    "egal": "Recette des crêpes"
   },
   {
    "id": "t2",
    "type": "element",
    "libelle": "<strong> dans le premier paragraphe",
    "selecteur": "p > strong"
   },
   {
    "id": "t3",
    "type": "texte",
    "libelle": "le sous-titre <h2>",
    "selecteur": "h2",
    "egal": "Ingrédients"
   },
   {
    "id": "t4",
    "type": "element",
    "libelle": "paragraphe",
    "selecteur": "body > p",
    "min": 3,
    "max": 3
   },
   {
    "id": "t5",
    "type": "valide"
   }
  ]
 },
 "web-03-e1": {
  "titre": "Le menu du club",
  "module": "web-03",
  "taches": [
   {
    "id": "t1",
    "type": "element",
    "libelle": "liste à puces <ul>",
    "selecteur": "body > ul"
   },
   {
    "id": "t2",
    "type": "element",
    "libelle": "élément de liste <li>",
    "selecteur": "ul > li",
    "min": 3
   },
   {
    "id": "t3",
    "type": "chemin",
    "libelle": "lien du menu",
    "selecteur": "li a",
    "vers": "index.html"
   },
   {
    "id": "t4",
    "type": "chemin",
    "libelle": "lien du menu",
    "selecteur": "li a",
    "vers": "pages/agenda.html"
   },
   {
    "id": "t5",
    "type": "chemin",
    "libelle": "lien du menu",
    "selecteur": "li a",
    "vers": "pages/membres.html"
   },
   {
    "id": "t6",
    "type": "texte",
    "libelle": "lien du menu",
    "selecteur": "li a",
    "motif": "\\S"
   }
  ]
 },
 "web-03-e2": {
  "titre": "La page du chat mascotte",
  "module": "web-03",
  "taches": [
   {
    "id": "t1",
    "type": "chemin",
    "libelle": "image",
    "selecteur": "img",
    "attribut": "src",
    "vers": "images/chat.svg"
   },
   {
    "id": "t2",
    "type": "attribut",
    "libelle": "image",
    "selecteur": "img",
    "nom": "alt",
    "nonVide": true
   },
   {
    "id": "t3",
    "type": "attribut",
    "libelle": "image",
    "selecteur": "img",
    "nom": "width",
    "motif": "^\\d+$"
   },
   {
    "id": "t4",
    "type": "element",
    "libelle": "liste numérotée <ol> avec au moins 3 <li>",
    "selecteur": "ol > li",
    "min": 3
   },
   {
    "id": "t5",
    "type": "attribut",
    "libelle": "lien",
    "selecteur": "a",
    "nom": "href",
    "motif": "^https?://",
    "tous": false
   },
   {
    "id": "t6",
    "type": "valide"
   }
  ]
 },
 "web-04-e1": {
  "titre": "Le palmarès du concours de lecture",
  "module": "web-04",
  "taches": [
   {
    "id": "t1",
    "type": "element",
    "libelle": "tableau <table>",
    "selecteur": "body > table",
    "max": 1
   },
   {
    "id": "t2",
    "type": "texte",
    "libelle": "titre du tableau <caption>",
    "selecteur": "table > caption",
    "contient": "palmarès"
   },
   {
    "id": "t3",
    "type": "element",
    "libelle": "cellule d'en-tête <th>",
    "selecteur": "table th",
    "min": 3,
    "max": 3
   },
   {
    "id": "t4",
    "type": "element",
    "libelle": "ligne <tr> du tableau",
    "selecteur": "table tr",
    "min": 4
   },
   {
    "id": "t5",
    "type": "element",
    "libelle": "cellule <td>",
    "selecteur": "table td",
    "min": 9
   },
   {
    "id": "t6",
    "type": "valide"
   }
  ]
 },
 "web-05-e1": {
  "titre": "Structurer la page d'accueil",
  "module": "web-05",
  "taches": [
   {
    "id": "t1",
    "type": "parent",
    "libelle": "le titre <h1>",
    "selecteur": "h1",
    "dans": "header"
   },
   {
    "id": "t2",
    "type": "element",
    "libelle": "<main>",
    "selecteur": "body > main",
    "min": 1,
    "max": 1
   },
   {
    "id": "t3",
    "type": "element",
    "libelle": "<div class=\"carte\"> dans <main>",
    "selecteur": "main > div.carte",
    "min": 2
   },
   {
    "id": "t4",
    "type": "parent",
    "libelle": "chaque sous-titre <h2>",
    "selecteur": "h2",
    "dans": "div.carte",
    "direct": true
   },
   {
    "id": "t5",
    "type": "element",
    "libelle": "<footer id=\"contact\">",
    "selecteur": "body > footer#contact"
   },
   {
    "id": "t6",
    "type": "ordre",
    "liste": [
     "header",
     "main",
     "footer"
    ]
   },
   {
    "id": "t7",
    "type": "valide"
   }
  ]
 },
 "web-06-e1": {
  "titre": "Les couleurs du club",
  "module": "web-06",
  "taches": [
   {
    "id": "t1",
    "type": "style",
    "libelle": "la page (body)",
    "selecteur": "body",
    "propriete": "background-color",
    "valeur": [
     "#fff8ec"
    ],
    "sansEnLigne": true
   },
   {
    "id": "t2",
    "type": "style",
    "libelle": "le paragraphe",
    "selecteur": "p",
    "propriete": "font-family",
    "valeur": [
     "arial, sans-serif",
     "arial"
    ],
    "sansEnLigne": true
   },
   {
    "id": "t3",
    "type": "style",
    "libelle": "le titre <h1>",
    "selecteur": "h1",
    "propriete": "color",
    "valeur": [
     "navy"
    ],
    "sansEnLigne": true
   },
   {
    "id": "t4",
    "type": "style",
    "libelle": "le titre <h1>",
    "selecteur": "h1",
    "propriete": "text-align",
    "valeur": "center"
   },
   {
    "id": "t5",
    "type": "style",
    "libelle": "les sous-titres <h2>",
    "selecteur": "h2",
    "propriete": "font-size",
    "valeur": "22px"
   },
   {
    "id": "t6",
    "type": "style",
    "libelle": "les liens du menu",
    "selecteur": "#menu a",
    "propriete": "text-decoration",
    "valeur": [
     "none"
    ]
   },
   {
    "id": "t7",
    "type": "valide"
   }
  ]
 },
 "web-06-e2": {
  "titre": "Classes et identifiants en CSS",
  "module": "web-06",
  "taches": [
   {
    "id": "t1",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte:not(.important)",
    "propriete": "background-color",
    "valeur": [
     "white",
     "#ffffff"
    ]
   },
   {
    "id": "t2",
    "type": "style",
    "libelle": "la carte importante",
    "selecteur": ".important",
    "propriete": "background-color",
    "valeur": [
     "lightyellow",
     "#ffffe0"
    ]
   },
   {
    "id": "t3",
    "type": "style",
    "libelle": "le menu",
    "selecteur": "#menu",
    "propriete": "background-color",
    "different": "transparent"
   },
   {
    "id": "t4",
    "type": "style",
    "libelle": "le texte en note",
    "selecteur": ".note",
    "propriete": "font-weight",
    "valeur": "bold"
   },
   {
    "id": "t5",
    "type": "style",
    "libelle": "le pied de page",
    "selecteur": "footer",
    "propriete": "color",
    "valeur": [
     "gray",
     "grey",
     "#808080"
    ]
   },
   {
    "id": "t6",
    "type": "sansStyleEnLigne"
   }
  ]
 },
 "web-07-e1": {
  "titre": "Quadriller l'horaire",
  "module": "web-07",
  "taches": [
   {
    "id": "t1",
    "type": "style",
    "libelle": "les cellules <td>",
    "selecteur": "td",
    "propriete": "border-top-style",
    "valeur": "solid"
   },
   {
    "id": "t2",
    "type": "style",
    "libelle": "les cellules <td>",
    "selecteur": "td",
    "propriete": "border-top-width",
    "valeur": "1px"
   },
   {
    "id": "t3",
    "type": "style",
    "libelle": "les cellules d'en-tête <th>",
    "selecteur": "th",
    "propriete": "border-top-style",
    "valeur": "solid"
   },
   {
    "id": "t4",
    "type": "style",
    "libelle": "le tableau",
    "selecteur": "table",
    "propriete": "border-collapse",
    "valeur": "collapse"
   },
   {
    "id": "t5",
    "type": "style",
    "libelle": "les cellules <td>",
    "selecteur": "td",
    "propriete": "padding-left",
    "min": 6,
    "unite": "px"
   },
   {
    "id": "t6",
    "type": "style",
    "libelle": "les cellules d'en-tête <th>",
    "selecteur": "th",
    "propriete": "background-color",
    "different": "transparent"
   },
   {
    "id": "t7",
    "type": "valide"
   }
  ]
 },
 "web-07-e2": {
  "titre": "Des cartes bien espacées",
  "module": "web-07",
  "taches": [
   {
    "id": "t1",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte",
    "propriete": "border-top-style",
    "valeur": [
     "solid",
     "dashed",
     "dotted",
     "double"
    ]
   },
   {
    "id": "t2",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte",
    "propriete": "border-radius",
    "min": 1,
    "unite": "px"
   },
   {
    "id": "t3",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte",
    "propriete": "padding-top",
    "valeur": "10px"
   },
   {
    "id": "t4",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte",
    "propriete": "padding-left",
    "valeur": "10px"
   },
   {
    "id": "t5",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte",
    "propriete": "margin-bottom",
    "valeur": "20px"
   },
   {
    "id": "t6",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte",
    "propriete": "width",
    "valeur": "300px"
   },
   {
    "id": "t7",
    "type": "style",
    "libelle": "le menu",
    "selecteur": "#menu",
    "propriete": "border-bottom-style",
    "valeur": "solid"
   },
   {
    "id": "t8",
    "type": "style",
    "libelle": "le menu",
    "selecteur": "#menu",
    "propriete": "border-top-style",
    "valeur": [
     "none"
    ]
   },
   {
    "id": "t9",
    "type": "valide"
   }
  ]
 }
};
