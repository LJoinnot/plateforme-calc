// TheorieEntrainements.gs — COPIE AUTOMATIQUE des entraînements publics (modules/materiel et modules/logiciels). Ne pas modifier : lancer node tools/sync-engine.js
var THEORIE_ENTRAINEMENTS = {
 "mat-01-e1": {
  "titre": "Entrée, traitement, sortie ou stockage ?",
  "module": "mat-01",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Entrée",
     "Traitement",
     "Sortie",
     "Stockage"
    ],
    "elements": [
     "Clavier",
     "Souris",
     "Micro",
     "Webcam",
     "Processeur",
     "Écran",
     "Imprimante",
     "Haut-parleurs",
     "Disque dur",
     "SSD",
     "Clé USB"
    ],
    "solution": [
     0,
     0,
     0,
     0,
     1,
     2,
     2,
     2,
     3,
     3,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Dans la mémoire vive",
     "Dans le stockage (disque dur ou SSD)",
     "Dans le processeur",
     "Dans l'écran"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "mat-01-e2": {
  "titre": "Les familles d'appareils",
  "module": "mat-01",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Serveur",
     "Ordinateur portable",
     "Smartphone",
     "Ordinateur embarqué",
     "Ordinateur fixe"
    ],
    "droite": [
     "allumé jour et nuit, il fournit des pages web ou des fichiers à d'autres ordinateurs",
     "écran, clavier et batterie dans un seul boîtier qui se replie",
     "tient dans la poche, écran tactile, se connecte au réseau mobile",
     "caché dans un objet : voiture, lave-linge, montre",
     "une tour et un écran séparés, posés sur un bureau"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Un processeur",
     "De la mémoire vive",
     "Un clavier physique",
     "Un stockage",
     "Une imprimante"
    ],
    "bonnes": [
     0,
     1,
     3
    ],
    "points": 1
   }
  ]
 },
 "mat-02-e1": {
  "titre": "L'escalier des unités",
  "module": "mat-02",
  "taches": [
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Mo",
     "bit",
     "To",
     "Ko",
     "octet",
     "Go"
    ],
    "ordre": [
     1,
     4,
     3,
     0,
     5,
     2
    ],
    "points": 1
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Une lettre de l'alphabet",
     "Une page de texte",
     "Une photo de téléphone",
     "Un film en haute définition",
     "Un disque dur externe"
    ],
    "droite": [
     "1 octet",
     "2 Ko",
     "3 Mo",
     "4 Go",
     "2 To"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "2",
     "8",
     "10",
     "1 000"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "mat-02-e2": {
  "titre": "Convertir les unités",
  "module": "mat-02",
  "taches": [
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 2000,
    "points": 1,
    "unite": "Mo"
   },
   {
    "id": "n2",
    "type": "nombre",
    "attendu": 3.5,
    "points": 1,
    "unite": "Mo"
   },
   {
    "id": "n3",
    "type": "nombre",
    "attendu": 500,
    "points": 1,
    "unite": "Go"
   },
   {
    "id": "n4",
    "type": "nombre",
    "attendu": 8,
    "points": 1,
    "unite": "films"
   },
   {
    "id": "n5",
    "type": "nombre",
    "attendu": 200,
    "points": 1,
    "unite": "photos"
   }
  ]
 },
 "mat-03-e1": {
  "titre": "Légender l'intérieur de la tour",
  "module": "mat-03",
  "taches": [
   {
    "id": "e1",
    "type": "etiqueter",
    "schema": "medias/boitier.svg",
    "zones": [
     {
      "id": "processeur",
      "x": 49.7,
      "y": 17.3
     },
     {
      "id": "ram",
      "x": 68.5,
      "y": 11.6
     },
     {
      "id": "gpu",
      "x": 36.6,
      "y": 51.6
     },
     {
      "id": "cartemere",
      "x": 80,
      "y": 71
     },
     {
      "id": "hdd",
      "x": 9.8,
      "y": 12.9
     },
     {
      "id": "ssd",
      "x": 11,
      "y": 38.2
     },
     {
      "id": "ventilateur",
      "x": 18.8,
      "y": 64.4
     },
     {
      "id": "alim",
      "x": 8.5,
      "y": 79.3
     }
    ],
    "etiquettes": [
     "Processeur",
     "Mémoire vive (RAM)",
     "Carte graphique",
     "Carte mère",
     "Disque dur (HDD)",
     "SSD",
     "Ventilateur",
     "Alimentation",
     "Clé USB"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     4,
     5,
     6,
     7
    ],
    "points": 3
   }
  ]
 },
 "mat-03-e2": {
  "titre": "Qui fait quoi ?",
  "module": "mat-03",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Processeur",
     "Mémoire vive",
     "SSD",
     "Carte mère",
     "Alimentation",
     "Carte graphique"
    ],
    "droite": [
     "exécute les instructions et fait les calculs",
     "garde temporairement les programmes ouverts et les documents en cours",
     "conserve les fichiers et le système, même éteint",
     "relie tous les composants entre eux",
     "fournit un courant adapté aux composants",
     "calcule les images envoyées à l'écran"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4,
     5
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Que l'écran est bien branché",
     "Que les ventilateurs ne sont pas bouchés par la poussière",
     "Qu'il y a assez de place sur le SSD",
     "Que le clavier fonctionne"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "mat-03-e3": {
  "titre": "Mémoire vive ou stockage ?",
  "module": "mat-03",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Mémoire vive (RAM)",
     "Stockage (disque dur, SSD)"
    ],
    "elements": [
     "S'efface quand on éteint",
     "Garde les fichiers pendant des années",
     "Plus elle est grande, plus on peut ouvrir de programmes en même temps",
     "C'est là qu'est installé le système d'exploitation",
     "Contient les programmes en cours d'utilisation",
     "Capacité courante : de 512 Go à 2 To",
     "Très rapide mais temporaire",
     "On y enregistre ses photos"
    ],
    "solution": [
     0,
     1,
     0,
     1,
     0,
     1,
     0,
     1
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Le disque dur (HDD)",
     "Le SSD"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Parce que le SSD lit les données beaucoup plus vite",
     "Parce que le SSD a plus de mémoire vive",
     "Parce que le SSD a un meilleur processeur",
     "Parce que le SSD consomme plus"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "mat-04-e1": {
  "titre": "Entrée, sortie ou les deux ?",
  "module": "mat-04",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Entrée",
     "Sortie",
     "Entrée-sortie"
    ],
    "elements": [
     "Clavier",
     "Webcam",
     "Scanner",
     "Manette de jeu",
     "Écran",
     "Imprimante",
     "Vidéoprojecteur",
     "Haut-parleurs",
     "Clé USB",
     "Écran tactile",
     "Disque dur externe",
     "Casque-micro"
    ],
    "solution": [
     0,
     0,
     0,
     0,
     1,
     1,
     1,
     1,
     2,
     2,
     2,
     2
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "d'entrée",
     "de sortie",
     "d'entrée-sortie"
    ],
    "bonnes": [
     2
    ],
    "points": 1
   }
  ]
 },
 "mat-04-e2": {
  "titre": "Légender les prises",
  "module": "mat-04",
  "taches": [
   {
    "id": "e1",
    "type": "etiqueter",
    "schema": "medias/connecteurs.svg",
    "zones": [
     {
      "id": "usba",
      "x": 11,
      "y": 24
     },
     {
      "id": "usbc",
      "x": 31,
      "y": 24
     },
     {
      "id": "hdmi",
      "x": 46,
      "y": 24
     },
     {
      "id": "rj45",
      "x": 64.8,
      "y": 24
     },
     {
      "id": "jack",
      "x": 81,
      "y": 24
     },
     {
      "id": "alim",
      "x": 11,
      "y": 62
     }
    ],
    "etiquettes": [
     "USB (type A)",
     "USB-C",
     "HDMI",
     "Réseau (RJ45)",
     "Jack audio",
     "Alimentation",
     "Bluetooth"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     4,
     5
    ],
    "points": 3
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Réseau (RJ45)",
     "HDMI",
     "Jack audio",
     "Alimentation"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Éteindre l'écran",
     "L'éjecter depuis l'ordinateur",
     "Débrancher la souris",
     "Rien, on peut la retirer n'importe quand"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "mat-05-e1": {
  "titre": "Décoder une fiche technique",
  "module": "mat-05",
  "taches": [
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 16,
    "points": 1,
    "unite": "Go"
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Un SSD",
     "Un disque dur (HDD)",
     "Une clé USB",
     "De la mémoire vive"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Il n'a pas de carte graphique",
     "Son stockage est plus lent (disque dur et pas SSD)",
     "Il n'a pas de prise HDMI",
     "Il a moins de mémoire vive"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q3",
    "type": "qcm",
    "choix": [
     "Jouer à des jeux récents (il a une carte graphique dédiée)",
     "Le transporter tous les jours à l'école",
     "Se connecter en Wi-Fi au fond du jardin"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "mat-05-e2": {
  "titre": "Configurer le PC de Léa",
  "module": "mat-05",
  "taches": [
   {
    "id": "k1",
    "type": "configurateur",
    "categories": [
     {
      "id": "cpu",
      "nom": "Processeur",
      "options": [
       {
        "id": "cpu4",
        "nom": "4 cœurs, 3,0 GHz",
        "prix": 120,
        "coeurs": 4
       },
       {
        "id": "cpu8",
        "nom": "8 cœurs, 4,2 GHz",
        "prix": 260,
        "coeurs": 8
       },
       {
        "id": "cpu16",
        "nom": "16 cœurs, 5,0 GHz",
        "prix": 520,
        "coeurs": 16
       }
      ]
     },
     {
      "id": "ram",
      "nom": "Mémoire vive",
      "options": [
       {
        "id": "ram8",
        "nom": "8 Go",
        "prix": 40,
        "go": 8
       },
       {
        "id": "ram16",
        "nom": "16 Go",
        "prix": 70,
        "go": 16
       },
       {
        "id": "ram32",
        "nom": "32 Go",
        "prix": 130,
        "go": 32
       }
      ]
     },
     {
      "id": "stockage",
      "nom": "Stockage",
      "options": [
       {
        "id": "hdd2",
        "nom": "Disque dur 2 To",
        "prix": 60,
        "type": "HDD",
        "go": 2000
       },
       {
        "id": "ssd512",
        "nom": "SSD 512 Go",
        "prix": 55,
        "type": "SSD",
        "go": 512
       },
       {
        "id": "ssd1",
        "nom": "SSD 1 To",
        "prix": 90,
        "type": "SSD",
        "go": 1000
       }
      ]
     },
     {
      "id": "gpu",
      "nom": "Carte graphique",
      "options": [
       {
        "id": "gpu0",
        "nom": "Intégrée au processeur",
        "prix": 0,
        "dediee": "non"
       },
       {
        "id": "gpu1",
        "nom": "Dédiée, milieu de gamme",
        "prix": 320,
        "dediee": "oui"
       },
       {
        "id": "gpu2",
        "nom": "Dédiée, haut de gamme",
        "prix": 750,
        "dediee": "oui"
       }
      ]
     },
     {
      "id": "boitier",
      "nom": "Boîtier et alimentation",
      "options": [
       {
        "id": "boit1",
        "nom": "Boîtier simple + alimentation 450 W",
        "prix": 90
       },
       {
        "id": "boit2",
        "nom": "Boîtier ventilé + alimentation 650 W",
        "prix": 140
       }
      ]
     }
    ],
    "points": 4,
    "budget": 950,
    "verifs": [
     {
      "type": "complet",
      "message": "Il manque un choix dans une catégorie."
     },
     {
      "type": "egal",
      "categorie": "gpu",
      "attr": "dediee",
      "valeur": "oui",
      "message": "Pour les jeux récents, Léa a besoin d'une carte graphique dédiée."
     },
     {
      "type": "min",
      "categorie": "ram",
      "attr": "go",
      "valeur": 16,
      "message": "Léa veut au moins 16 Go de mémoire vive."
     },
     {
      "type": "egal",
      "categorie": "stockage",
      "attr": "type",
      "valeur": "SSD",
      "message": "Le stockage doit être un SSD (démarrage rapide)."
     },
     {
      "type": "max",
      "attr": "prix",
      "valeur": 950,
      "message": "Le total dépasse le budget de 950 €."
     }
    ]
   }
  ]
 },
 "log-01-e1": {
  "titre": "Matériel ou logiciel ?",
  "module": "log-01",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Matériel",
     "Logiciel"
    ],
    "elements": [
     "Processeur",
     "Clavier",
     "Clé USB",
     "Barrette de mémoire vive",
     "Système d'exploitation",
     "Navigateur web",
     "Jeu vidéo",
     "Pilote d'imprimante",
     "Antivirus"
    ],
    "solution": [
     0,
     0,
     0,
     0,
     1,
     1,
     1,
     1,
     1
    ],
    "points": 2
   },
   {
    "id": "c2",
    "type": "classer",
    "categories": [
     "Système d'exploitation",
     "Application"
    ],
    "elements": [
     "Le programme qui affiche le bureau et gère les fichiers",
     "Le programme qui partage la mémoire entre les logiciels ouverts",
     "Un traitement de texte",
     "Un logiciel de retouche photo",
     "Un jeu de course"
    ],
    "solution": [
     0,
     0,
     1,
     1,
     1
    ],
    "points": 2
   }
  ]
 },
 "log-01-e2": {
  "titre": "Le rôle du système et le démarrage",
  "module": "log-01",
  "taches": [
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Gérer les fichiers",
     "Piloter les périphériques",
     "Écrire tes exposés à ta place",
     "Partager la mémoire vive entre les programmes",
     "Fabriquer le processeur"
    ],
    "bonnes": [
     0,
     1,
     3
    ],
    "points": 1
   },
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Le système est copié du stockage vers la mémoire vive",
     "Le courant arrive dans les composants",
     "Le bureau apparaît",
     "Le micrologiciel vérifie le matériel",
     "L'écran de connexion s'affiche"
    ],
    "ordre": [
     1,
     3,
     0,
     4,
     2
    ],
    "points": 2
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Un pilote",
     "Un processeur",
     "Un navigateur",
     "Une barrette"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q3",
    "type": "qcm",
    "choix": [
     "Débrancher la prise",
     "Appuyer longtemps sur le bouton",
     "Passer par le menu du système : Arrêter"
    ],
    "bonnes": [
     2
    ],
    "points": 1
   }
  ]
 },
 "log-02-e1": {
  "titre": "Reconnaître les systèmes",
  "module": "log-02",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Ordinateurs",
     "Smartphones et tablettes"
    ],
    "elements": [
     "Windows",
     "macOS",
     "ChromeOS",
     "Android",
     "iOS"
    ],
    "solution": [
     0,
     0,
     0,
     1,
     1
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Linux",
     "iOS",
     "Android",
     "Aucun : les serveurs n'ont pas de système"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Il est vendu sans boîte",
     "Son code est public : on peut l'étudier, le modifier et le partager",
     "Il fonctionne sans électricité",
     "Il n'a pas d'interface graphique"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q3",
    "type": "qcm",
    "choix": [
     "Oui, toujours",
     "Non : une application est faite pour un système précis"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "log-02-e2": {
  "titre": "Graphique ou ligne de commande ?",
  "module": "log-02",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Interface graphique",
     "Ligne de commande"
    ],
    "elements": [
     "Icônes",
     "Fenêtres qu'on réduit ou agrandit",
     "Pointeur de la souris",
     "Invite qui attend une commande",
     "Commande tapée au clavier",
     "Réponse en texte seulement"
    ],
    "solution": [
     0,
     0,
     0,
     1,
     1,
     1
    ],
    "points": 2
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Bureau",
     "Barre des tâches",
     "Menu de démarrage",
     "Fenêtre"
    ],
    "droite": [
     "le fond d'écran avec des raccourcis, affiché après la connexion",
     "la bande qui montre les programmes ouverts et l'heure",
     "la liste pour lancer les programmes installés",
     "le cadre dans lequel une application s'affiche"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Elle est plus jolie",
     "Elle permet de répéter vite une tâche ou de gérer un serveur à distance",
     "Il n'y a rien à retenir"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "log-02-e3": {
  "titre": "L'histoire des systèmes",
  "module": "log-02",
  "taches": [
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Android",
     "MS-DOS",
     "Windows 95",
     "Unix",
     "Windows 11",
     "Macintosh"
    ],
    "ordre": [
     3,
     1,
     5,
     2,
     0,
     4
    ],
    "points": 2
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Windows 95",
     "Linux",
     "Macintosh (1984)",
     "Android",
     "Windows 11"
    ],
    "droite": [
     "le bouton Démarrer et la barre des tâches",
     "un système libre, partagé gratuitement",
     "la souris, les icônes et les fenêtres",
     "le système de la plupart des smartphones",
     "la barre des tâches centrée"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Un étudiant finlandais, Linus Torvalds",
     "Une grande entreprise américaine",
     "Le fabricant des premiers smartphones",
     "Personne : il s'est écrit tout seul"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "macOS",
     "Windows 11",
     "Linux avec GNOME"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q3",
    "type": "qcm",
    "choix": [
     "Ses failles de sécurité ne sont plus corrigées",
     "Il devient plus rapide",
     "Il efface les fichiers",
     "Il ne s'allume plus"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "log-03-e1": {
  "titre": "Ranger le dossier Documents",
  "module": "log-03",
  "taches": [
   {
    "id": "x1",
    "type": "explorateur",
    "depart": {
     "Bureau/": "",
     "Documents/": "",
     "Documents/photosynthese.odt": "La photosynthèse",
     "Documents/IMG_2041.jpg": "@3,1 Mo",
     "Documents/copie de copie.txt": "brouillon inutile",
     "Documents/respiration.odt": "La respiration",
     "Images/": "",
     "Musique/": "",
     "Téléchargements/": ""
    },
    "points": 4,
    "verifs": [
     {
      "type": "existe",
      "chemin": "Documents/Sciences/",
      "message": "Le dossier Sciences n'existe pas dans Documents."
     },
     {
      "type": "existe",
      "chemin": "Documents/Sciences/photosynthese.odt",
      "message": "photosynthese.odt n'est pas dans Sciences."
     },
     {
      "type": "existe",
      "chemin": "Documents/Sciences/respiration.odt",
      "message": "respiration.odt n'est pas dans Sciences."
     },
     {
      "type": "existe",
      "chemin": "Documents/volcan.jpg",
      "message": "La photo volcan.jpg n'est pas dans Documents."
     },
     {
      "type": "absent",
      "chemin": "Documents/IMG_2041.jpg",
      "message": "IMG_2041.jpg porte encore son ancien nom."
     },
     {
      "type": "corbeille",
      "nom": "copie de copie.txt",
      "message": "copie de copie.txt n'est pas dans la corbeille."
     }
    ]
   }
  ]
 },
 "log-03-e2": {
  "titre": "Extensions et chemins",
  "module": "log-03",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     ".jpg",
     ".mp3",
     ".mp4",
     ".odt",
     ".exe",
     ".pdf"
    ],
    "droite": [
     "image",
     "musique, son",
     "vidéo",
     "document de traitement de texte",
     "programme",
     "document à lire ou imprimer tel quel"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4,
     5
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Une image",
     "Un programme, peut-être dangereux",
     "Un dossier"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Utilisateurs",
     "Noah",
     "Documents",
     "Sciences"
    ],
    "bonnes": [
     3
    ],
    "points": 1
   },
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Documents",
     "Utilisateurs",
     "exposé.odt",
     "C:",
     "Noah"
    ],
    "ordre": [
     3,
     1,
     4,
     0,
     2
    ],
    "points": 1
   },
   {
    "id": "q3",
    "type": "qcm",
    "choix": [
     "Elle devient une vidéo",
     "Le fichier ne change pas, mais il risque de ne plus s'ouvrir correctement",
     "Elle est supprimée"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "log-04-e1": {
  "titre": "Les catégories de logiciels",
  "module": "log-04",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Bureautique",
     "Multimédia",
     "Sécurité",
     "Communication"
    ],
    "elements": [
     "Tableur « Calculo »",
     "Traitement de texte « Plume »",
     "Lecteur vidéo « CinéBox »",
     "Retouche photo « Pixelia »",
     "Antivirus « Bouclier »",
     "Gestionnaire de mots de passe « Coffre »",
     "Messagerie « Hibou »",
     "Appels vidéo « Visio+ »"
    ],
    "solution": [
     0,
     0,
     1,
     1,
     2,
     2,
     3,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Un lien reçu d'un inconnu",
     "Le site officiel de l'éditeur ou le magasin d'applications du système",
     "Un site qui propose la version payante gratuitement"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Oui",
     "Non : il faut le désinstaller par les paramètres du système"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "log-04-e2": {
  "titre": "Licences et installation",
  "module": "log-04",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Libre",
     "Gratuit (gratuiciel)",
     "Payant",
     "Essai"
    ],
    "droite": [
     "code public : on peut l'étudier, le modifier et le partager",
     "gratuit, mais code secret et non modifiable",
     "il faut acheter une licence ou un abonnement",
     "gratuit pendant un temps limité, puis payant"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Lire et accepter la licence",
     "Attendre la fin de la copie des fichiers",
     "Télécharger depuis une source sûre",
     "Décocher les programmes en plus",
     "Lancer le programme d'installation"
    ],
    "ordre": [
     2,
     4,
     0,
     3,
     1
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "À ralentir l'ordinateur",
     "À corriger des erreurs et des failles de sécurité",
     "À changer le fond d'écran"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "log-05-e1": {
  "titre": "Le jeu bloqué",
  "module": "log-05",
  "taches": [
   {
    "id": "p1",
    "type": "processus",
    "points": 3,
    "processus": [
     {
      "id": "noyau",
      "nom": "Noyau du système",
      "systeme": true,
      "cpu": 1.1,
      "memoire": 300
     },
     {
      "id": "impression",
      "nom": "Service d'impression",
      "systeme": true,
      "cpu": 0.2,
      "memoire": 40
     },
     {
      "id": "fenetres",
      "nom": "Gestionnaire de fenêtres",
      "systeme": true,
      "cpu": 0.9,
      "memoire": 170
     },
     {
      "id": "traitement",
      "nom": "Traitement de texte",
      "icone": "📝",
      "cpu": 0.6,
      "memoire": 260
     },
     {
      "id": "jeu",
      "nom": "Galaxie 3",
      "icone": "🎮",
      "cpu": 97,
      "memoire": 3400,
      "etat": "Ne répond pas",
      "bloque": true
     },
     {
      "id": "messagerie",
      "nom": "Messagerie",
      "icone": "💬",
      "cpu": 0.4,
      "memoire": 210
     }
    ],
    "verifs": [
     {
      "type": "ferme",
      "id": "jeu",
      "message": "Le jeu bloqué tourne toujours."
     },
     {
      "type": "garde",
      "id": "traitement",
      "message": "Tu as fermé le traitement de texte : ton travail non enregistré est perdu !"
     },
     {
      "type": "garde",
      "id": "messagerie",
      "message": "La messagerie fonctionnait : il ne fallait pas la fermer."
     },
     {
      "type": "garde",
      "id": "noyau",
      "message": "Tu as arrêté un processus du système !"
     },
     {
      "type": "garde",
      "id": "impression",
      "message": "Tu as arrêté un processus du système !"
     },
     {
      "type": "garde",
      "id": "fenetres",
      "message": "Tu as arrêté un processus du système !"
     }
    ]
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Ctrl+C",
     "Ctrl+Maj+Échap",
     "Alt+F4",
     "F2"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "log-05-e2": {
  "titre": "Les bons réflexes",
  "module": "log-05",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Solide",
     "Faible"
    ],
    "elements": [
     "123456",
     "lucas2011",
     "motdepasse",
     "Girafe!Bleue-Danse7Fois",
     "Ma-Tante#Mange42Pommes",
     "azerty"
    ],
    "solution": [
     1,
     1,
     1,
     0,
     0,
     1
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Je l'ouvre pour voir",
     "Je ne l'ouvre pas et je préviens un adulte ou le service informatique",
     "Je la transfère à mes amis"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Une seule copie sur le même ordinateur",
     "Trois copies, sur deux supports différents, dont une hors de la maison",
     "Aucune : les ordinateurs ne tombent jamais en panne"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Antivirus",
     "Pare-feu",
     "Mise à jour",
     "Double authentification"
    ],
    "droite": [
     "détecte et bloque les logiciels malveillants",
     "filtre ce qui entre et sort par le réseau",
     "bouche les failles de sécurité",
     "demande un code en plus du mot de passe"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   }
  ]
 },
 "cla-01-e1": {
  "titre": "Trouve la touche",
  "module": "cla-01",
  "taches": [
   {
    "id": "t1",
    "type": "touche",
    "acceptes": [
     "Enter",
     "NumpadEnter"
    ],
    "points": 1
   },
   {
    "id": "t2",
    "type": "touche",
    "acceptes": [
     "Backspace"
    ],
    "points": 1
   },
   {
    "id": "t3",
    "type": "touche",
    "acceptes": [
     "Delete"
    ],
    "points": 1
   },
   {
    "id": "t4",
    "type": "touche",
    "acceptes": [
     "CapsLock"
    ],
    "points": 1
   },
   {
    "id": "t5",
    "type": "touche",
    "acceptes": [
     "Escape"
    ],
    "points": 1
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Les touches de fonction",
     "Le pavé numérique",
     "Les touches de déplacement"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "cla-01-e2": {
  "titre": "À quoi sert cette touche ?",
  "module": "cla-01",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Tab",
     "Échap",
     "Suppr",
     "Retour arrière",
     "Entrée"
    ],
    "droite": [
     "Passer au champ suivant d'un formulaire",
     "Fermer un menu ou annuler",
     "Effacer à droite du curseur",
     "Effacer à gauche du curseur",
     "Valider ou changer de paragraphe"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 2
   },
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Lettres et signes",
     "Fonction",
     "Contrôle",
     "Déplacement",
     "Pavé numérique"
    ],
    "elements": [
     "W",
     "F5",
     "Ctrl",
     "Flèche gauche",
     "Verr Num",
     "Alt Gr",
     "Fin",
     "ù"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     4,
     2,
     3,
     0
    ],
    "points": 2
   },
   {
    "id": "t1",
    "type": "touche",
    "acceptes": [
     "AltRight"
    ],
    "points": 1
   },
   {
    "id": "t2",
    "type": "touche",
    "acceptes": [
     "Comma"
    ],
    "points": 1
   }
  ]
 },
 "cla-02-e1": {
  "titre": "La rangée de repos",
  "module": "cla-02",
  "taches": [
   {
    "id": "f1",
    "type": "frappe",
    "modele": "ff jj ff jj dd kk dd kk fd jk fd jk",
    "precision": 90,
    "points": 2
   },
   {
    "id": "f2",
    "type": "frappe",
    "modele": "qsdf jklm qsdf jklm sdf lkj qsd mlk",
    "precision": 90,
    "points": 2
   },
   {
    "id": "f3",
    "type": "frappe",
    "modele": "fgf jhj fgf jhj gh hg ghj fgh",
    "precision": 90,
    "points": 2
   }
  ]
 },
 "cla-02-e2": {
  "titre": "La rangée du haut",
  "module": "cla-02",
  "taches": [
   {
    "id": "f1",
    "type": "frappe",
    "modele": "qaq szs ded frf juj kik lol mpm",
    "precision": 90,
    "points": 2
   },
   {
    "id": "f2",
    "type": "frappe",
    "modele": "le sel du lac, la mer de sable, le roi a ri",
    "precision": 92,
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "L'index gauche",
     "Le majeur gauche",
     "L'annulaire droit"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "cla-02-e3": {
  "titre": "Tout l'alphabet",
  "module": "cla-02",
  "taches": [
   {
    "id": "f1",
    "type": "frappe",
    "modele": "fvf jnj dcd sxs qwq fbf jnj",
    "precision": 90,
    "points": 2
   },
   {
    "id": "f2",
    "type": "frappe",
    "modele": "voix ambigue d un coeur qui au zephyr prefere les jattes de kiwis",
    "precision": 92,
    "points": 2
   }
  ]
 },
 "cla-03-e1": {
  "titre": "Où sont les signes ?",
  "module": "cla-03",
  "taches": [
   {
    "id": "t1",
    "type": "touche",
    "acceptes": [
     "Digit2"
    ],
    "points": 1
   },
   {
    "id": "t2",
    "type": "touche",
    "acceptes": [
     "KeyE"
    ],
    "points": 1
   },
   {
    "id": "t3",
    "type": "touche",
    "acceptes": [
     "KeyM"
    ],
    "points": 1
   },
   {
    "id": "t4",
    "type": "touche",
    "acceptes": [
     "Equal"
    ],
    "points": 1
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Alt Gr + e",
     "^ puis e",
     "Maj + e"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Que Verr. Maj n'est pas allumé",
     "Que la souris est branchée",
     "Que l'écran est allumé"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "cla-03-e2": {
  "titre": "Phrases avec majuscules et chiffres",
  "module": "cla-03",
  "taches": [
   {
    "id": "f1",
    "type": "frappe",
    "modele": "Léa et Théo vont à Liège en été.",
    "precision": 92,
    "points": 2
   },
   {
    "id": "f2",
    "type": "frappe",
    "modele": "Le cours commence à 8h25 ; il dure 50 minutes.",
    "precision": 92,
    "points": 2
   },
   {
    "id": "f3",
    "type": "frappe",
    "modele": "Envoie ton devoir à secretariat@ecole.be avant le 15/03 !",
    "precision": 92,
    "points": 2
   }
  ]
 },
 "cla-04-e1": {
  "titre": "Les raccourcis de base",
  "module": "cla-04",
  "taches": [
   {
    "id": "r1",
    "type": "raccourci",
    "acceptes": [
     "Ctrl+C"
    ],
    "points": 1
   },
   {
    "id": "r2",
    "type": "raccourci",
    "acceptes": [
     "Ctrl+V"
    ],
    "points": 1
   },
   {
    "id": "r3",
    "type": "raccourci",
    "acceptes": [
     "Ctrl+Z"
    ],
    "points": 1
   },
   {
    "id": "r4",
    "type": "raccourci",
    "acceptes": [
     "Ctrl+A"
    ],
    "points": 1
   },
   {
    "id": "r5",
    "type": "raccourci",
    "acceptes": [
     "Ctrl+S"
    ],
    "points": 1
   }
  ]
 },
 "cla-04-e2": {
  "titre": "Raccourcis des fenêtres et du texte",
  "module": "cla-04",
  "taches": [
   {
    "id": "r1",
    "type": "raccourci",
    "acceptes": [
     "Alt+Tab"
    ],
    "points": 1
   },
   {
    "id": "r2",
    "type": "raccourci",
    "acceptes": [
     "Système+L"
    ],
    "points": 1
   },
   {
    "id": "r3",
    "type": "raccourci",
    "acceptes": [
     "Ctrl+F"
    ],
    "points": 1
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Ctrl+X",
     "Ctrl+P",
     "F2",
     "Alt+F4",
     "Ctrl+Y"
    ],
    "droite": [
     "Couper",
     "Imprimer",
     "Renommer un fichier",
     "Fermer la fenêtre",
     "Rétablir"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Ctrl+Maj+→",
     "Alt+→",
     "Fin"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "cla-05-e1": {
  "titre": "Défi : 15 mots par minute",
  "module": "cla-05",
  "taches": [
   {
    "id": "f1",
    "type": "frappe",
    "modele": "Le vaisseau quitte la station et file vers la Lune.",
    "precision": 92,
    "points": 2,
    "vitesse": 15
   }
  ]
 },
 "cla-05-e2": {
  "titre": "Un vrai paragraphe",
  "module": "cla-05",
  "taches": [
   {
    "id": "f1",
    "type": "frappe",
    "modele": "Dans notre école, chaque élève apprend à taper avec ses dix doigts. Au début, on va lentement ; ensuite, la vitesse arrive toute seule. Le plus important, c'est de regarder l'écran et pas le clavier.",
    "precision": 95,
    "points": 3
   }
  ]
 },
 "txt-01-e1": {
  "titre": "Les parties de l'écran",
  "module": "txt-01",
  "taches": [
   {
    "id": "e1",
    "type": "etiqueter",
    "schema": "medias/interface.svg",
    "zones": [
     {
      "id": "titre",
      "x": 70,
      "y": 3
     },
     {
      "id": "onglets",
      "x": 31,
      "y": 8.6
     },
     {
      "id": "ruban",
      "x": 63,
      "y": 16
     },
     {
      "id": "regle",
      "x": 50,
      "y": 26.5
     },
     {
      "id": "page",
      "x": 60,
      "y": 72
     },
     {
      "id": "etat",
      "x": 20,
      "y": 97.6
     },
     {
      "id": "zoom",
      "x": 90,
      "y": 97.6
     }
    ],
    "etiquettes": [
     "Barre de titre",
     "Onglets",
     "Ruban",
     "Règle",
     "Page",
     "Barre d'état",
     "Zoom",
     "Barre des tâches"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     4,
     5,
     6
    ],
    "points": 3
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "À la fin de chaque ligne",
     "Seulement pour commencer un nouveau paragraphe",
     "Jamais"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Le document est important",
     "Il y a des changements pas encore enregistrés",
     "Le document est en PDF"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "txt-01-e2": {
  "titre": "Taper et corriger un texte",
  "module": "txt-01",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Bonjoure la classe !</p>",
    "verifs": [
     {
      "type": "absent",
      "message": "Il reste la faute « Bonjoure ».",
      "texte": "Bonjoure"
     },
     {
      "type": "contient",
      "message": "Le mot « Bonjour » doit rester au début.",
      "texte": "Bonjour la classe"
     },
     {
      "type": "contient",
      "message": "Il manque « Chère Madame, ».",
      "texte": "Chère Madame,"
     },
     {
      "type": "contient",
      "message": "Il manque la phrase sur l'absence de jeudi.",
      "texte": "Je serai absent jeudi pour un rendez-vous chez le dentiste."
     },
     {
      "type": "contient",
      "message": "Il manque « Merci de votre compréhension. ».",
      "texte": "Merci de votre compréhension."
     },
     {
      "type": "ordre",
      "message": "« Chère Madame, » doit venir avant la phrase sur l'absence.",
      "premier": "Chère Madame",
      "second": "Je serai absent"
     }
    ],
    "points": 6
   }
  ]
 },
 "txt-02-e1": {
  "titre": "Gras, italique, souligné",
  "module": "txt-02",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>La fusée décolle demain matin. Ne sois pas en retard et prends ton casque.</p>",
    "verifs": [
     {
      "type": "format",
      "message": "« fusée » n'est pas en gras.",
      "texte": "fusée",
      "prop": "g",
      "valeur": true
     },
     {
      "type": "format",
      "message": "« demain matin » n'est pas souligné en entier.",
      "texte": "demain matin",
      "prop": "s",
      "valeur": true
     },
     {
      "type": "format",
      "message": "« casque » n'est pas en italique.",
      "texte": "casque",
      "prop": "i",
      "valeur": true
     }
    ],
    "points": 3
   },
   {
    "id": "d2",
    "type": "document",
    "depart": "<p>Consignes de sécurité</p><p>On ne court pas dans le couloir.</p>",
    "verifs": [
     {
      "type": "format",
      "message": "Le premier paragraphe n'est pas entièrement en gras.",
      "texte": "Consignes de sécurité",
      "prop": "g",
      "valeur": true
     },
     {
      "type": "format",
      "message": "Le deuxième paragraphe ne doit pas être en gras.",
      "texte": "On ne court pas",
      "prop": "g",
      "valeur": false,
      "garde": true
     }
    ],
    "points": 2
   }
  ]
 },
 "txt-02-e2": {
  "titre": "Police, taille et couleurs",
  "module": "txt-02",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Club d'astronomie</p><p>Rendez-vous au local 12 mercredi après les cours.</p>",
    "verifs": [
     {
      "type": "format",
      "message": "Le titre n'est pas en police « Affiche ».",
      "texte": "Club d'astronomie",
      "prop": "p",
      "valeur": "Affiche"
     },
     {
      "type": "format",
      "message": "Le titre n'est pas en taille 28.",
      "texte": "Club d'astronomie",
      "prop": "z",
      "valeur": 28
     },
     {
      "type": "format",
      "message": "Le titre n'est pas en Rouge foncé (nuancier de la couleur de police).",
      "texte": "Club d'astronomie",
      "prop": "c",
      "valeur": "#c00000"
     },
     {
      "type": "format",
      "message": "« mercredi » n'est pas surligné en jaune.",
      "texte": "mercredi",
      "prop": "f",
      "valeur": "#ffff00"
     }
    ],
    "points": 4
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Helvète",
     "Romaine",
     "Moderne"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "txt-03-e1": {
  "titre": "Aligner les paragraphes",
  "module": "txt-03",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Arlon, le 14 décembre</p><p>Invitation</p><p>Chers parents, nous avons le plaisir de vous inviter au marché de Noël de l'école, le vendredi 19 décembre à partir de 17 heures. Les élèves de 3e y vendront les objets qu'ils ont fabriqués pendant le cours d'éducation plastique, au profit de leur voyage de fin d'année.</p><p>La direction</p>",
    "verifs": [
     {
      "type": "paragraphe",
      "message": "La date n'est pas alignée à droite.",
      "texte": "Arlon, le 14 décembre",
      "prop": "al",
      "valeur": "droite"
     },
     {
      "type": "paragraphe",
      "message": "Le titre « Invitation » n'est pas centré.",
      "texte": "Invitation",
      "prop": "al",
      "valeur": "centre"
     },
     {
      "type": "paragraphe",
      "message": "Le texte n'est pas justifié.",
      "texte": "Chers parents",
      "prop": "al",
      "valeur": "justifie"
     },
     {
      "type": "paragraphe",
      "message": "La signature n'est pas alignée à droite.",
      "texte": "La direction",
      "prop": "al",
      "valeur": "droite"
     }
    ],
    "points": 4
   }
  ]
 },
 "txt-03-e2": {
  "titre": "Listes et interligne",
  "module": "txt-03",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Cette semaine, nous construisons une maquette du système solaire. Chaque groupe apporte son matériel et suit les étapes ci-dessous.</p><p>Matériel :</p><p>des boules de polystyrène</p><p>de la peinture</p><p>des pics en bois</p><p>Étapes :</p><p>Peindre les planètes</p><p>Laisser sécher</p><p>Fixer les planètes sur le support</p>",
    "verifs": [
     {
      "type": "paragraphe",
      "message": "« des boules de polystyrène » n'est pas dans une liste à puces.",
      "texte": "des boules de polystyrène",
      "prop": "liste",
      "valeur": "puces"
     },
     {
      "type": "paragraphe",
      "message": "« de la peinture » n'est pas dans la liste à puces.",
      "texte": "de la peinture",
      "prop": "liste",
      "valeur": "puces"
     },
     {
      "type": "paragraphe",
      "message": "« des pics en bois » n'est pas dans la liste à puces.",
      "texte": "des pics en bois",
      "prop": "liste",
      "valeur": "puces"
     },
     {
      "type": "paragraphe",
      "message": "« Peindre les planètes » n'est pas dans une liste numérotée.",
      "texte": "Peindre les planètes",
      "prop": "liste",
      "valeur": "numeros"
     },
     {
      "type": "paragraphe",
      "message": "« Laisser sécher » n'est pas numéroté.",
      "texte": "Laisser sécher",
      "prop": "liste",
      "valeur": "numeros"
     },
     {
      "type": "paragraphe",
      "message": "« Fixer les planètes » n'est pas numéroté.",
      "texte": "Fixer les planètes",
      "prop": "liste",
      "valeur": "numeros"
     },
     {
      "type": "paragraphe",
      "message": "Le paragraphe d'introduction n'est pas en interligne 1,5.",
      "texte": "Cette semaine",
      "prop": "il",
      "valeur": 1.5
     }
    ],
    "points": 7
   }
  ]
 },
 "txt-04-e1": {
  "titre": "Structurer avec les titres",
  "module": "txt-04",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Les volcans</p><p>Comment naît un volcan ?</p><p>Sous la croûte terrestre, la roche fondue (le magma) remonte par des fissures et sort à la surface.</p><p>Les volcans célèbres</p><p>Le Vésuve, en Italie, a enseveli la ville de Pompéi en l'an 79.</p>",
    "verifs": [
     {
      "type": "paragraphe",
      "message": "« Les volcans » n'a pas le style Titre 1.",
      "texte": "Les volcans",
      "prop": "t",
      "valeur": "h1"
     },
     {
      "type": "paragraphe",
      "message": "« Comment naît un volcan ? » n'a pas le style Titre 2.",
      "texte": "Comment naît un volcan",
      "prop": "t",
      "valeur": "h2"
     },
     {
      "type": "paragraphe",
      "message": "« Les volcans célèbres » n'a pas le style Titre 2.",
      "texte": "Les volcans célèbres",
      "prop": "t",
      "valeur": "h2"
     },
     {
      "type": "compte",
      "message": "Il doit y avoir un seul Titre 1.",
      "bloc": "h1",
      "n": 1
     }
    ],
    "points": 4
   }
  ]
 },
 "txt-04-e2": {
  "titre": "Le saut de page",
  "module": "txt-04",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Mon exposé sur la Lune</p><p>La Lune tourne autour de la Terre en 27 jours environ. Elle est éclairée par le Soleil.</p><p><br></p><p><br></p><p><br></p><p><br></p><p><br></p><p><br></p><p>Annexe : les sources</p><p>Encyclopédie de la classe, page 112.</p>",
    "verifs": [
     {
      "type": "saut",
      "message": "Il n'y a pas de saut de page juste avant « Annexe : les sources ».",
      "avant": "Annexe : les sources"
     },
     {
      "type": "videsMax",
      "message": "Il reste plusieurs paragraphes vides à la suite.",
      "max": 1
     }
    ],
    "points": 2
   }
  ]
 },
 "txt-05-e1": {
  "titre": "Insérer un tableau",
  "module": "txt-05",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Programme de la semaine</p>",
    "verifs": [
     {
      "type": "tableau",
      "message": "Il n'y a pas de tableau de 2 colonnes et 3 lignes.",
      "lignes": 3,
      "colonnes": 2
     },
     {
      "type": "cellule",
      "message": "La première cellule doit contenir « Jour ».",
      "ligne": 0,
      "colonne": 0,
      "texte": "Jour"
     },
     {
      "type": "cellule",
      "message": "La cellule en haut à droite doit contenir « Activité ».",
      "ligne": 0,
      "colonne": 1,
      "texte": "Activité"
     },
     {
      "type": "cellule",
      "message": "La deuxième ligne doit être « Lundi » | « Piscine ».",
      "ligne": 1,
      "colonne": 1,
      "texte": "Piscine"
     },
     {
      "type": "cellule",
      "message": "La troisième ligne doit être « Mardi » | « Musée ».",
      "ligne": 2,
      "colonne": 1,
      "texte": "Musée"
     },
     {
      "type": "ligneTableau",
      "message": "La première ligne du tableau n'est pas en gras.",
      "ligne": 0,
      "prop": "g",
      "valeur": true
     }
    ],
    "points": 6
   }
  ]
 },
 "txt-05-e2": {
  "titre": "Image et mise en page",
  "module": "txt-05",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Exposé : les planètes</p><p>Par Léa et Théo</p>",
    "verifs": [
     {
      "type": "image",
      "message": "Il n'y a pas d'image de planète centrée.",
      "src": "planete",
      "al": "centre"
     },
     {
      "type": "page",
      "message": "La page n'est pas en orientation paysage.",
      "prop": "orientation",
      "valeur": "paysage"
     },
     {
      "type": "page",
      "message": "Le pied de page ne contient pas « 3e B ».",
      "prop": "pied",
      "valeur": "3e B"
     }
    ],
    "points": 3
   }
  ]
 },
 "dia-01-e1": {
  "titre": "Les parties de l'écran",
  "module": "dia-01",
  "taches": [
   {
    "id": "e1",
    "type": "etiqueter",
    "schema": "medias/interface.svg",
    "zones": [
     {
      "id": "titre",
      "x": 70,
      "y": 3
     },
     {
      "id": "onglets",
      "x": 31,
      "y": 8.6
     },
     {
      "id": "ruban",
      "x": 62,
      "y": 17
     },
     {
      "id": "miniatures",
      "x": 8,
      "y": 70
     },
     {
      "id": "diapo",
      "x": 50,
      "y": 75
     },
     {
      "id": "espace",
      "x": 55,
      "y": 36
     },
     {
      "id": "notes",
      "x": 60,
      "y": 88
     },
     {
      "id": "etat",
      "x": 15,
      "y": 97.6
     }
    ],
    "etiquettes": [
     "Barre de titre",
     "Onglets",
     "Ruban",
     "Volet des miniatures",
     "Diapositive",
     "Espace réservé",
     "Volet des notes",
     "Barre d'état",
     "Règle"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     4,
     5,
     6,
     7
    ],
    "points": 3
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "F5",
     "Maj+F5",
     "Échap",
     "Ctrl+M"
    ],
    "droite": [
     "Lancer le diaporama depuis le début",
     "Lancer depuis la diapositive affichée",
     "Quitter le diaporama",
     "Ajouter une nouvelle diapositive"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Dans le volet des notes",
     "Dans le volet des miniatures (en glissant)",
     "Dans l'onglet Animations"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Titre seul",
     "Deux contenus",
     "Diapositive de titre"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "dia-01-e2": {
  "titre": "Gérer les diapositives",
  "module": "dia-01",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "Le club d'astronomie",
       "sousTitre": "Présentation 2026"
      }
     ]
    },
    "verifs": [
     {
      "type": "nbDiapos",
      "message": "Il faut exactement deux diapositives.",
      "n": 2
     },
     {
      "type": "titreDiapo",
      "message": "La deuxième diapositive n'a pas le titre « Nos activités ».",
      "diapo": 1,
      "texte": "Nos activités"
     },
     {
      "type": "disposition",
      "message": "La diapositive « Nos activités » n'a pas la disposition « Titre et contenu ».",
      "titre": "Nos activités",
      "valeur": "titre-contenu"
     },
     {
      "type": "titreDiapo",
      "message": "La première diapositive doit garder son titre.",
      "diapo": 0,
      "texte": "Le club d'astronomie",
      "garde": true
     }
    ],
    "points": 3
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Les planètes",
       "contenu": [
        "Huit planètes"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Introduction",
       "contenu": [
        "Notre système solaire"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Conclusion",
       "contenu": [
        "Une étoile et huit planètes"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Le Soleil",
       "contenu": [
        "Une étoile"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "titreDiapo",
      "message": "La diapositive 1 doit être « Introduction ».",
      "diapo": 0,
      "texte": "Introduction"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 2 doit être « Le Soleil ».",
      "diapo": 1,
      "texte": "Le Soleil"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 3 doit être « Les planètes ».",
      "diapo": 2,
      "texte": "Les planètes"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 4 doit être « Conclusion ».",
      "diapo": 3,
      "texte": "Conclusion"
     },
     {
      "type": "nbDiapos",
      "message": "Ne supprime aucune diapositive : il en faut quatre.",
      "n": 4,
      "garde": true
     }
    ],
    "points": 4
   },
   {
    "id": "d3",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "Bienvenue"
      },
      {
       "disp": "titre-contenu",
       "titre": "Nos horaires",
       "contenu": [
        "Mercredi : 13 h",
        "Vendredi : 16 h"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Brouillon",
       "contenu": [
        "Texte brouillon à effacer"
       ]
      },
      {
       "disp": "titre-seul",
       "titre": "Merci !"
      }
     ]
    },
    "verifs": [
     {
      "type": "absent",
      "message": "La diapositive « Brouillon » est toujours là.",
      "texte": "brouillon à effacer"
     },
     {
      "type": "nbDiapos",
      "message": "Il doit rester trois diapositives.",
      "n": 3
     },
     {
      "type": "disposition",
      "message": "« Nos horaires » n'a pas la disposition « Deux contenus ».",
      "titre": "Nos horaires",
      "valeur": "deux-contenus"
     }
    ],
    "points": 3
   }
  ]
 },
 "dia-02-e1": {
  "titre": "Puces et niveaux",
  "module": "dia-02",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Le système solaire",
       "contenu": [
        "Les planètes rocheuses",
        "Mercure",
        "Vénus",
        "Les planètes gazeuses",
        "Jupiter",
        "Saturne"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "puce",
      "message": "« Mercure » n'est pas une sous-puce.",
      "texte": "Mercure",
      "niv": 1
     },
     {
      "type": "puce",
      "message": "« Vénus » n'est pas une sous-puce.",
      "texte": "Vénus",
      "niv": 1
     },
     {
      "type": "puce",
      "message": "« Jupiter » n'est pas une sous-puce.",
      "texte": "Jupiter",
      "niv": 1
     },
     {
      "type": "puce",
      "message": "« Saturne » n'est pas une sous-puce.",
      "texte": "Saturne",
      "niv": 1
     },
     {
      "type": "puce",
      "message": "« Les planètes rocheuses » doit rester au premier niveau.",
      "texte": "Les planètes rocheuses",
      "niv": 0,
      "garde": true
     },
     {
      "type": "puce",
      "message": "« Les planètes gazeuses » doit rester au premier niveau.",
      "texte": "Les planètes gazeuses",
      "niv": 0,
      "garde": true
     }
    ],
    "points": 4
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Matériel"
      }
     ]
    },
    "verifs": [
     {
      "type": "puce",
      "message": "Il manque la puce « Un cahier ».",
      "texte": "Un cahier",
      "niv": 0
     },
     {
      "type": "puce",
      "message": "Il manque la puce « Une latte ».",
      "texte": "Une latte",
      "niv": 0
     },
     {
      "type": "puce",
      "message": "Il manque la puce « Un bic ».",
      "texte": "Un bic",
      "niv": 0
     },
     {
      "type": "nbPuces",
      "message": "Il faut exactement trois puces.",
      "titre": "Matériel",
      "n": 3
     }
    ],
    "points": 4
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Tab",
     "Entrée",
     "Maj+Tab"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Une nouvelle puce",
     "Une nouvelle diapositive",
     "Le diaporama démarre"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "dia-02-e2": {
  "titre": "Alléger une diapositive",
  "module": "dia-02",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Les abeilles",
       "contenu": [
        "Les abeilles fabriquent le miel dans la ruche avec le nectar des fleurs qu'elles butinent toute la journée."
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "puce",
      "message": "Il manque la puce « Fabriquent le miel ».",
      "texte": "Fabriquent le miel",
      "niv": 0
     },
     {
      "type": "puce",
      "message": "Il manque la puce « Vivent dans la ruche ».",
      "texte": "Vivent dans la ruche",
      "niv": 0
     },
     {
      "type": "puce",
      "message": "Il manque la puce « Butinent les fleurs ».",
      "texte": "Butinent les fleurs",
      "niv": 0
     },
     {
      "type": "absent",
      "message": "La longue phrase est encore là.",
      "texte": "qu'elles butinent"
     },
     {
      "type": "motsMax",
      "message": "Une puce a plus de 6 mots.",
      "titre": "Les abeilles",
      "max": 6
     }
    ],
    "points": 5
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Consignes",
       "contenu": [
        "Ranger son bureau",
        "Lever la main",
        "Écouter les autres"
       ],
       "taille": 14
      }
     ]
    },
    "verifs": [
     {
      "type": "tailleMin",
      "message": "Un texte de la diapositive fait moins de 28 points.",
      "titre": "Consignes",
      "valeur": 28
     },
     {
      "type": "format",
      "message": "« Écouter les autres » n'est pas en taille 28.",
      "texte": "Écouter les autres",
      "prop": "z",
      "valeur": 28
     }
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Des mots-clés plutôt que des phrases",
     "Un texte d'au moins 24 points",
     "Tout écrire en majuscules",
     "Une seule idée par diapositive"
    ],
    "bonnes": [
     0,
     1,
     3
    ],
    "points": 2
   }
  ]
 },
 "dia-03-e1": {
  "titre": "Thème, arrière-plan et contraste",
  "module": "dia-03",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "La forêt",
       "sousTitre": "Exposé de sciences"
      },
      {
       "disp": "titre-contenu",
       "titre": "Les arbres",
       "contenu": [
        "Le chêne",
        "Le hêtre"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Les animaux",
       "contenu": [
        "Le cerf",
        "Le renard"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "theme",
      "message": "Le thème « Canopée » n'est pas appliqué.",
      "valeur": "canopee"
     },
     {
      "type": "nbDiapos",
      "message": "Ne supprime aucune diapositive.",
      "n": 3,
      "garde": true
     }
    ],
    "points": 1
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Introduction",
       "contenu": [
        "Le sujet"
       ]
      },
      {
       "disp": "titre-seul",
       "titre": "Questions ?"
      }
     ]
    },
    "verifs": [
     {
      "type": "fond",
      "message": "La diapositive « Questions ? » n'a pas l'arrière-plan Bleu pâle.",
      "titre": "Questions",
      "valeur": "#e0f2fe"
     },
     {
      "type": "fond",
      "message": "La diapositive « Introduction » doit garder son arrière-plan blanc.",
      "titre": "Introduction",
      "valeur": "#ffffff",
      "garde": true
     }
    ],
    "points": 1
   },
   {
    "id": "d3",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Nos sorties",
       "contenu": [
        "Le musée",
        "La piscine"
       ],
       "fond": "#1e293b"
      }
     ]
    },
    "verifs": [
     {
      "type": "contraste",
      "message": "Un texte ne se lit pas bien sur son fond.",
      "titre": "Nos sorties",
      "min": 4.5
     }
    ],
    "points": 1
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Jaune",
     "Bleu marine",
     "Gris très clair"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "dia-03-e2": {
  "titre": "Images et formes",
  "module": "dia-03",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Notre école",
       "contenu": [
        "Plus de 500 élèves",
        "Un grand jardin"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "objet",
      "message": "Il n'y a pas d'image de l'école.",
      "titre": "Notre école",
      "objet": "image",
      "src": "ecole"
     },
     {
      "type": "dansDiapo",
      "message": "Un objet dépasse de la diapositive.",
      "titre": "Notre école"
     }
    ],
    "points": 2
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Le club photo",
       "contenu": [
        "Le mardi à midi",
        "Local 12"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "objet",
      "message": "Il n'y a pas d'étoile avec le texte « Nouveau ! ».",
      "titre": "Le club photo",
      "objet": "forme",
      "forme": "etoile",
      "texte": "Nouveau"
     }
    ],
    "points": 1
   },
   {
    "id": "d3",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-seul",
       "titre": "Par ici !",
       "objets": [
        {
         "t": "forme",
         "forme": "fleche",
         "texte": "Suite",
         "x": 30,
         "y": 40,
         "l": 40,
         "h": 30
        }
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "objet",
      "message": "La flèche n'est pas verte.",
      "titre": "Par ici",
      "objet": "forme",
      "forme": "fleche",
      "rempl": "#00b050"
     },
     {
      "type": "objet",
      "message": "La flèche doit garder son texte « Suite ».",
      "titre": "Par ici",
      "objet": "forme",
      "forme": "fleche",
      "texte": "Suite",
      "garde": true
     }
    ],
    "points": 1
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Mettre au premier plan",
     "Mettre à l'arrière-plan",
     "Supprimer l'image"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "dia-04-e1": {
  "titre": "Les transitions",
  "module": "dia-04",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "Les saisons"
      },
      {
       "disp": "titre-contenu",
       "titre": "Le printemps",
       "contenu": [
        "Les fleurs"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "L'été",
       "contenu": [
        "Le soleil"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "transition",
      "message": "Toutes les diapositives n'ont pas la transition « Fondu ».",
      "tous": true,
      "valeur": "fondu"
     }
    ],
    "points": 1
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "Bienvenue",
       "sousTitre": "Journée portes ouvertes"
      },
      {
       "disp": "titre-contenu",
       "titre": "Au programme",
       "contenu": [
        "Visite",
        "Ateliers"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "auto",
      "message": "« Bienvenue » ne passe pas seule après 5 secondes.",
      "titre": "Bienvenue",
      "valeur": 5
     }
    ],
    "points": 1
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Transition",
     "Animation",
     "Aperçu",
     "Appliquer partout"
    ],
    "droite": [
     "Effet entre deux diapositives",
     "Effet sur un objet d'une diapositive",
     "Voir l'effet sans lancer le diaporama",
     "Même effet pour toutes les diapositives"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   }
  ]
 },
 "dia-04-e2": {
  "titre": "Les animations",
  "module": "dia-04",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Devinette",
       "contenu": [
        "Qu'est-ce qui a des dents mais ne mord pas ?"
       ],
       "objets": [
        {
         "t": "texte",
         "role": "libre",
         "texte": "Un peigne !",
         "x": 30,
         "y": 75,
         "l": 40,
         "h": 14
        }
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "animation",
      "message": "« Un peigne ! » n'a pas l'animation « Zoom » au clic.",
      "titre": "Devinette",
      "texte": "Un peigne",
      "effet": "zoom",
      "decl": "clic"
     }
    ],
    "points": 1
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-seul",
       "titre": "Les trois états de l'eau",
       "objets": [
        {
         "t": "texte",
         "role": "libre",
         "texte": "Gazeux",
         "x": 68,
         "y": 45,
         "l": 24,
         "h": 12
        },
        {
         "t": "texte",
         "role": "libre",
         "texte": "Solide",
         "x": 8,
         "y": 45,
         "l": 24,
         "h": 12
        },
        {
         "t": "texte",
         "role": "libre",
         "texte": "Liquide",
         "x": 38,
         "y": 45,
         "l": 24,
         "h": 12
        }
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "animation",
      "message": "« Solide » n'a pas l'animation « Entrée ».",
      "titre": "états",
      "texte": "Solide",
      "effet": "entree"
     },
     {
      "type": "animation",
      "message": "« Liquide » n'a pas l'animation « Entrée ».",
      "titre": "états",
      "texte": "Liquide",
      "effet": "entree"
     },
     {
      "type": "animation",
      "message": "« Gazeux » n'a pas l'animation « Entrée ».",
      "titre": "états",
      "texte": "Gazeux",
      "effet": "entree"
     },
     {
      "type": "ordreAnim",
      "message": "« Solide » doit apparaître avant « Liquide ».",
      "titre": "états",
      "premier": "Solide",
      "second": "Liquide"
     },
     {
      "type": "ordreAnim",
      "message": "« Liquide » doit apparaître avant « Gazeux ».",
      "titre": "états",
      "premier": "Liquide",
      "second": "Gazeux"
     }
    ],
    "points": 5
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "quand je clique",
     "toute seule, juste après l'animation d'avant",
     "en même temps que l'animation d'avant"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "dia-05-e1": {
  "titre": "La structure d'un exposé",
  "module": "dia-05",
  "taches": [
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Conclusion",
     "Diapositive de titre",
     "Merci ! Des questions ?",
     "Développement (une diapositive par idée)",
     "Sources",
     "Sommaire"
    ],
    "ordre": [
     1,
     5,
     3,
     0,
     4,
     2
    ],
    "points": 2
   },
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Conclusion",
       "contenu": [
        "Des reptiles géants"
       ]
      },
      {
       "disp": "titre",
       "titre": "Les dinosaures",
       "sousTitre": "Exposé d'histoire"
      },
      {
       "disp": "titre-contenu",
       "titre": "Sources",
       "contenu": [
        "Le grand livre des dinosaures"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Sommaire",
       "contenu": [
        "Leur disparition",
        "Conclusion"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Leur disparition",
       "contenu": [
        "Une météorite"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "titreDiapo",
      "message": "La diapositive 1 doit être celle du titre « Les dinosaures ».",
      "diapo": 0,
      "texte": "Les dinosaures"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 2 doit être « Sommaire ».",
      "diapo": 1,
      "texte": "Sommaire"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 3 doit être « Leur disparition ».",
      "diapo": 2,
      "texte": "Leur disparition"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 4 doit être « Conclusion ».",
      "diapo": 3,
      "texte": "Conclusion"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 5 doit être « Sources ».",
      "diapo": 4,
      "texte": "Sources"
     }
    ],
    "points": 5
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "Les volcans"
      },
      {
       "disp": "titre-contenu",
       "titre": "Conclusion",
       "contenu": [
        "La Terre est vivante"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "titreDiapo",
      "message": "La troisième diapositive doit s'appeler « Sources ».",
      "diapo": 2,
      "texte": "Sources"
     },
     {
      "type": "puce",
      "message": "Il manque la puce « Encyclopédie des volcans, 2024 ».",
      "texte": "Encyclopédie des volcans",
      "niv": 0,
      "titre": "Sources"
     },
     {
      "type": "nbDiapos",
      "message": "Il faut trois diapositives.",
      "n": 3
     }
    ],
    "points": 3
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Dans les notes du présentateur",
     "Sur la diapositive, en tout petit",
     "Dans le titre"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "dia-05-e2": {
  "titre": "Notes et diaporama",
  "module": "dia-05",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "Les volcans"
      },
      {
       "disp": "titre-contenu",
       "titre": "L'éruption",
       "contenu": [
        "Lave",
        "Cendres"
       ]
      },
      {
       "disp": "titre-seul",
       "titre": "Merci !"
      }
     ]
    },
    "verifs": [
     {
      "type": "notes",
      "message": "Les notes de « L'éruption » ne contiennent pas « Montrer la vidéo ».",
      "titre": "L'éruption",
      "texte": "Montrer la vidéo"
     }
    ],
    "points": 1
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Introduction",
       "contenu": [
        "Le sujet"
       ]
      },
      {
       "disp": "titre-seul",
       "titre": "Bonus"
      },
      {
       "disp": "titre-seul",
       "titre": "Merci !"
      }
     ]
    },
    "verifs": [
     {
      "type": "masquee",
      "message": "La diapositive « Bonus » n'est pas masquée.",
      "titre": "Bonus",
      "valeur": true
     },
     {
      "type": "masquee",
      "message": "« Introduction » ne doit pas être masquée.",
      "titre": "Introduction",
      "valeur": false,
      "garde": true
     }
    ],
    "points": 1
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "F5",
     "Maj+F5",
     "Échap",
     "←"
    ],
    "droite": [
     "Démarrer depuis le début",
     "Démarrer depuis la diapositive affichée",
     "Quitter",
     "Revenir à la diapositive précédente"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "regarde le public",
     "lis mes diapositives mot à mot, dos à la classe",
     "parle fort et lentement",
     "me suis entraîné avec un chronomètre"
    ],
    "bonnes": [
     0,
     2,
     3
    ],
    "points": 2
   }
  ]
 },
 "blo-01-e1": {
  "titre": "Au démarrage et toujours",
  "module": "blo-01",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Les 25 LED",
     "Les boutons A et B",
     "Le capteur de température",
     "La radio"
    ],
    "droite": [
     "Afficher des nombres et des dessins",
     "Réagir quand on appuie",
     "Mesurer la chaleur",
     "Envoyer des messages à une autre carte"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Il exécute ses blocs une seule fois, quand la carte s'allume",
     "Il répète ses blocs sans fin",
     "Il attend qu'on appuie sur A"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 2000,
    "tolerance": 0,
    "points": 1,
    "unite": "ms"
   },
   {
    "id": "p1",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "La carte n'affiche pas le cœur.",
      "attendu": [
       "HEART"
      ]
     }
    ],
    "points": 1,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "categories": [
     "base"
    ]
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "La carte doit afficher 42, puis OK.",
      "attendu": [
       "42",
       "OK"
      ]
     }
    ],
    "points": 1,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "categories": [
     "base"
    ]
   }
  ]
 },
 "blo-01-e2": {
  "titre": "Des animations avec des pauses",
  "module": "blo-01",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "Les icônes content et triste ne se suivent pas en boucle.",
      "attendu": [
       "HAPPY",
       "SAD",
       "HAPPY",
       "SAD"
      ]
     },
     {
      "type": "structure",
      "message": "Il faut utiliser « toujours ».",
      "contient": "appel:basic.forever",
      "min": 1
     },
     {
      "type": "structure",
      "message": "Il manque les pauses.",
      "contient": "appel:basic.pause",
      "min": 2
     }
    ],
    "points": 3,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "categories": [
     "base"
    ]
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "Il faut « Bonjour » puis la flèche nord.",
      "attendu": [
       "BONJOUR",
       "NORTH"
      ]
     },
     {
      "type": "leds",
      "message": "L'écran n'est pas effacé à la fin.",
      "allumees": [],
      "exactes": true
     }
    ],
    "points": 2,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "categories": [
     "base"
    ]
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Le cœur qui bat lentement",
     "Presque toujours le même dessin, le changement est trop rapide pour l'œil",
     "Rien du tout"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "blo-02-e1": {
  "titre": "Les boutons A et B",
  "module": "blo-02",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "Le bouton A n'affiche pas « oui ».",
      "attendu": [
       "YES"
      ],
      "scenario": {
       "evenements": [
        {
         "t": 500,
         "bouton": "A"
        }
       ]
      }
     },
     {
      "type": "affichages",
      "message": "Le bouton B n'affiche pas « non ».",
      "attendu": [
       "NO"
      ],
      "scenario": {
       "evenements": [
        {
         "t": 500,
         "bouton": "B"
        }
       ]
      }
     },
     {
      "type": "affichages",
      "message": "B puis A doit afficher « non » puis « oui ».",
      "attendu": [
       "NO",
       "YES"
      ],
      "scenario": {
       "evenements": [
        {
         "t": 500,
         "bouton": "B"
        },
        {
         "t": 2500,
         "bouton": "A"
        }
       ]
      }
     }
    ],
    "points": 3,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": []
     }
    },
    "categories": [
     "base",
     "entrees"
    ]
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "Secouer n'affiche pas l'icône surpris.",
      "attendu": [
       "SURPRISED"
      ],
      "scenario": {
       "evenements": [
        {
         "t": 500,
         "geste": "secouer"
        }
       ]
      }
     },
     {
      "type": "sons",
      "message": "Secouer ne joue aucun son.",
      "min": 1,
      "scenario": {
       "evenements": [
        {
         "t": 500,
         "geste": "secouer"
        }
       ]
      }
     }
    ],
    "points": 2,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": []
     }
    },
    "categories": [
     "base",
     "entrees",
     "musique"
    ]
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Le cœur s'affiche",
     "Rien : la carte attend qu'on appuie sur A",
     "Une erreur"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "blo-02-e2": {
  "titre": "Les capteurs",
  "module": "blo-02",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "Avec 23 °C, la carte doit afficher 23 après un appui sur A.",
      "attendu": [
       "23"
      ],
      "scenario": {
       "capteurs": {
        "temperature": 23
       },
       "evenements": [
        {
         "t": 300,
         "bouton": "A"
        }
       ]
      }
     },
     {
      "type": "affichages",
      "message": "Avec 8 °C, la carte doit afficher 8.",
      "attendu": [
       "8"
      ],
      "scenario": {
       "capteurs": {
        "temperature": 8
       },
       "evenements": [
        {
         "t": 300,
         "bouton": "A"
        }
       ]
      }
     }
    ],
    "points": 2,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": []
     }
    },
    "categories": [
     "base",
     "entrees"
    ]
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "Avec une lumière de 200, la carte doit afficher 200.",
      "attendu": [
       "200"
      ],
      "scenario": {
       "capteurs": {
        "lumiere": 200
       },
       "evenements": [
        {
         "t": 300,
         "logo": true
        }
       ]
      }
     },
     {
      "type": "sons",
      "message": "La note Do n'est pas jouée.",
      "notes": [
       262
      ],
      "scenario": {
       "evenements": [
        {
         "t": 300,
         "logo": true
        }
       ]
      }
     }
    ],
    "points": 2,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": []
     }
    },
    "categories": [
     "base",
     "entrees",
     "musique"
    ]
   },
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Entrée (la carte reçoit une information)",
     "Sortie (la carte agit)"
    ],
    "elements": [
     "Bouton A",
     "Haut-parleur",
     "Capteur de lumière",
     "LED",
     "Accéléromètre",
     "Moteur du robot"
    ],
    "solution": [
     0,
     1,
     0,
     1,
     0,
     1
    ],
    "points": 2
   }
  ]
 },
 "blo-03-e1": {
  "titre": "Le compteur",
  "module": "blo-03",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "Après trois appuis sur A, la carte doit afficher 1, 2 puis 3.",
      "attendu": [
       "1",
       "2",
       "3"
      ],
      "scenario": {
       "evenements": [
        {
         "t": 300,
         "bouton": "A"
        },
        {
         "t": 2000,
         "bouton": "A"
        },
        {
         "t": 3700,
         "bouton": "A"
        }
       ]
      }
     }
    ],
    "points": 1,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "categories": [
     "base",
     "entrees",
     "variables"
    ]
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "A, A, B, A doit afficher 1, 2, 0, 1.",
      "attendu": [
       "1",
       "2",
       "0",
       "1"
      ],
      "scenario": {
       "evenements": [
        {
         "t": 300,
         "bouton": "A"
        },
        {
         "t": 2000,
         "bouton": "A"
        },
        {
         "t": 3700,
         "bouton": "B"
        },
        {
         "t": 5400,
         "bouton": "A"
        }
       ]
      }
     }
    ],
    "points": 1,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "inputs": {
         "CORPS": {
          "block": {
           "type": "variables_set",
           "fields": {
            "VAR": {
             "id": "score"
            }
           },
           "inputs": {
            "VALUE": {
             "shadow": {
              "type": "math_number",
              "fields": {
               "NUM": 0
              }
             }
            }
           }
          }
         }
        },
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_quand_bouton",
        "fields": {
         "BOUTON": "A"
        },
        "inputs": {
         "CORPS": {
          "block": {
           "type": "math_change",
           "fields": {
            "VAR": {
             "id": "score"
            }
           },
           "inputs": {
            "DELTA": {
             "shadow": {
              "type": "math_number",
              "fields": {
               "NUM": 1
              }
             }
            }
           },
           "next": {
            "block": {
             "type": "mb_montrer_nombre",
             "inputs": {
              "NOMBRE": {
               "block": {
                "type": "variables_get",
                "fields": {
                 "VAR": {
                  "id": "score"
                 }
                }
               }
              }
             }
            }
           }
          }
         }
        },
        "x": 320,
        "y": 20
       }
      ]
     },
     "variables": [
      {
       "name": "score",
       "id": "score"
      }
     ]
    },
    "categories": [
     "base",
     "entrees",
     "variables"
    ]
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "10",
     "5",
     "8"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "p3",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "structure",
      "message": "Il faut le bloc « choisir au hasard ».",
      "contient": "appel:randint",
      "min": 1
     },
     {
      "type": "structure",
      "message": "Il faut réagir quand on secoue la carte.",
      "contient": "appel:input.on_gesture",
      "min": 1
     },
     {
      "type": "sansErreur",
      "message": "Le programme ne doit pas s'arrêter sur une erreur.",
      "scenario": {
       "evenements": [
        {
         "t": 300,
         "geste": "secouer"
        }
       ]
      }
     }
    ],
    "points": 3,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": []
     }
    },
    "categories": [
     "base",
     "entrees",
     "maths"
    ]
   }
  ]
 },
 "blo-03-e2": {
  "titre": "Si… sinon",
  "module": "blo-03",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "Dans le noir (lumière 10), il faut l'icône endormi.",
      "attendu": [
       "ASLEEP"
      ],
      "scenario": {
       "capteurs": {
        "lumiere": 10
       },
       "duree": 2000
      }
     },
     {
      "type": "affichages",
      "message": "En pleine lumière (200), il faut l'icône content.",
      "attendu": [
       "HAPPY"
      ],
      "scenario": {
       "capteurs": {
        "lumiere": 200
       },
       "duree": 2000
      }
     },
     {
      "type": "affichages",
      "message": "À 50 tout juste, ce n'est plus « plus petit que 50 » : il faut content.",
      "attendu": [
       "HAPPY"
      ],
      "scenario": {
       "capteurs": {
        "lumiere": 50
       },
       "duree": 2000
      }
     }
    ],
    "points": 3,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "categories": [
     "base",
     "entrees",
     "logique"
    ]
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "À 35 °C, il faut CHAUD.",
      "attendu": [
       "CHAUD"
      ],
      "scenario": {
       "capteurs": {
        "temperature": 35
       },
       "evenements": [
        {
         "t": 200,
         "bouton": "A"
        }
       ]
      }
     },
     {
      "type": "affichages",
      "message": "À 30 °C pile, il faut CHAUD (au moins 30).",
      "attendu": [
       "CHAUD"
      ],
      "scenario": {
       "capteurs": {
        "temperature": 30
       },
       "evenements": [
        {
         "t": 200,
         "bouton": "A"
        }
       ]
      }
     },
     {
      "type": "affichages",
      "message": "À 2 °C, il faut FROID.",
      "attendu": [
       "FROID"
      ],
      "scenario": {
       "capteurs": {
        "temperature": 2
       },
       "evenements": [
        {
         "t": 200,
         "bouton": "A"
        }
       ]
      }
     },
     {
      "type": "affichages",
      "message": "À 20 °C, il faut OK.",
      "attendu": [
       "OK"
      ],
      "scenario": {
       "capteurs": {
        "temperature": 20
       },
       "evenements": [
        {
         "t": 200,
         "bouton": "A"
        }
       ]
      }
     }
    ],
    "points": 4,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": []
     }
    },
    "categories": [
     "base",
     "entrees",
     "logique",
     "texte"
    ]
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "il fait plus de 20 °C OU il fait sombre",
     "il fait plus de 20 °C ET il fait sombre",
     "il fait 20 °C pile"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "blo-04-e1": {
  "titre": "Répéter et compter",
  "module": "blo-04",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "Le cœur ne s'affiche pas trois fois.",
      "attendu": [
       "HEART",
       "HEART",
       "HEART"
      ]
     },
     {
      "type": "structure",
      "message": "Il faut une boucle « répéter ».",
      "contient": "for",
      "min": 1
     },
     {
      "type": "structure",
      "message": "Un seul bloc « montrer l'icône » : c'est la boucle qui répète !",
      "contient": "appel:basic.show_icon",
      "min": 1,
      "max": 1,
      "garde": true
     }
    ],
    "points": 2,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "categories": [
     "base",
     "boucles"
    ]
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "affichages",
      "message": "La carte doit afficher 0, 1, 2, 3, 4, 5.",
      "attendu": [
       "0",
       "1",
       "2",
       "3",
       "4",
       "5"
      ],
      "exact": true
     },
     {
      "type": "structure",
      "message": "Il faut une boucle « pour ».",
      "contient": "for-range",
      "min": 1
     },
     {
      "type": "structure",
      "message": "Un seul bloc « montrer nombre ».",
      "contient": "appel:basic.show_number",
      "min": 1,
      "max": 1,
      "garde": true
     }
    ],
    "points": 2,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "categories": [
     "base",
     "boucles",
     "variables"
    ]
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "4",
     "5",
     "0"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "répéter 10 fois",
     "tant que",
     "pour index de 0 à 4"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "blo-04-e2": {
  "titre": "Dessiner avec les LED",
  "module": "blo-04",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "leds",
      "message": "La colonne du milieu n'est pas allumée (et seulement elle).",
      "allumees": [
       "2,0",
       "2,1",
       "2,2",
       "2,3",
       "2,4"
      ],
      "exactes": true
     },
     {
      "type": "structure",
      "message": "Il faut une boucle « pour ».",
      "contient": "for-range",
      "min": 1
     }
    ],
    "points": 2,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "categories": [
     "base",
     "led",
     "boucles",
     "variables"
    ]
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "leds",
      "message": "La diagonale n'est pas allumée (et seulement elle).",
      "allumees": [
       "0,0",
       "1,1",
       "2,2",
       "3,3",
       "4,4"
      ],
      "exactes": true
     },
     {
      "type": "structure",
      "message": "Il faut une boucle « pour ».",
      "contient": "for-range",
      "min": 1
     }
    ],
    "points": 2,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "categories": [
     "base",
     "led",
     "boucles",
     "variables"
    ]
   },
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 4,
    "tolerance": 0,
    "points": 1
   }
  ]
 },
 "blo-05-e1": {
  "titre": "Le rover",
  "module": "blo-05",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "rover",
      "message": "Le rover n'atteint pas la zone d'arrivée.",
      "zone": "arrivee",
      "scenario": {
       "arene": {
        "l": 200,
        "h": 150,
        "depart": {
         "x": 20,
         "y": 75,
         "cap": 0
        },
        "zones": [
         {
          "id": "arrivee",
          "x": 120,
          "y": 75,
          "r": 15
         }
        ]
       }
      }
     },
     {
      "type": "rover",
      "message": "Le rover ne s'arrête pas à la fin.",
      "arret": true,
      "scenario": {
       "arene": {
        "l": 200,
        "h": 150,
        "depart": {
         "x": 20,
         "y": 75,
         "cap": 0
        },
        "zones": [
         {
          "id": "arrivee",
          "x": 120,
          "y": 75,
          "r": 15
         }
        ]
       }
      }
     }
    ],
    "points": 2,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "monde": {
     "arene": {
      "l": 200,
      "h": 150,
      "depart": {
       "x": 20,
       "y": 75,
       "cap": 0
      },
      "zones": [
       {
        "id": "arrivee",
        "x": 120,
        "y": 75,
        "r": 15
       }
      ]
     }
    },
    "categories": [
     "base",
     "rover"
    ]
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "rover",
      "message": "Le rover ne s'arrête pas près du mur (mur à 1,5 m).",
      "zone": "pres-du-mur",
      "arret": true,
      "scenario": {
       "arene": {
        "l": 220,
        "h": 150,
        "depart": {
         "x": 20,
         "y": 75,
         "cap": 0
        },
        "murs": [
         {
          "x": 170,
          "y": 20,
          "l": 10,
          "h": 110
         }
        ],
        "zones": [
         {
          "id": "pres-du-mur",
          "x": 150,
          "y": 75,
          "r": 13
         }
        ]
       },
       "duree": 12000
      }
     },
     {
      "type": "rover",
      "message": "Le rover touche le mur.",
      "sansCollision": true,
      "scenario": {
       "arene": {
        "l": 220,
        "h": 150,
        "depart": {
         "x": 20,
         "y": 75,
         "cap": 0
        },
        "murs": [
         {
          "x": 170,
          "y": 20,
          "l": 10,
          "h": 110
         }
        ],
        "zones": [
         {
          "id": "pres-du-mur",
          "x": 150,
          "y": 75,
          "r": 13
         }
        ]
       },
       "duree": 12000
      }
     },
     {
      "type": "rover",
      "message": "Avec le mur plus près (1 m), le rover ne s'arrête pas devant lui : utilise le capteur de distance, pas un temps fixe.",
      "zone": "pres-du-mur",
      "arret": true,
      "sansCollision": true,
      "scenario": {
       "arene": {
        "l": 220,
        "h": 150,
        "depart": {
         "x": 20,
         "y": 75,
         "cap": 0
        },
        "murs": [
         {
          "x": 120,
          "y": 20,
          "l": 10,
          "h": 110
         }
        ],
        "zones": [
         {
          "id": "pres-du-mur",
          "x": 100,
          "y": 75,
          "r": 13
         }
        ]
       },
       "duree": 12000
      }
     }
    ],
    "points": 3,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "monde": {
     "arene": {
      "l": 220,
      "h": 150,
      "depart": {
       "x": 20,
       "y": 75,
       "cap": 0
      },
      "murs": [
       {
        "x": 170,
        "y": 20,
        "l": 10,
        "h": 110
       }
      ],
      "zones": [
       {
        "id": "pres-du-mur",
        "x": 150,
        "y": 75,
        "r": 13
       }
      ]
     },
     "duree": 12000
    },
    "categories": [
     "base",
     "logique",
     "rover"
    ]
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Il tourne vers la droite en avançant",
     "Il tourne vers la gauche en avançant",
     "Il recule"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "blo-05-e2": {
  "titre": "Le drone",
  "module": "blo-05",
  "taches": [
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Avancer de 100 cm",
     "Armer les moteurs",
     "Atterrir",
     "Décoller"
    ],
    "ordre": [
     1,
     3,
     0,
     2
    ],
    "points": 2
   },
   {
    "id": "p1",
    "type": "programme",
    "langage": "blocs",
    "verifs": [
     {
      "type": "drone",
      "message": "Le drone ne passe pas par la balise.",
      "balises": [
       "balise"
      ],
      "scenario": {
       "espace": {
        "l": 400,
        "h": 240,
        "depart": {
         "x": 60,
         "y": 120
        },
        "plafond": 220,
        "balises": [
         {
          "id": "balise",
          "x": 210,
          "y": 120,
          "z": 80,
          "r": 25
         }
        ],
        "piste": {
         "x": 360,
         "y": 120,
         "r": 30
        }
       },
       "duree": 20000
      }
     },
     {
      "type": "drone",
      "message": "Le drone ne se pose pas sur la piste.",
      "pose": true,
      "surPiste": {
       "x": 360,
       "y": 120,
       "r": 30
      },
      "scenario": {
       "espace": {
        "l": 400,
        "h": 240,
        "depart": {
         "x": 60,
         "y": 120
        },
        "plafond": 220,
        "balises": [
         {
          "id": "balise",
          "x": 210,
          "y": 120,
          "z": 80,
          "r": 25
         }
        ],
        "piste": {
         "x": 360,
         "y": 120,
         "r": 30
        }
       },
       "duree": 20000
      }
     },
     {
      "type": "drone",
      "message": "Le drone s'est écrasé.",
      "sansCrash": true,
      "scenario": {
       "espace": {
        "l": 400,
        "h": 240,
        "depart": {
         "x": 60,
         "y": 120
        },
        "plafond": 220,
        "balises": [
         {
          "id": "balise",
          "x": 210,
          "y": 120,
          "z": 80,
          "r": 25
         }
        ],
        "piste": {
         "x": 360,
         "y": 120,
         "r": 30
        }
       },
       "duree": 20000
      }
     }
    ],
    "points": 3,
    "depart": {
     "blocks": {
      "languageVersion": 0,
      "blocks": [
       {
        "type": "mb_au_demarrage",
        "x": 20,
        "y": 20
       },
       {
        "type": "mb_toujours",
        "x": 320,
        "y": 20
       }
      ]
     }
    },
    "monde": {
     "espace": {
      "l": 400,
      "h": 240,
      "depart": {
       "x": 60,
       "y": 120
      },
      "plafond": 220,
      "balises": [
       {
        "id": "balise",
        "x": 210,
        "y": 120,
        "z": 80,
        "r": 25
       }
      ],
      "piste": {
       "x": 360,
       "y": 120,
       "r": 30
      }
     },
     "duree": 20000
    },
    "categories": [
     "base",
     "drone"
    ]
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "C'est une sécurité : il ne démarre pas par accident",
     "Pour charger la batterie",
     "Pour allumer la caméra"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "mpy-01-e1": {
  "titre": "Lire un programme en Python",
  "module": "mpy-01",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "montrer nombre 7",
     "pause (ms) 200",
     "effacer l'écran",
     "allumer x 1 y 4"
    ],
    "droite": [
     "basic.show_number(7)",
     "basic.pause(200)",
     "basic.clear_screen()",
     "led.plot(1, 4)"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Elle demande à la carte de répéter on_forever sans fin",
     "Elle affiche le mot forever",
     "Elle arrête le programme"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "p1",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "affichages",
      "message": "La carte doit afficher content, puis 2026.",
      "attendu": [
       "HAPPY",
       "2026"
      ]
     }
    ],
    "points": 1,
    "depart": "# Écris ton programme ici\n"
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "affichages",
      "message": "Le bouton B n'affiche pas « B ».",
      "attendu": [
       "B"
      ],
      "scenario": {
       "evenements": [
        {
         "t": 300,
         "bouton": "B"
        }
       ]
      }
     },
     {
      "type": "affichages",
      "message": "Le bouton A doit continuer à afficher « A ».",
      "attendu": [
       "A"
      ],
      "scenario": {
       "evenements": [
        {
         "t": 300,
         "bouton": "A"
        }
       ]
      }
     }
    ],
    "points": 2,
    "depart": "def on_button_pressed_a():\n    basic.show_string(\"A\")\ninput.on_button_pressed(Button.A, on_button_pressed_a)\n"
   }
  ]
 },
 "mpy-01-e2": {
  "titre": "Corriger les erreurs",
  "module": "mpy-01",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "affichages",
      "message": "Le cœur ne s'affiche pas.",
      "attendu": [
       "HEART"
      ]
     },
     {
      "type": "structure",
      "message": "Il faut garder basic.forever.",
      "contient": "appel:basic.forever",
      "min": 1
     }
    ],
    "points": 2,
    "depart": "def on_forever()\n    basic.show_icon(IconNames.HEART)\nbasic.forever(on_forever)\n"
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "affichages",
      "message": "Il faut « Salut » puis 5.",
      "attendu": [
       "SALUT",
       "5"
      ]
     }
    ],
    "points": 1,
    "depart": "basic.show_string(\"Salut)\nBasic.show_number(5)\n"
   },
   {
    "id": "p3",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "affichages",
      "message": "Le bouton A doit afficher 1 puis 2.",
      "attendu": [
       "1",
       "2"
      ],
      "exact": true,
      "scenario": {
       "evenements": [
        {
         "t": 300,
         "bouton": "A"
        }
       ]
      }
     }
    ],
    "points": 1,
    "depart": "def on_button_pressed_a():\n    basic.show_number(1)\nbasic.show_number(2)\ninput.on_button_pressed(Button.A, on_button_pressed_a)\n"
   }
  ]
 },
 "mpy-02-e1": {
  "titre": "Variables et conditions",
  "module": "mpy-02",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "affichages",
      "message": "A, A, B doit afficher 1, 2, 1.",
      "attendu": [
       "1",
       "2",
       "1"
      ],
      "scenario": {
       "evenements": [
        {
         "t": 300,
         "bouton": "A"
        },
        {
         "t": 2000,
         "bouton": "A"
        },
        {
         "t": 3700,
         "bouton": "B"
        }
       ]
      }
     }
    ],
    "points": 1,
    "depart": "score = 0\ndef on_button_pressed_a():\n    score += 1\n    basic.show_number(score)\ninput.on_button_pressed(Button.A, on_button_pressed_a)\n"
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "affichages",
      "message": "À 10°, il faut N.",
      "attendu": [
       "N"
      ],
      "scenario": {
       "capteurs": {
        "boussole": 10
       },
       "evenements": [
        {
         "t": 200,
         "bouton": "A"
        }
       ]
      }
     },
     {
      "type": "affichages",
      "message": "À 340°, il faut N.",
      "attendu": [
       "N"
      ],
      "scenario": {
       "capteurs": {
        "boussole": 340
       },
       "evenements": [
        {
         "t": 200,
         "bouton": "A"
        }
       ]
      }
     },
     {
      "type": "affichages",
      "message": "À 180°, il faut la flèche sud.",
      "attendu": [
       "SOUTH"
      ],
      "scenario": {
       "capteurs": {
        "boussole": 180
       },
       "evenements": [
        {
         "t": 200,
         "bouton": "A"
        }
       ]
      }
     },
     {
      "type": "structure",
      "message": "Il faut « or » pour combiner les deux conditions.",
      "contient": "or",
      "min": 1
     }
    ],
    "points": 4,
    "depart": ""
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "if x = 3:",
     "if x == 3:",
     "if x === 3"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "mpy-02-e2": {
  "titre": "Les boucles",
  "module": "mpy-02",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "affichages",
      "message": "Il faut 10, 8, 6, 4, 2.",
      "attendu": [
       "10",
       "8",
       "6",
       "4",
       "2"
      ],
      "exact": true
     },
     {
      "type": "structure",
      "message": "Il faut for … in range(…).",
      "contient": "for-range",
      "min": 1
     },
     {
      "type": "structure",
      "message": "Une seule ligne basic.show_number.",
      "contient": "appel:basic.show_number",
      "min": 1,
      "max": 1,
      "garde": true
     }
    ],
    "points": 2,
    "depart": ""
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "leds",
      "message": "Le tour de l'écran n'est pas allumé (et seulement lui).",
      "allumees": [
       "0,0",
       "0,1",
       "0,2",
       "0,3",
       "0,4",
       "1,0",
       "1,4",
       "2,0",
       "2,4",
       "3,0",
       "3,4",
       "4,0",
       "4,1",
       "4,2",
       "4,3",
       "4,4"
      ],
      "exactes": true
     },
     {
      "type": "structure",
      "message": "Il faut une boucle for.",
      "contient": "for",
      "min": 1
     }
    ],
    "points": 2,
    "depart": ""
   },
   {
    "id": "p3",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "affichages",
      "message": "Il faut afficher 128.",
      "attendu": [
       "128"
      ]
     },
     {
      "type": "structure",
      "message": "Il faut une boucle while.",
      "contient": "while",
      "min": 1
     }
    ],
    "points": 2,
    "depart": ""
   }
  ]
 },
 "mpy-03-e1": {
  "titre": "Mes propres fonctions",
  "module": "mpy-03",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "affichages",
      "message": "A doit faire clignoter le cœur 2 fois.",
      "attendu": [
       "HEART",
       "HEART"
      ],
      "exact": true,
      "scenario": {
       "evenements": [
        {
         "t": 200,
         "bouton": "A"
        }
       ]
      }
     },
     {
      "type": "affichages",
      "message": "B doit faire clignoter le cœur 4 fois.",
      "attendu": [
       "HEART",
       "HEART",
       "HEART",
       "HEART"
      ],
      "exact": true,
      "scenario": {
       "evenements": [
        {
         "t": 200,
         "bouton": "B"
        }
       ]
      }
     },
     {
      "type": "structure",
      "message": "Il faut une fonction avec un paramètre.",
      "contient": "def-params",
      "min": 1
     }
    ],
    "points": 3,
    "depart": ""
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "fonction",
      "message": "La fonction ne renvoie pas le bon résultat.",
      "nom": "celsius_vers_fahrenheit",
      "appels": [
       {
        "args": [
         0
        ],
        "retour": 32
       },
       {
        "args": [
         100
        ],
        "retour": 212
       },
       {
        "args": [
         20
        ],
        "retour": 68
       }
      ]
     },
     {
      "type": "affichages",
      "message": "À 25 °C, A doit afficher 77.",
      "attendu": [
       "77"
      ],
      "scenario": {
       "capteurs": {
        "temperature": 25
       },
       "evenements": [
        {
         "t": 200,
         "bouton": "A"
        }
       ]
      }
     }
    ],
    "points": 2,
    "depart": ""
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Un paramètre",
     "Une boucle",
     "Un évènement"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "mpy-03-e2": {
  "titre": "La radio",
  "module": "mpy-03",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "radio",
      "message": "A puis B doit envoyer 1 puis 2 sur le groupe 12.",
      "envoye": [
       "1",
       "2"
      ],
      "groupe": 12,
      "scenario": {
       "evenements": [
        {
         "t": 200,
         "bouton": "A"
        },
        {
         "t": 600,
         "bouton": "B"
        }
       ]
      }
     }
    ],
    "points": 1,
    "depart": ""
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "affichages",
      "message": "Les nombres reçus 1 puis 2 doivent s'afficher.",
      "attendu": [
       "1",
       "2"
      ],
      "scenario": {
       "evenements": [
        {
         "t": 300,
         "radio": 1,
         "groupe": 12
        },
        {
         "t": 2000,
         "radio": 2,
         "groupe": 12
        }
       ]
      }
     },
     {
      "type": "sons",
      "message": "À la réception de 2, la note Do doit être jouée.",
      "notes": [
       262
      ],
      "scenario": {
       "evenements": [
        {
         "t": 300,
         "radio": 2,
         "groupe": 12
        }
       ]
      }
     },
     {
      "type": "sansErreur",
      "message": "À la réception de 1, aucun son.",
      "min": 1,
      "garde": false,
      "scenario": {
       "evenements": [
        {
         "t": 300,
         "radio": 1,
         "groupe": 12
        }
       ]
      }
     },
     {
      "type": "affichages",
      "message": "Un message d'un AUTRE groupe ne doit pas être reçu : il faut régler le groupe 12.",
      "attendu": [
       "5"
      ],
      "exact": true,
      "scenario": {
       "evenements": [
        {
         "t": 300,
         "radio": 9,
         "groupe": 3
        },
        {
         "t": 600,
         "radio": 5,
         "groupe": 12
        }
       ]
      }
     }
    ],
    "points": 4,
    "depart": ""
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Chaque carte reçoit aussi les messages de l'autre équipe",
     "Rien de spécial",
     "Les cartes s'éteignent"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "mpy-04-e1": {
  "titre": "Obstacles et ligne",
  "module": "mpy-04",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "rover",
      "message": "Le rover touche un mur.",
      "sansCollision": true,
      "scenario": {
       "arene": {
        "l": 220,
        "h": 160,
        "depart": {
         "x": 40,
         "y": 80,
         "cap": 0
        },
        "murs": [
         {
          "x": 160,
          "y": 0,
          "l": 60,
          "h": 160
         }
        ]
       },
       "duree": 20000
      }
     },
     {
      "type": "rover",
      "message": "Le rover ne parcourt pas 3 mètres.",
      "parcouruMin": 300,
      "scenario": {
       "arene": {
        "l": 220,
        "h": 160,
        "depart": {
         "x": 40,
         "y": 80,
         "cap": 0
        },
        "murs": [
         {
          "x": 160,
          "y": 0,
          "l": 60,
          "h": 160
         }
        ]
       },
       "duree": 20000
      }
     }
    ],
    "points": 2,
    "depart": "def on_forever():\n    pass\nbasic.forever(on_forever)\n",
    "monde": {
     "arene": {
      "l": 220,
      "h": 160,
      "depart": {
       "x": 40,
       "y": 80,
       "cap": 0
      },
      "murs": [
       {
        "x": 160,
        "y": 0,
        "l": 60,
        "h": 160
       }
      ]
     },
     "duree": 20000
    }
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "rover",
      "message": "Le rover n'arrive pas au bout de la première piste.",
      "zone": "fin",
      "ligneMin": 55,
      "scenario": {
       "arene": {
        "l": 240,
        "h": 160,
        "depart": {
         "x": 20,
         "y": 120,
         "cap": 0
        },
        "piste": [
         [
          20,
          120
         ],
         [
          110,
          120
         ],
         [
          160,
          70
         ],
         [
          220,
          70
         ]
        ],
        "largeurPiste": 3,
        "zones": [
         {
          "id": "fin",
          "x": 215,
          "y": 70,
          "r": 12
         }
        ]
       },
       "duree": 15000
      }
     },
     {
      "type": "rover",
      "message": "Le rover n'arrive pas au bout de la deuxième piste.",
      "zone": "fin",
      "ligneMin": 55,
      "scenario": {
       "arene": {
        "l": 240,
        "h": 160,
        "depart": {
         "x": 20,
         "y": 40,
         "cap": 0
        },
        "piste": [
         [
          20,
          40
         ],
         [
          100,
          40
         ],
         [
          150,
          100
         ],
         [
          220,
          100
         ]
        ],
        "largeurPiste": 3,
        "zones": [
         {
          "id": "fin",
          "x": 215,
          "y": 100,
          "r": 12
         }
        ]
       },
       "duree": 15000
      }
     }
    ],
    "points": 2,
    "depart": "def on_forever():\n    pass\nbasic.forever(on_forever)\n",
    "monde": {
     "arene": {
      "l": 240,
      "h": 160,
      "depart": {
       "x": 20,
       "y": 120,
       "cap": 0
      },
      "piste": [
       [
        20,
        120
       ],
       [
        110,
        120
       ],
       [
        160,
        70
       ],
       [
        220,
        70
       ]
      ],
      "largeurPiste": 3,
      "zones": [
       {
        "id": "fin",
        "x": 215,
        "y": 70,
        "r": 12
       }
      ]
     },
     "duree": 15000
    }
   }
  ]
 },
 "mpy-04-e2": {
  "titre": "Mission drone",
  "module": "mpy-04",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "makecode",
    "verifs": [
     {
      "type": "drone",
      "message": "Le drone ne passe pas par les balises dans l'ordre.",
      "balises": [
       "b1",
       "b2",
       "b3"
      ],
      "scenario": {
       "espace": {
        "l": 300,
        "h": 300,
        "depart": {
         "x": 50,
         "y": 250
        },
        "plafond": 220,
        "balises": [
         {
          "id": "b1",
          "x": 200,
          "y": 250,
          "z": 80,
          "r": 25
         },
         {
          "id": "b2",
          "x": 200,
          "y": 100,
          "z": 80,
          "r": 25
         },
         {
          "id": "b3",
          "x": 50,
          "y": 100,
          "z": 80,
          "r": 25
         }
        ],
        "piste": {
         "x": 50,
         "y": 250,
         "r": 30
        }
       },
       "duree": 40000
      }
     },
     {
      "type": "drone",
      "message": "Le drone ne se pose pas sur la piste de départ.",
      "pose": true,
      "surPiste": {
       "x": 50,
       "y": 250,
       "r": 30
      },
      "scenario": {
       "espace": {
        "l": 300,
        "h": 300,
        "depart": {
         "x": 50,
         "y": 250
        },
        "plafond": 220,
        "balises": [
         {
          "id": "b1",
          "x": 200,
          "y": 250,
          "z": 80,
          "r": 25
         },
         {
          "id": "b2",
          "x": 200,
          "y": 100,
          "z": 80,
          "r": 25
         },
         {
          "id": "b3",
          "x": 50,
          "y": 100,
          "z": 80,
          "r": 25
         }
        ],
        "piste": {
         "x": 50,
         "y": 250,
         "r": 30
        }
       },
       "duree": 40000
      }
     },
     {
      "type": "drone",
      "message": "Le drone s'est écrasé.",
      "sansCrash": true,
      "scenario": {
       "espace": {
        "l": 300,
        "h": 300,
        "depart": {
         "x": 50,
         "y": 250
        },
        "plafond": 220,
        "balises": [
         {
          "id": "b1",
          "x": 200,
          "y": 250,
          "z": 80,
          "r": 25
         },
         {
          "id": "b2",
          "x": 200,
          "y": 100,
          "z": 80,
          "r": 25
         },
         {
          "id": "b3",
          "x": 50,
          "y": 100,
          "z": 80,
          "r": 25
         }
        ],
        "piste": {
         "x": 50,
         "y": 250,
         "r": 30
        }
       },
       "duree": 40000
      }
     },
     {
      "type": "structure",
      "message": "Il faut une boucle for.",
      "contient": "for",
      "min": 1
     }
    ],
    "points": 4,
    "depart": "drone.armer()\ndrone.decoller()\n",
    "monde": {
     "espace": {
      "l": 300,
      "h": 300,
      "depart": {
       "x": 50,
       "y": 250
      },
      "plafond": 220,
      "balises": [
       {
        "id": "b1",
        "x": 200,
        "y": 250,
        "z": 80,
        "r": 25
       },
       {
        "id": "b2",
        "x": 200,
        "y": 100,
        "z": 80,
        "r": 25
       },
       {
        "id": "b3",
        "x": 50,
        "y": 100,
        "z": 80,
        "r": 25
       }
      ],
      "piste": {
       "x": 50,
       "y": 250,
       "r": 30
      }
     },
     "duree": 40000
    }
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Il atterrit tout de suite",
     "Il monte encore",
     "Il continue la mission"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "pyt-01-e1": {
  "titre": "print et les variables",
  "module": "pyt-01",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "La console doit afficher exactement ces deux lignes.",
      "attendu": [
       "Bonjour, équipage !",
       "Décollage dans 3 minutes."
      ]
     }
    ],
    "points": 1,
    "depart": ""
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "La phrase affichée n'est pas la bonne.",
      "attendu": [
       "Mars est à 225 millions de km."
      ]
     },
     {
      "type": "structure",
      "message": "Utilise une f-string : f\"…{planete}…\".",
      "contient": "fstring",
      "min": 1
     }
    ],
    "points": 2,
    "depart": "planete = \"Mars\"\ndistance = 225\n"
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "42",
     "3.14",
     "\"Bonjour\"",
     "True"
    ],
    "droite": [
     "int",
     "float",
     "str",
     "bool"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 3,
    "tolerance": 0,
    "points": 1
   },
   {
    "id": "n2",
    "type": "nombre",
    "attendu": 2,
    "tolerance": 0,
    "points": 1
   }
  ]
 },
 "pyt-01-e2": {
  "titre": "input et les calculs",
  "module": "pyt-01",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "Avec « Lina », il faut « Bienvenue à bord, Lina ! ».",
      "attendu": [
       "Bienvenue à bord, Lina !"
      ],
      "scenario": {
       "entrees": [
        "Lina"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "Avec « Noah », il faut « Bienvenue à bord, Noah ! ».",
      "attendu": [
       "Bienvenue à bord, Noah !"
      ],
      "scenario": {
       "entrees": [
        "Noah"
       ]
      }
     }
    ],
    "points": 2,
    "depart": ""
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "Avec 3 minutes, il faut « 180 secondes ».",
      "attendu": [
       "180 secondes"
      ],
      "scenario": {
       "entrees": [
        "3"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "Avec 10 minutes, il faut « 600 secondes ».",
      "attendu": [
       "600 secondes"
      ],
      "scenario": {
       "entrees": [
        "10"
       ]
      }
     }
    ],
    "points": 2,
    "depart": ""
   },
   {
    "id": "p3",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "Avec 14, il faut « Dans 5 ans : 19 ».",
      "attendu": [
       "Dans 5 ans : 19"
      ],
      "scenario": {
       "entrees": [
        "14"
       ]
      }
     }
    ],
    "points": 1,
    "depart": "age = input(\"Âge ? \")\nprint(\"Dans 5 ans :\", age + 5)\n"
   }
  ]
 },
 "pyt-02-e1": {
  "titre": "if et else",
  "module": "pyt-02",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "8 est pair.",
      "attendu": [
       "pair"
      ],
      "scenario": {
       "entrees": [
        "8"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "7 est impair.",
      "attendu": [
       "impair"
      ],
      "scenario": {
       "entrees": [
        "7"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "0 est pair.",
      "attendu": [
       "pair"
      ],
      "scenario": {
       "entrees": [
        "0"
       ]
      }
     }
    ],
    "points": 3,
    "depart": ""
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "À 12 ans, l'embarquement est autorisé.",
      "attendu": [
       "Embarquement autorisé"
      ],
      "scenario": {
       "entrees": [
        "12"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "À 9 ans, c'est trop jeune.",
      "attendu": [
       "Trop jeune pour la navette"
      ],
      "scenario": {
       "entrees": [
        "9"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "À 30 ans, c'est autorisé.",
      "attendu": [
       "Embarquement autorisé"
      ],
      "scenario": {
       "entrees": [
        "30"
       ]
      }
     }
    ],
    "points": 3,
    "depart": ""
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "True",
     "False"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "pyt-02-e2": {
  "titre": "Plusieurs cas",
  "module": "pyt-02",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "À −4, il faut « gel ».",
      "attendu": [
       "gel"
      ],
      "scenario": {
       "entrees": [
        "-4"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "À 0, il faut « normal ».",
      "attendu": [
       "normal"
      ],
      "scenario": {
       "entrees": [
        "0"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "À 25, il faut « normal ».",
      "attendu": [
       "normal"
      ],
      "scenario": {
       "entrees": [
        "25"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "À 31, il faut « canicule ».",
      "attendu": [
       "canicule"
      ],
      "scenario": {
       "entrees": [
        "31"
       ]
      }
     }
    ],
    "points": 4,
    "depart": ""
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "« samedi » : week-end.",
      "attendu": [
       "week-end"
      ],
      "scenario": {
       "entrees": [
        "samedi"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "« Dimanche » : week-end (la majuscule ne compte pas).",
      "attendu": [
       "week-end"
      ],
      "scenario": {
       "entrees": [
        "Dimanche"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "« mardi » : école.",
      "attendu": [
       "école"
      ],
      "scenario": {
       "entrees": [
        "mardi"
       ]
      }
     }
    ],
    "points": 3,
    "depart": ""
   }
  ]
 },
 "pyt-03-e1": {
  "titre": "La boucle for",
  "module": "pyt-03",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "La table de 9 n'est pas correcte.",
      "attendu": [
       "9 x 1 = 9",
       "9 x 2 = 18",
       "9 x 3 = 27",
       "9 x 4 = 36",
       "9 x 5 = 45",
       "9 x 6 = 54",
       "9 x 7 = 63",
       "9 x 8 = 72",
       "9 x 9 = 81",
       "9 x 10 = 90"
      ]
     },
     {
      "type": "structure",
      "message": "Il faut une boucle for.",
      "contient": "for",
      "min": 1
     }
    ],
    "points": 2,
    "depart": ""
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "Pour 100, il faut 5050.",
      "attendu": [
       "5050"
      ],
      "scenario": {
       "entrees": [
        "100"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "Pour 5, il faut 15.",
      "attendu": [
       "15"
      ],
      "scenario": {
       "entrees": [
        "5"
       ]
      }
     },
     {
      "type": "structure",
      "message": "Il faut une boucle for.",
      "contient": "for",
      "min": 1
     },
     {
      "type": "structure",
      "message": "Sans la fonction sum : utilise un accumulateur.",
      "contient": "appel:sum",
      "min": 0,
      "max": 0,
      "garde": true
     }
    ],
    "points": 3,
    "depart": ""
   },
   {
    "id": "p3",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "Il faut 10, 9, … 1 puis « Décollage ! ».",
      "attendu": [
       "10",
       "9",
       "8",
       "7",
       "6",
       "5",
       "4",
       "3",
       "2",
       "1",
       "Décollage !"
      ]
     },
     {
      "type": "structure",
      "message": "Utilise range avec un pas de −1.",
      "contient": "for-range",
      "min": 1
     }
    ],
    "points": 2,
    "depart": ""
   }
  ]
 },
 "pyt-03-e2": {
  "titre": "La boucle while",
  "module": "pyt-03",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "Pour soleil, lune, mars, fin : 3 mots.",
      "attendu": [
       "3"
      ],
      "scenario": {
       "entrees": [
        "soleil",
        "lune",
        "mars",
        "fin"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "Si on tape « fin » tout de suite : 0.",
      "attendu": [
       "0"
      ],
      "scenario": {
       "entrees": [
        "fin"
       ]
      }
     },
     {
      "type": "structure",
      "message": "Il faut une boucle while.",
      "contient": "while",
      "min": 1
     }
    ],
    "points": 3,
    "depart": ""
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "Il faut 10 heures (1024 bactéries).",
      "attendu": [
       "10"
      ]
     },
     {
      "type": "structure",
      "message": "Il faut une boucle while.",
      "contient": "while",
      "min": 1
     }
    ],
    "points": 2,
    "depart": ""
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Il affiche 0, 1, 2",
     "Il affiche 0 sans fin : i ne change jamais",
     "Rien"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "pyt-04-e1": {
  "titre": "Lire et modifier une liste",
  "module": "pyt-04",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "Il faut Mercure, Neptune puis 8.",
      "attendu": [
       "Mercure",
       "Neptune",
       "8"
      ]
     }
    ],
    "points": 1,
    "depart": "planetes = [\"Mercure\", \"Vénus\", \"Terre\", \"Mars\", \"Jupiter\", \"Saturne\", \"Uranus\", \"Neptune\"]\n"
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "La liste finale doit être ['Lina', 'Inès', 'Noah', 'Pluton'].",
      "attendu": [
       "['Lina', 'Inès', 'Noah', 'Pluton']"
      ]
     }
    ],
    "points": 1,
    "depart": "equipage = [\"Lina\", \"Zoé\", \"Noah\"]\n"
   },
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 13,
    "tolerance": 0,
    "points": 1
   }
  ]
 },
 "pyt-04-e2": {
  "titre": "Parcourir une liste",
  "module": "pyt-04",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "Il faut −3, −7, −1 puis 3.",
      "attendu": [
       "-3",
       "-7",
       "-1",
       "3"
      ]
     },
     {
      "type": "structure",
      "message": "Il faut une boucle for.",
      "contient": "for",
      "min": 1
     }
    ],
    "points": 2,
    "depart": "releves = [12, -3, 8, -7, 21, -1]\n"
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "Il faut [2, 8, 18, 32].",
      "attendu": [
       "[2, 8, 18, 32]"
      ]
     }
    ],
    "points": 1,
    "depart": "nombres = [1, 4, 9, 16]\n"
   },
   {
    "id": "p3",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "Il faut 18 puis 13.5.",
      "attendu": [
       "18",
       "13.5"
      ]
     }
    ],
    "points": 1,
    "depart": "notes = [12, 18, 9, 15]\n"
   }
  ]
 },
 "pyt-05-e1": {
  "titre": "Écrire des fonctions",
  "module": "pyt-05",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "fonction",
      "message": "carre ne renvoie pas le bon résultat.",
      "nom": "carre",
      "appels": [
       {
        "args": [
         3
        ],
        "retour": 9
       },
       {
        "args": [
         0
        ],
        "retour": 0
       },
       {
        "args": [
         -4
        ],
        "retour": 16
       }
      ]
     }
    ],
    "points": 1,
    "depart": ""
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "fonction",
      "message": "est_majeur ne renvoie pas le bon booléen.",
      "nom": "est_majeur",
      "appels": [
       {
        "args": [
         18
        ],
        "retour": true
       },
       {
        "args": [
         17
        ],
        "retour": false
       },
       {
        "args": [
         40
        ],
        "retour": true
       }
      ]
     }
    ],
    "points": 1,
    "depart": ""
   },
   {
    "id": "p3",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "fonction",
      "message": "moyenne ne renvoie pas le bon résultat.",
      "nom": "moyenne",
      "appels": [
       {
        "args": [
         [
          10,
          20
         ]
        ],
        "retour": 15
       },
       {
        "args": [
         [
          1,
          2,
          3,
          4
         ]
        ],
        "retour": {
         "float": 2.5
        }
       },
       {
        "args": [
         [
          7
         ]
        ],
        "retour": 7
       }
      ]
     }
    ],
    "points": 1,
    "depart": ""
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "print montre à l'écran ; return donne le résultat au programme",
     "Aucune",
     "return affiche en couleur"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "pyt-05-e2": {
  "titre": "Jouer avec les textes",
  "module": "pyt-05",
  "taches": [
   {
    "id": "p1",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "fonction",
      "message": "compter_voyelles ne renvoie pas le bon nombre.",
      "nom": "compter_voyelles",
      "appels": [
       {
        "args": [
         "fusee"
        ],
        "retour": 3
       },
       {
        "args": [
         "ASTRONAUTE"
        ],
        "retour": 5
       },
       {
        "args": [
         "rythme"
        ],
        "retour": 2
       },
       {
        "args": [
         ""
        ],
        "retour": 0
       }
      ]
     }
    ],
    "points": 1,
    "depart": ""
   },
   {
    "id": "p2",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "fonction",
      "message": "inverser ne renvoie pas le mot à l'envers.",
      "nom": "inverser",
      "appels": [
       {
        "args": [
         "Mars"
        ],
        "retour": "sraM"
       },
       {
        "args": [
         "a"
        ],
        "retour": "a"
       },
       {
        "args": [
         "kayak"
        ],
        "retour": "kayak"
       }
      ]
     }
    ],
    "points": 1,
    "depart": ""
   },
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 67,
    "tolerance": 0,
    "points": 1
   }
  ]
 },
 "sec-01-e1": {
  "titre": "Fort ou faible ?",
  "module": "sec-01",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Faible",
     "Solide"
    ],
    "elements": [
     "azerty",
     "Lina2011",
     "Girafe-Volcan-7-Parapluie!",
     "123456789",
     "T9#vq!Lm2$xR8p",
     "soleil",
     "Mon-chat-mange-3-croissants-bleus"
    ],
    "solution": [
     0,
     0,
     1,
     0,
     1,
     0,
     1
    ],
    "points": 3
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Un mot de passe différent pour chaque compte",
     "Donner son mot de passe à son meilleur ami",
     "Activer la double authentification",
     "Écrire son mot de passe sur un post-it collé à l'écran",
     "Utiliser un gestionnaire de mots de passe"
    ],
    "bonnes": [
     0,
     2,
     4
    ],
    "points": 2
   },
   {
    "id": "c2",
    "type": "classer",
    "categories": [
     "Ce que je sais",
     "Ce que j'ai",
     "Ce que je suis"
    ],
    "elements": [
     "Un code PIN",
     "Mon empreinte digitale",
     "Un code reçu sur mon téléphone",
     "Mon mot de passe",
     "Mon visage",
     "Une clé de sécurité"
    ],
    "solution": [
     0,
     2,
     1,
     0,
     2,
     1
    ],
    "points": 2
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Si un site se fait voler ses mots de passe, tous mes comptes sont ouverts",
     "Parce que c'est interdit par la loi",
     "Parce que les sites le refusent"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "sec-01-e2": {
  "titre": "Combien de combinaisons ?",
  "module": "sec-01",
  "taches": [
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 10000,
    "tolerance": 0,
    "points": 1
   },
   {
    "id": "n2",
    "type": "nombre",
    "attendu": 17576,
    "tolerance": 0,
    "points": 1
   },
   {
    "id": "n3",
    "type": "nombre",
    "attendu": 0.00001,
    "tolerance": 0.000001,
    "points": 1
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Sa longueur",
     "Le fait qu'il contienne mon prénom",
     "Une majuscule au début"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "p1",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "sortie",
      "message": "« azerty » est trop court.",
      "attendu": [
       "trop court"
      ],
      "scenario": {
       "entrees": [
        "azerty"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "« Girafe-Volcan-7 » est solide.",
      "attendu": [
       "solide"
      ],
      "scenario": {
       "entrees": [
        "Girafe-Volcan-7"
       ]
      }
     },
     {
      "type": "sortie",
      "message": "12 caractères tout juste : solide.",
      "attendu": [
       "solide"
      ],
      "scenario": {
       "entrees": [
        "abcdefghijkl"
       ]
      }
     }
    ],
    "points": 3,
    "depart": ""
   }
  ]
 },
 "sec-02-e1": {
  "titre": "Les indices d'un message piège",
  "module": "sec-02",
  "taches": [
   {
    "id": "e1",
    "type": "etiqueter",
    "schema": "medias/courriel-piege.svg",
    "zones": [
     {
      "id": "expediteur",
      "x": 40,
      "y": 16
     },
     {
      "id": "objet",
      "x": 30,
      "y": 21.6
     },
     {
      "id": "urgence",
      "x": 50,
      "y": 44
     },
     {
      "id": "lien",
      "x": 66,
      "y": 61.8
     },
     {
      "id": "piece-jointe",
      "x": 28,
      "y": 73.6
     }
    ],
    "etiquettes": [
     "Adresse d'expéditeur suspecte",
     "Objet alarmiste",
     "Pression du délai",
     "Lien qui mène ailleurs",
     "Programme déguisé",
     "Signature officielle"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 3
   },
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Probablement un piège",
     "Normal"
    ],
    "elements": [
     "« Ton colis est bloqué, paie 1,99 € de frais ici : bit.ly/… »",
     "Ton professeur te rappelle l'interro de lundi sur la plateforme de l'école",
     "« Félicitations ! Tu as gagné un téléphone, clique vite ! »",
     "« Je suis bloqué à l'étranger, envoie-moi de l'argent » (de l'adresse d'un ami)",
     "Le club de foot annonce l'horaire du match sur son site habituel"
    ],
    "solution": [
     0,
     1,
     0,
     0,
     1
    ],
    "points": 3
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Je donne mon mot de passe vite",
     "Je ne réponds pas, je signale et je supprime",
     "Je réponds pour demander si c'est vrai"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "sec-02-e2": {
  "titre": "Lire une adresse web",
  "module": "sec-02",
  "taches": [
   {
    "id": "e1",
    "type": "etiqueter",
    "schema": "medias/adresse-web.svg",
    "zones": [
     {
      "id": "protocole",
      "x": 20,
      "y": 23
     },
     {
      "id": "domaine",
      "x": 52,
      "y": 23
     },
     {
      "id": "chemin",
      "x": 74,
      "y": 23
     },
     {
      "id": "cadenas",
      "x": 8.5,
      "y": 23
     }
    ],
    "etiquettes": [
     "Protocole (connexion chiffrée)",
     "Nom de domaine",
     "Chemin (la page)",
     "Cadenas",
     "Mot de passe"
    ],
    "solution": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "astro-ecole.be",
     "inscription-gratuite.top",
     "login"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Oui, c'est le vrai site",
     "Non, c'est un autre site"
    ],
    "elements": [
     "https://www.astro-ecole.be/agenda",
     "https://astro-ecole.be.verif-compte.net",
     "https://astro-ec0le.be/login",
     "https://cours.astro-ecole.be/maths",
     "https://astro-ecole-be.com"
    ],
    "solution": [
     0,
     1,
     1,
     0,
     1
    ],
    "points": 3
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "la connexion est chiffrée, mais le site peut quand même être une arnaque",
     "le site est forcément honnête",
     "le site est vérifié par la police"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "sec-03-e1": {
  "titre": "Le bestiaire des maliciels",
  "module": "sec-03",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Rançongiciel",
     "Cheval de Troie",
     "Ver",
     "Logiciel espion",
     "Virus"
    ],
    "droite": [
     "Chiffre tes fichiers et réclame de l'argent",
     "Se cache dans un programme qui a l'air utile",
     "Se propage tout seul par le réseau",
     "Observe en secret ce que tu tapes",
     "S'accroche à un fichier et se recopie quand on l'ouvre"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 3
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Un cheval de Troie caché dans le programme",
     "Aucun risque",
     "Le jeu sera plus lent"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Des publicités s'ouvrent toutes seules",
     "Mes amis reçoivent des messages que je n'ai pas envoyés",
     "L'écran est plus lumineux le matin",
     "Mes fichiers ont une extension inconnue et ne s'ouvrent plus"
    ],
    "bonnes": [
     0,
     1,
     3
    ],
    "points": 2
   }
  ]
 },
 "sec-03-e2": {
  "titre": "Les bons réflexes",
  "module": "sec-03",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Bon réflexe",
     "Danger"
    ],
    "elements": [
     "Installer les mises à jour dès qu'elles arrivent",
     "Brancher une clé USB trouvée dans la cour",
     "Télécharger une appli seulement depuis le magasin officiel",
     "Désactiver l'antivirus parce qu'il ralentit un jeu",
     "Utiliser un compte standard au quotidien",
     "Accepter qu'une appli lampe de poche lise mes contacts"
    ],
    "solution": [
     0,
     1,
     0,
     1,
     0,
     1
    ],
    "points": 3
   },
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Lancer une analyse antivirus",
     "Débrancher l'ordinateur du réseau",
     "Changer ses mots de passe depuis un autre appareil sain",
     "Prévenir un adulte ou le responsable informatique"
    ],
    "ordre": [
     1,
     3,
     0,
     2
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Payer la rançon",
     "Restaurer les fichiers depuis une sauvegarde",
     "Redémarrer dix fois"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "sec-04-e1": {
  "titre": "Extensions et droits",
  "module": "sec-04",
  "taches": [
   {
    "id": "x1",
    "type": "explorateur",
    "depart": {
     "Bureau/": "",
     "Documents/": "",
     "Documents/expose-volcans.odt": "Les volcans",
     "Téléchargements/": "",
     "Téléchargements/photo-classe.jpg.exe": "@programme",
     "Téléchargements/photo-sortie.jpg": "@1,8 Mo",
     "Téléchargements/bulletin.pdf": "@120 Ko",
     "Téléchargements/triche-jeu-gratuit.exe": "@programme",
     "Images/": "",
     "Clé/": ""
    },
    "points": 3,
    "verifs": [
     {
      "type": "corbeille",
      "message": "Le programme déguisé photo-classe.jpg.exe n'est pas à la corbeille.",
      "nom": "photo-classe.jpg.exe"
     },
     {
      "type": "corbeille",
      "message": "Le programme triche-jeu-gratuit.exe n'est pas à la corbeille.",
      "nom": "triche-jeu-gratuit.exe"
     },
     {
      "type": "pasCorbeille",
      "message": "photo-sortie.jpg est une vraie photo : ne la supprime pas.",
      "nom": "photo-sortie.jpg"
     },
     {
      "type": "pasCorbeille",
      "message": "bulletin.pdf est un vrai document : ne le supprime pas.",
      "nom": "bulletin.pdf"
     }
    ]
   },
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Lecture seule",
     "Modification"
    ],
    "elements": [
     "Le compte rendu que toute la classe doit lire",
     "Le diaporama que tu prépares avec ton binôme",
     "Les photos de ton exposé, montrées à ta famille",
     "Le tableau des tâches de ton groupe de projet"
    ],
    "solution": [
     0,
     1,
     0,
     1
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "vacances.jpg",
     "rapport.pdf.exe",
     "musique.mp3"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Je verrouille ma session",
     "Rien, je reviens vite",
     "J'éteins l'écran seulement"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "sec-04-e2": {
  "titre": "Sauvegarder",
  "module": "sec-04",
  "taches": [
   {
    "id": "x1",
    "type": "explorateur",
    "depart": {
     "Documents/": "",
     "Documents/Projet/": "",
     "Documents/Projet/rapport.odt": "Rapport du projet",
     "Documents/Projet/schema.png": "@schéma",
     "Documents/Projet/notes.txt": "notes",
     "Clé/": "",
     "Nuage/": ""
    },
    "points": 3,
    "verifs": [
     {
      "type": "existe",
      "message": "Le rapport n'est pas sur la Clé.",
      "chemin": "Clé/Projet/rapport.odt"
     },
     {
      "type": "existe",
      "message": "Le rapport n'est pas dans le Nuage.",
      "chemin": "Nuage/Projet/rapport.odt"
     },
     {
      "type": "existe",
      "message": "Le schéma n'est pas sauvegardé sur la Clé.",
      "chemin": "Clé/Projet/schema.png"
     },
     {
      "type": "existe",
      "message": "L'original doit rester dans Documents : il faut COPIER, pas déplacer.",
      "chemin": "Documents/Projet/rapport.odt"
     }
    ]
   },
   {
    "id": "e1",
    "type": "etiqueter",
    "schema": "medias/regle-321.svg",
    "zones": [
     {
      "id": "trois",
      "x": 18.75,
      "y": 30
     },
     {
      "id": "deux",
      "x": 50,
      "y": 30
     },
     {
      "id": "un",
      "x": 81.25,
      "y": 30
     }
    ],
    "etiquettes": [
     "3 copies",
     "2 supports différents",
     "1 copie ailleurs",
     "3 mots de passe"
    ],
    "solution": [
     0,
     1,
     2
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Les fichiers du nuage sont chiffrés aussi : la synchronisation n'est pas une sauvegarde",
     "Le nuage garde les bons fichiers à coup sûr",
     "Rien du tout"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "sec-05-e1": {
  "titre": "Chiffrer et déchiffrer",
  "module": "sec-05",
  "taches": [
   {
    "id": "t1",
    "type": "texte",
    "acceptes": [
     "OXQH"
    ],
    "points": 1
   },
   {
    "id": "t2",
    "type": "texte",
    "acceptes": [
     "MARS"
    ],
    "points": 1
   },
   {
    "id": "p1",
    "type": "programme",
    "langage": "python",
    "verifs": [
     {
      "type": "fonction",
      "message": "dechiffrer ne renvoie pas le bon texte.",
      "nom": "dechiffrer",
      "appels": [
       {
        "args": [
         "PDUV",
         3
        ],
        "retour": "MARS"
       },
       {
        "args": [
         "DEF",
         3
        ],
        "retour": "ABC"
       },
       {
        "args": [
         "B !",
         2
        ],
        "retour": "Z !"
       }
      ]
     }
    ],
    "points": 1,
    "depart": ""
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Les sites en https",
     "Le Wi-Fi protégé par un mot de passe",
     "Les messageries chiffrées de bout en bout",
     "Une affiche dans le couloir"
    ],
    "bonnes": [
     0,
     1,
     2
    ],
    "points": 2
   }
  ]
 },
 "sec-05-e2": {
  "titre": "Mes données, mes droits",
  "module": "sec-05",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Donnée personnelle",
     "Pas une donnée personnelle"
    ],
    "elements": [
     "Mon adresse",
     "La couleur préférée de « quelqu'un »",
     "Une photo de mon visage",
     "Ma position GPS",
     "La température à Bruxelles aujourd'hui",
     "Mon numéro de téléphone"
    ],
    "solution": [
     0,
     1,
     0,
     0,
     1,
     0
    ],
    "points": 3
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Savoir quelles données une entreprise a sur moi",
     "Faire corriger une donnée fausse",
     "Faire supprimer mes données"
    ],
    "droite": [
     "Droit d'accès",
     "Droit de rectification",
     "Droit à l'effacement (à l'oubli)"
    ],
    "paires": [
     0,
     1,
     2
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Non, pas sans son accord (et celui de ses parents)",
     "Oui, si elle est drôle",
     "Oui, si je floute le fond"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Mon adresse",
     "Ma position en direct",
     "Le nom de mon école",
     "Mon avis sur un film"
    ],
    "bonnes": [
     0,
     1,
     2
    ],
    "points": 2
   }
  ]
 },
 "res-01-e1": {
  "titre": "Le vocabulaire du réseau",
  "module": "res-01",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Switch",
     "Routeur",
     "Point d'accès",
     "Carte réseau",
     "Pare-feu"
    ],
    "droite": [
     "Relie les appareils d'un réseau local, envoie au bon destinataire",
     "Relie des réseaux différents et choisit le chemin",
     "Relie les appareils sans fil au réseau câblé",
     "La prise de l'appareil, avec son adresse MAC",
     "Filtre ce qui entre et sort selon des règles"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 3
   },
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "PAN",
     "LAN",
     "MAN",
     "WAN"
    ],
    "elements": [
     "Une montre connectée à un téléphone",
     "Les PC de la salle informatique",
     "Les écoles d'une ville reliées en fibre",
     "Les agences d'une banque dans tout le pays",
     "Le réseau de la maison",
     "Des écouteurs sans fil"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     1,
     0
    ],
    "points": 3
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "le client",
     "le serveur",
     "un pair"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "C'est un réseau de réseaux",
     "C'est un seul énorme serveur",
     "C'est un logiciel",
     "C'est un LAN"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 16,
    "tolerance": 0,
    "points": 2,
    "unite": "secondes"
   },
   {
    "id": "q3",
    "type": "qcm",
    "choix": [
     "Un câble en cuivre",
     "Une fibre optique",
     "Les ondes radio",
     "Un câble d'alimentation électrique seul"
    ],
    "bonnes": [
     0,
     1,
     2
    ],
    "points": 1
   }
  ]
 },
 "res-01-e2": {
  "titre": "Mon premier réseau local",
  "module": "res-01",
  "taches": [
   {
    "id": "r1",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 16,
       "y": 28,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.1",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC2",
       "type": "pc",
       "nom": "PC2",
       "x": 84,
       "y": 28,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.2",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      }
     ],
     "cables": []
    },
    "verifs": [
     {
      "type": "appareils",
      "message": "Ajoute un switch (bouton « Switch »).",
      "typeAppareil": "switch",
      "min": 1
     },
     {
      "type": "relie",
      "message": "PC1 n'est pas relié au switch.",
      "a": "PC1",
      "typeB": "switch"
     },
     {
      "type": "relie",
      "message": "PC2 n'est pas relié au switch.",
      "a": "PC2",
      "typeB": "switch"
     },
     {
      "type": "ping",
      "message": "PC1 n'arrive pas à joindre PC2 (vérifie le type de câble : un lien rouge est éteint).",
      "de": "PC1",
      "vers": "192.168.1.2"
     }
    ],
    "points": 4,
    "palette": [
     "switch",
     "hub"
    ]
   },
   {
    "id": "r2",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 15,
       "y": 25,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.1",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC2",
       "type": "pc",
       "nom": "PC2",
       "x": 50,
       "y": 18,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.2",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC3",
       "type": "pc",
       "nom": "PC3",
       "x": 85,
       "y": 25,
       "cfg": {
        "mode": "statique",
        "ip": "",
        "masque": "",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "SW1",
       "type": "switch",
       "nom": "SW1",
       "x": 50,
       "y": 62,
       "cfg": {},
       "fixe": true
      }
     ],
     "cables": [
      {
       "a": "PC1",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC2",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC3",
       "b": "SW1",
       "type": "droit"
      }
     ]
    },
    "verifs": [
     {
      "type": "ipDans",
      "message": "PC3 doit avoir une adresse du réseau 192.168.1.0 avec le masque 255.255.255.0.",
      "appareil": "PC3",
      "reseau": "192.168.1.0/24"
     },
     {
      "type": "ipUniques",
      "message": "Deux appareils ont la même adresse IP : conflit !"
     },
     {
      "type": "joignables",
      "message": "Tous les PC doivent pouvoir se joindre (teste avec ping)."
     }
    ],
    "points": 3
   }
  ]
 },
 "res-02-e1": {
  "titre": "Reconnaître les topologies",
  "module": "res-02",
  "taches": [
   {
    "id": "t1",
    "type": "etiqueter",
    "schema": "medias/topologies.svg",
    "zones": [
     {
      "id": "bus",
      "x": 17,
      "y": 25
     },
     {
      "id": "anneau",
      "x": 50,
      "y": 24
     },
     {
      "id": "etoile",
      "x": 83,
      "y": 24
     },
     {
      "id": "arbre",
      "x": 17,
      "y": 75
     },
     {
      "id": "maille",
      "x": 50,
      "y": 74
     }
    ],
    "etiquettes": [
     "Bus",
     "Anneau",
     "Étoile",
     "Arbre (étoile étendue)",
     "Maillée",
     "Pair-à-pair"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 3
   },
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Tout le réseau tombe",
     "Seul ce poste est coupé",
     "Les données passent ailleurs"
    ],
    "elements": [
     "Bus",
     "Étoile",
     "Maillée",
     "Anneau simple"
    ],
    "solution": [
     0,
     1,
     2,
     0
    ],
    "points": 2
   },
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 15,
    "tolerance": 0,
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "L'étoile (ou l'arbre)",
     "Le bus",
     "L'anneau"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Le switch central : s'il tombe, tout s'arrête",
     "Chaque câble coupé arrête tout",
     "On ne peut pas ajouter de poste"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "res-02-e2": {
  "titre": "Construire une étoile",
  "module": "res-02",
  "taches": [
   {
    "id": "r1",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 15,
       "y": 20,
       "cfg": {
        "mode": "statique",
        "ip": "10.0.0.1",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC2",
       "type": "pc",
       "nom": "PC2",
       "x": 85,
       "y": 20,
       "cfg": {
        "mode": "statique",
        "ip": "10.0.0.2",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC3",
       "type": "pc",
       "nom": "PC3",
       "x": 15,
       "y": 78,
       "cfg": {
        "mode": "statique",
        "ip": "10.0.0.3",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC4",
       "type": "pc",
       "nom": "PC4",
       "x": 85,
       "y": 78,
       "cfg": {
        "mode": "statique",
        "ip": "10.0.0.4",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      }
     ],
     "cables": []
    },
    "verifs": [
     {
      "type": "etoile",
      "message": "Ce n'est pas encore une étoile : chaque PC doit avoir UN câble, vers le même switch central.",
      "min": 4
     },
     {
      "type": "cablesCorrects",
      "message": "Un câble est rouge : mauvais type."
     },
     {
      "type": "joignables",
      "message": "Tous les PC ne se joignent pas."
     }
    ],
    "points": 3,
    "palette": [
     "switch",
     "hub"
    ]
   }
  ]
 },
 "res-02-e3": {
  "titre": "L'étoile étendue",
  "module": "res-02",
  "taches": [
   {
    "id": "r1",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 10,
       "y": 22,
       "cfg": {
        "mode": "statique",
        "ip": "10.1.0.1",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC2",
       "type": "pc",
       "nom": "PC2",
       "x": 10,
       "y": 78,
       "cfg": {
        "mode": "statique",
        "ip": "10.1.0.2",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "SW1",
       "type": "switch",
       "nom": "SW1",
       "x": 30,
       "y": 50,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "SW2",
       "type": "switch",
       "nom": "SW2",
       "x": 70,
       "y": 50,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "PC3",
       "type": "pc",
       "nom": "PC3",
       "x": 90,
       "y": 22,
       "cfg": {
        "mode": "statique",
        "ip": "10.1.0.3",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC4",
       "type": "pc",
       "nom": "PC4",
       "x": 90,
       "y": 78,
       "cfg": {
        "mode": "statique",
        "ip": "10.1.0.4",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      }
     ],
     "cables": [
      {
       "a": "PC1",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC2",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC3",
       "b": "SW2",
       "type": "droit"
      },
      {
       "a": "PC4",
       "b": "SW2",
       "type": "droit"
      }
     ]
    },
    "verifs": [
     {
      "type": "relie",
      "message": "SW1 et SW2 ne sont pas reliés.",
      "a": "SW1",
      "b": "SW2"
     },
     {
      "type": "cablesCorrects",
      "message": "Le câble entre les switchs est éteint : quel type faut-il entre deux switchs ?"
     },
     {
      "type": "joignables",
      "message": "PC1 doit pouvoir joindre PC4."
     }
    ],
    "points": 3
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Arbre (étoile étendue)",
     "Bus",
     "Anneau"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "res-03-e1": {
  "titre": "Convertir en binaire",
  "module": "res-03",
  "taches": [
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 10,
    "tolerance": 0,
    "points": 1
   },
   {
    "id": "n2",
    "type": "nombre",
    "attendu": 255,
    "tolerance": 0,
    "points": 1
   },
   {
    "id": "n3",
    "type": "nombre",
    "attendu": 168,
    "tolerance": 0,
    "points": 1
   },
   {
    "id": "t1",
    "type": "texte",
    "acceptes": [
     "10101100"
    ],
    "points": 1
   },
   {
    "id": "t2",
    "type": "texte",
    "acceptes": [
     "00001111"
    ],
    "points": 1
   },
   {
    "id": "n4",
    "type": "nombre",
    "attendu": 1024,
    "tolerance": 0,
    "points": 1
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "32",
     "8",
     "48",
     "128"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "res-03-e2": {
  "titre": "Masques et réseaux",
  "module": "res-03",
  "taches": [
   {
    "id": "t1",
    "type": "texte",
    "acceptes": [
     "192.168.5.0"
    ],
    "points": 1
   },
   {
    "id": "t2",
    "type": "texte",
    "acceptes": [
     "10.4.2.255"
    ],
    "points": 1
   },
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 254,
    "tolerance": 0,
    "points": 1
   },
   {
    "id": "n2",
    "type": "nombre",
    "attendu": 62,
    "tolerance": 0,
    "points": 1
   },
   {
    "id": "t3",
    "type": "texte",
    "acceptes": [
     "255.255.0.0"
    ],
    "points": 1
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "192.168.1.200",
     "192.168.2.10",
     "192.168.1.1",
     "192.169.1.10"
    ],
    "bonnes": [
     0,
     2
    ],
    "points": 1
   },
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Privée",
     "Publique"
    ],
    "elements": [
     "192.168.0.12",
     "10.8.3.1",
     "8.8.8.8",
     "172.20.1.5",
     "193.190.10.5"
    ],
    "solution": [
     0,
     0,
     1,
     0,
     1
    ],
    "points": 2
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Il n'a pas trouvé de serveur DHCP",
     "Tout va bien",
     "Il est sur Internet"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "res-03-e3": {
  "titre": "Adresser un réseau",
  "module": "res-03",
  "taches": [
   {
    "id": "r1",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "SW1",
       "type": "switch",
       "nom": "SW1",
       "x": 50,
       "y": 50,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 15,
       "y": 20,
       "cfg": {
        "mode": "statique",
        "ip": "",
        "masque": "",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC2",
       "type": "pc",
       "nom": "PC2",
       "x": 85,
       "y": 20,
       "cfg": {
        "mode": "statique",
        "ip": "",
        "masque": "",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC3",
       "type": "pc",
       "nom": "PC3",
       "x": 15,
       "y": 80,
       "cfg": {
        "mode": "statique",
        "ip": "",
        "masque": "",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC4",
       "type": "pc",
       "nom": "PC4",
       "x": 85,
       "y": 80,
       "cfg": {
        "mode": "statique",
        "ip": "",
        "masque": "",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      }
     ],
     "cables": [
      {
       "a": "PC1",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC2",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC3",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC4",
       "b": "SW1",
       "type": "droit"
      }
     ]
    },
    "verifs": [
     {
      "type": "ipDans",
      "message": "PC1 : adresse ou masque incorrect.",
      "appareil": "PC1",
      "reseau": "172.16.5.0/24"
     },
     {
      "type": "ipDans",
      "message": "PC2 : adresse ou masque incorrect.",
      "appareil": "PC2",
      "reseau": "172.16.5.0/24"
     },
     {
      "type": "ipDans",
      "message": "PC3 : adresse ou masque incorrect.",
      "appareil": "PC3",
      "reseau": "172.16.5.0/24"
     },
     {
      "type": "ipDans",
      "message": "PC4 : adresse ou masque incorrect.",
      "appareil": "PC4",
      "reseau": "172.16.5.0/24"
     },
     {
      "type": "ipUniques",
      "message": "Deux PC ont la même adresse."
     },
     {
      "type": "joignables",
      "message": "Les PC ne se joignent pas tous."
     }
    ],
    "points": 6
   },
   {
    "id": "r2",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "SW1",
       "type": "switch",
       "nom": "SW1",
       "x": 50,
       "y": 50,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 15,
       "y": 20,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.1",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC2",
       "type": "pc",
       "nom": "PC2",
       "x": 85,
       "y": 20,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.2",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC3",
       "type": "pc",
       "nom": "PC3",
       "x": 15,
       "y": 80,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.255",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC4",
       "type": "pc",
       "nom": "PC4",
       "x": 85,
       "y": 80,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.2.4",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      }
     ],
     "cables": [
      {
       "a": "PC1",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC2",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC3",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC4",
       "b": "SW1",
       "type": "droit"
      }
     ]
    },
    "verifs": [
     {
      "type": "ipDans",
      "message": "PC3 a une adresse interdite : laquelle est réservée ?",
      "appareil": "PC3",
      "reseau": "192.168.1.0/24"
     },
     {
      "type": "ipDans",
      "message": "PC4 n'est pas dans le bon réseau.",
      "appareil": "PC4",
      "reseau": "192.168.1.0/24"
     },
     {
      "type": "ipUniques",
      "message": "Conflit d'adresses."
     },
     {
      "type": "joignables",
      "message": "Tous les PC doivent se joindre."
     },
     {
      "type": "config",
      "message": "Ne change pas l'adresse de PC1.",
      "appareil": "PC1",
      "champ": "ip",
      "valeur": "192.168.1.1",
      "garde": true
     },
     {
      "type": "config",
      "message": "Ne change pas l'adresse de PC2.",
      "appareil": "PC2",
      "champ": "ip",
      "valeur": "192.168.1.2",
      "garde": true
     }
    ],
    "points": 4
   }
  ]
 },
 "res-04-e1": {
  "titre": "Les couches dans l'ordre",
  "module": "res-04",
  "taches": [
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Transport",
     "Application",
     "Physique",
     "Présentation",
     "Liaison",
     "Session",
     "Réseau"
    ],
    "ordre": [
     2,
     4,
     6,
     0,
     5,
     3,
     1
    ],
    "points": 3
   },
   {
    "id": "o2",
    "type": "ordonner",
    "elements": [
     "Paquet",
     "Bits",
     "Données",
     "Trame",
     "Segment"
    ],
    "ordre": [
     2,
     4,
     0,
     3,
     1
    ],
    "points": 2
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Hub",
     "Switch",
     "Routeur"
    ],
    "droite": [
     "1 — Physique",
     "2 — Liaison",
     "3 — Réseau"
    ],
    "paires": [
     0,
     1,
     2
    ],
    "points": 2
   },
   {
    "id": "a2",
    "type": "associer",
    "gauche": [
     "Application",
     "Transport",
     "Internet",
     "Accès réseau"
    ],
    "droite": [
     "Couches 5, 6 et 7",
     "Couche 4",
     "Couche 3",
     "Couches 1 et 2"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   }
  ]
 },
 "res-04-e2": {
  "titre": "Protocoles et ports",
  "module": "res-04",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "HTTP",
     "HTTPS",
     "DNS",
     "SSH",
     "FTP"
    ],
    "droite": [
     "80",
     "443",
     "53",
     "22",
     "21"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 3
   },
   {
    "id": "a2",
    "type": "associer",
    "gauche": [
     "DHCP",
     "DNS",
     "SMTP",
     "IMAP"
    ],
    "droite": [
     "Donner une adresse IP automatiquement",
     "Traduire un nom en adresse IP",
     "Envoyer un courriel",
     "Lire ses courriels sur le serveur"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Plutôt TCP (fiable)",
     "Plutôt UDP (rapide)"
    ],
    "elements": [
     "Télécharger un fichier",
     "Appel vidéo en direct",
     "Envoyer un courriel",
     "Jeu en ligne rapide",
     "Afficher une page web"
    ],
    "solution": [
     0,
     1,
     0,
     1,
     0
    ],
    "points": 2
   },
   {
    "id": "c2",
    "type": "classer",
    "categories": [
     "Application",
     "Transport",
     "Internet",
     "Accès réseau"
    ],
    "elements": [
     "HTTP",
     "TCP",
     "IP",
     "Ethernet",
     "DNS",
     "UDP"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     0,
     1
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "désigner le programme destinataire sur l'appareil",
     "désigner l'appareil sur le réseau",
     "brancher le câble"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "res-05-e1": {
  "titre": "Le bon câble",
  "module": "res-05",
  "taches": [
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "bleu",
     "blanc-orange",
     "marron",
     "blanc-vert",
     "vert",
     "orange",
     "blanc-marron",
     "blanc-bleu"
    ],
    "ordre": [
     1,
     5,
     3,
     0,
     7,
     4,
     6,
     2
    ],
    "points": 3
   },
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Câble droit",
     "Câble croisé"
    ],
    "elements": [
     "PC ↔ switch",
     "Switch ↔ switch",
     "PC ↔ PC",
     "Routeur ↔ switch",
     "PC ↔ routeur",
     "Serveur ↔ switch"
    ],
    "solution": [
     0,
     1,
     1,
     0,
     1,
     0
    ],
    "points": 3
   },
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 100,
    "tolerance": 0,
    "points": 1,
    "unite": "mètres"
   },
   {
    "id": "c2",
    "type": "classer",
    "categories": [
     "Paire torsadée",
     "Fibre optique",
     "Wi-Fi"
    ],
    "elements": [
     "Relier deux bâtiments à 800 m",
     "Brancher un PC fixe dans la classe",
     "Connecter des tablettes qui se déplacent",
     "Câble près de grosses machines électriques"
    ],
    "solution": [
     1,
     0,
     2,
     1
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Il envoie chaque trame seulement vers le bon port grâce aux adresses MAC",
     "Il amplifie le signal",
     "Il donne des adresses IP"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "WPA3 (ou WPA2) avec un mot de passe solide",
     "Réseau ouvert sans mot de passe",
     "Cacher le point d'accès dans un placard"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "res-05-e2": {
  "titre": "Câbler la salle",
  "module": "res-05",
  "taches": [
   {
    "id": "r1",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 10,
       "y": 18,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.10",
        "masque": "255.255.255.0",
        "passerelle": "192.168.1.1",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC2",
       "type": "pc",
       "nom": "PC2",
       "x": 10,
       "y": 80,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.11",
        "masque": "255.255.255.0",
        "passerelle": "192.168.1.1",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "SW1",
       "type": "switch",
       "nom": "SW1",
       "x": 30,
       "y": 50,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "SW2",
       "type": "switch",
       "nom": "SW2",
       "x": 55,
       "y": 50,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "R1",
       "type": "routeur",
       "nom": "R1",
       "x": 75,
       "y": 50,
       "cfg": {
        "interfaces": {
         "g0": {
          "ip": "192.168.1.1",
          "masque": "255.255.255.0"
         },
         "g1": {
          "ip": "192.168.2.1",
          "masque": "255.255.255.0"
         }
        },
        "routes": []
       },
       "fixe": true
      },
      {
       "id": "PC3",
       "type": "pc",
       "nom": "PC3",
       "x": 92,
       "y": 18,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.2.10",
        "masque": "255.255.255.0",
        "passerelle": "192.168.2.1",
        "dns": ""
       },
       "fixe": true
      }
     ],
     "cables": []
    },
    "verifs": [
     {
      "type": "relie",
      "message": "PC1 doit être branché sur SW1.",
      "a": "PC1",
      "b": "SW1"
     },
     {
      "type": "relie",
      "message": "PC2 doit être branché sur SW1.",
      "a": "PC2",
      "b": "SW1"
     },
     {
      "type": "relie",
      "message": "SW1 doit être relié à SW2.",
      "a": "SW1",
      "b": "SW2"
     },
     {
      "type": "relie",
      "message": "SW2 doit être relié au routeur.",
      "a": "SW2",
      "b": "R1"
     },
     {
      "type": "relie",
      "message": "PC3 doit être branché directement sur le routeur.",
      "a": "PC3",
      "b": "R1"
     },
     {
      "type": "cablesCorrects",
      "message": "Au moins un lien est rouge : mauvais type de câble."
     },
     {
      "type": "joignables",
      "message": "PC1 doit pouvoir joindre PC3 à travers le routeur.",
      "appareils": [
       "PC1",
       "PC2",
       "PC3"
      ]
     }
    ],
    "points": 7
   }
  ]
 },
 "res-05-e3": {
  "titre": "Ajouter du Wi-Fi",
  "module": "res-05",
  "taches": [
   {
    "id": "r1",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "SW1",
       "type": "switch",
       "nom": "SW1",
       "x": 30,
       "y": 45,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 10,
       "y": 20,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.10",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "LAP1",
       "type": "portable",
       "nom": "LAP1",
       "x": 75,
       "y": 18,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.21",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "LAP2",
       "type": "portable",
       "nom": "LAP2",
       "x": 88,
       "y": 62,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.22",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      }
     ],
     "cables": [
      {
       "a": "PC1",
       "b": "SW1",
       "type": "droit"
      }
     ]
    },
    "verifs": [
     {
      "type": "appareils",
      "message": "Ajoute un point d'accès.",
      "typeAppareil": "ap",
      "min": 1
     },
     {
      "type": "relie",
      "message": "Le point d'accès doit être relié au switch.",
      "a": "SW1",
      "typeB": "ap"
     },
     {
      "type": "relie",
      "message": "LAP1 n'est pas connecté au point d'accès.",
      "a": "LAP1",
      "typeB": "ap"
     },
     {
      "type": "relie",
      "message": "LAP2 n'est pas connecté au point d'accès.",
      "a": "LAP2",
      "typeB": "ap"
     },
     {
      "type": "joignables",
      "message": "PC1 et les portables ne se joignent pas."
     }
    ],
    "points": 5,
    "palette": [
     "ap",
     "switch"
    ]
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "2,4 GHz",
     "5 GHz",
     "6 GHz"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "res-06-e1": {
  "titre": "Le routeur et la passerelle",
  "module": "res-06",
  "taches": [
   {
    "id": "r1",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 8,
       "y": 20,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.10",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC2",
       "type": "pc",
       "nom": "PC2",
       "x": 8,
       "y": 80,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.11",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "SW1",
       "type": "switch",
       "nom": "SW1",
       "x": 27,
       "y": 50,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "R1",
       "type": "routeur",
       "nom": "R1",
       "x": 50,
       "y": 50,
       "cfg": {
        "interfaces": {},
        "routes": []
       },
       "fixe": true
      },
      {
       "id": "SW2",
       "type": "switch",
       "nom": "SW2",
       "x": 73,
       "y": 50,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "PC3",
       "type": "pc",
       "nom": "PC3",
       "x": 92,
       "y": 20,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.2.10",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC4",
       "type": "pc",
       "nom": "PC4",
       "x": 92,
       "y": 80,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.2.11",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      }
     ],
     "cables": [
      {
       "a": "PC1",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC2",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "SW1",
       "b": "R1",
       "type": "droit"
      },
      {
       "a": "R1",
       "b": "SW2",
       "type": "droit"
      },
      {
       "a": "PC3",
       "b": "SW2",
       "type": "droit"
      },
      {
       "a": "PC4",
       "b": "SW2",
       "type": "droit"
      }
     ]
    },
    "verifs": [
     {
      "type": "ping",
      "message": "PC1 ne joint pas le routeur : l'interface g0 doit avoir une adresse du réseau de gauche (192.168.1.1).",
      "de": "PC1",
      "vers": "192.168.1.1"
     },
     {
      "type": "ping",
      "message": "PC3 ne joint pas le routeur : l'interface g1 doit avoir une adresse du réseau de droite (192.168.2.1).",
      "de": "PC3",
      "vers": "192.168.2.1"
     },
     {
      "type": "config",
      "message": "La passerelle de PC1 doit être l'adresse du routeur dans son réseau.",
      "appareil": "PC1",
      "champ": "passerelle",
      "valeur": "192.168.1.1"
     },
     {
      "type": "config",
      "message": "La passerelle de PC4 doit être l'adresse du routeur dans son réseau.",
      "appareil": "PC4",
      "champ": "passerelle",
      "valeur": "192.168.2.1"
     },
     {
      "type": "joignables",
      "message": "Les 4 PC ne se joignent pas encore."
     }
    ],
    "points": 5
   },
   {
    "id": "r2",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 8,
       "y": 25,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.10.10",
        "masque": "255.255.255.0",
        "passerelle": "192.168.10.1",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "R1",
       "type": "routeur",
       "nom": "R1",
       "x": 33,
       "y": 50,
       "cfg": {
        "interfaces": {
         "g0": {
          "ip": "192.168.10.1",
          "masque": "255.255.255.0"
         },
         "g1": {
          "ip": "10.0.0.1",
          "masque": "255.255.255.252"
         }
        },
        "routes": []
       },
       "fixe": true
      },
      {
       "id": "R2",
       "type": "routeur",
       "nom": "R2",
       "x": 67,
       "y": 50,
       "cfg": {
        "interfaces": {
         "g0": {
          "ip": "10.0.0.2",
          "masque": "255.255.255.252"
         },
         "g1": {
          "ip": "192.168.20.1",
          "masque": "255.255.255.0"
         }
        },
        "routes": []
       },
       "fixe": true
      },
      {
       "id": "PC2",
       "type": "pc",
       "nom": "PC2",
       "x": 92,
       "y": 25,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.20.10",
        "masque": "255.255.255.0",
        "passerelle": "192.168.20.1",
        "dns": ""
       },
       "fixe": true
      }
     ],
     "cables": [
      {
       "a": "PC1",
       "b": "R1",
       "type": "croise"
      },
      {
       "a": "R1",
       "b": "R2",
       "type": "croise"
      },
      {
       "a": "R2",
       "b": "PC2",
       "type": "croise"
      }
     ]
    },
    "verifs": [
     {
      "type": "ping",
      "message": "PC1 ne joint pas PC2 : R1 sait-il où est le réseau 192.168.20.0 ?",
      "de": "PC1",
      "vers": "192.168.20.10"
     },
     {
      "type": "ping",
      "message": "PC2 ne joint pas PC1 : R2 a aussi besoin d'une route (le retour !).",
      "de": "PC2",
      "vers": "192.168.10.10"
     }
    ],
    "points": 2
   }
  ]
 },
 "res-06-e2": {
  "titre": "DHCP et DNS",
  "module": "res-06",
  "taches": [
   {
    "id": "r1",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "SRV",
       "type": "serveur",
       "nom": "SRV",
       "x": 50,
       "y": 15,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.2",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "SW1",
       "type": "switch",
       "nom": "SW1",
       "x": 50,
       "y": 50,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 15,
       "y": 80,
       "cfg": {
        "mode": "statique",
        "ip": "",
        "masque": "",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC2",
       "type": "pc",
       "nom": "PC2",
       "x": 50,
       "y": 82,
       "cfg": {
        "mode": "statique",
        "ip": "",
        "masque": "",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "PC3",
       "type": "pc",
       "nom": "PC3",
       "x": 85,
       "y": 80,
       "cfg": {
        "mode": "statique",
        "ip": "",
        "masque": "",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      }
     ],
     "cables": [
      {
       "a": "SRV",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC1",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC2",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC3",
       "b": "SW1",
       "type": "droit"
      }
     ]
    },
    "verifs": [
     {
      "type": "dhcp",
      "message": "PC1 n'a pas reçu d'adresse du serveur DHCP.",
      "appareil": "PC1"
     },
     {
      "type": "dhcp",
      "message": "PC2 n'a pas reçu d'adresse du serveur DHCP.",
      "appareil": "PC2"
     },
     {
      "type": "dhcp",
      "message": "PC3 n'a pas reçu d'adresse du serveur DHCP.",
      "appareil": "PC3"
     },
     {
      "type": "joignables",
      "message": "Les PC et le serveur doivent se joindre.",
      "appareils": [
       "PC1",
       "PC2",
       "PC3",
       "SRV"
      ]
     }
    ],
    "points": 4
   },
   {
    "id": "r2",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 12,
       "y": 30,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.10",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": "192.168.1.2"
       },
       "fixe": true
      },
      {
       "id": "SW1",
       "type": "switch",
       "nom": "SW1",
       "x": 45,
       "y": 55,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "DNS",
       "type": "serveur",
       "nom": "DNS",
       "x": 80,
       "y": 20,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.2",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": ""
       },
       "fixe": true
      },
      {
       "id": "WEB",
       "type": "serveur",
       "nom": "WEB",
       "x": 80,
       "y": 82,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.1.80",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": "",
        "web": true
       },
       "fixe": true
      }
     ],
     "cables": [
      {
       "a": "PC1",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "DNS",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "WEB",
       "b": "SW1",
       "type": "droit"
      }
     ]
    },
    "verifs": [
     {
      "type": "nomResolu",
      "message": "PC1 n'obtient pas l'adresse de www.station.astro.",
      "de": "PC1",
      "nom": "www.station.astro"
     },
     {
      "type": "ping",
      "message": "Le ping par le nom ne marche pas encore.",
      "de": "PC1",
      "vers": "www.station.astro"
     }
    ],
    "points": 2
   },
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Request",
     "Discover",
     "Ack",
     "Offer"
    ],
    "ordre": [
     1,
     3,
     0,
     2
    ],
    "points": 2
   }
  ]
 },
 "res-06-e3": {
  "titre": "La station en panne",
  "module": "res-06",
  "taches": [
   {
    "id": "r1",
    "type": "reseau",
    "depart": {
     "appareils": [
      {
       "id": "PC1",
       "type": "pc",
       "nom": "PC1",
       "x": 8,
       "y": 18,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.10.11",
        "masque": "255.255.255.0",
        "passerelle": "192.168.10.1",
        "dns": "192.168.20.10"
       },
       "fixe": true
      },
      {
       "id": "PC2",
       "type": "pc",
       "nom": "PC2",
       "x": 8,
       "y": 52,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.10.12",
        "masque": "255.255.255.0",
        "passerelle": "",
        "dns": "192.168.20.10"
       },
       "fixe": true
      },
      {
       "id": "PC3",
       "type": "pc",
       "nom": "PC3",
       "x": 8,
       "y": 86,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.10.12",
        "masque": "255.255.255.0",
        "passerelle": "192.168.10.1",
        "dns": "192.168.20.10"
       },
       "fixe": true
      },
      {
       "id": "SW1",
       "type": "switch",
       "nom": "SW1",
       "x": 32,
       "y": 52,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "R1",
       "type": "routeur",
       "nom": "R1",
       "x": 55,
       "y": 52,
       "cfg": {
        "interfaces": {
         "g0": {
          "ip": "192.168.10.1",
          "masque": "255.255.255.0"
         },
         "g1": {
          "ip": "192.168.20.1",
          "masque": "255.255.255.0"
         }
        },
        "routes": []
       },
       "fixe": true
      },
      {
       "id": "SW2",
       "type": "switch",
       "nom": "SW2",
       "x": 76,
       "y": 52,
       "cfg": {},
       "fixe": true
      },
      {
       "id": "SRV",
       "type": "serveur",
       "nom": "SRV",
       "x": 92,
       "y": 30,
       "cfg": {
        "mode": "statique",
        "ip": "192.168.20.10",
        "masque": "255.255.255.0",
        "passerelle": "192.168.20.254",
        "dns": "",
        "annuaire": [
         {
          "nom": "intranet.station.astro",
          "ip": "192.168.20.10"
         }
        ],
        "web": true
       },
       "fixe": true
      }
     ],
     "cables": [
      {
       "a": "PC1",
       "b": "SW1",
       "type": "croise"
      },
      {
       "a": "PC2",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "PC3",
       "b": "SW1",
       "type": "droit"
      },
      {
       "a": "SW1",
       "b": "R1",
       "type": "droit"
      },
      {
       "a": "R1",
       "b": "SW2",
       "type": "droit"
      },
      {
       "a": "SW2",
       "b": "SRV",
       "type": "droit"
      }
     ]
    },
    "verifs": [
     {
      "type": "cablesCorrects",
      "message": "Panne 1 : un câble est éteint (rouge)."
     },
     {
      "type": "ipUniques",
      "message": "Panne 2 : deux PC ont la même adresse IP."
     },
     {
      "type": "config",
      "message": "Panne 3 : un PC n'a pas de passerelle.",
      "appareil": "PC2",
      "champ": "passerelle",
      "valeur": "192.168.10.1"
     },
     {
      "type": "config",
      "message": "Panne 4 : la passerelle du serveur n'est pas l'adresse du routeur.",
      "appareil": "SRV",
      "champ": "passerelle",
      "valeur": "192.168.20.1"
     },
     {
      "type": "joignables",
      "message": "Tous les appareils ne se joignent pas encore.",
      "appareils": [
       "PC1",
       "PC2",
       "PC3",
       "SRV"
      ]
     },
     {
      "type": "nomResolu",
      "message": "PC1 ne trouve pas intranet.station.astro.",
      "de": "PC1",
      "nom": "intranet.station.astro"
     }
    ],
    "points": 6
   },
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "ping de la passerelle",
     "Vérifier le câble et le voyant",
     "ping d'un nom",
     "ipconfig",
     "ping d'une adresse extérieure",
     "ping 127.0.0.1"
    ],
    "ordre": [
     1,
     3,
     5,
     0,
     4,
     2
    ],
    "points": 2
   }
  ]
 }
};
