// Entrainements.gs — COPIE AUTOMATIQUE des entraînements publics (modules/tableur/contenu). Ne pas modifier : lancer node tools/sync-engine.js
// Le serveur les recorrige pour décider qu'un entraînement est réussi (et donc qu'il rapporte un booster).
var ENTRAINEMENTS = {
 "calc-01-e0": {
  "titre": "Remplir un tableau",
  "module": "calc-01",
  "grille": [
   [
    "Article",
    "Quantité",
    "Prix (€)"
   ],
   [
    "Appareil photo",
    1,
    189
   ],
   [
    "Sac de transport",
    1,
    35.5
   ],
   [
    "",
    "",
    ""
   ],
   [
    "",
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "A2:A3",
    "liste": [
     "Appareil photo",
     "Sac de transport",
     "Flash",
     "Objectif zoom",
     "Batterie",
     "Lampe LED",
     "Filtre",
     "Chargeur"
    ],
    "unique": true
   },
   {
    "plage": "B2:B3",
    "min": 1,
    "max": 4,
    "pas": 1
   },
   {
    "plage": "C2:C3",
    "min": 5,
    "max": 220,
    "pas": 0.5
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "a4",
    "type": "saisie",
    "cell": "A4",
    "attendu": "Trépied",
    "points": 1
   },
   {
    "id": "b4",
    "type": "saisie",
    "cell": "B4",
    "attendu": 2,
    "points": 1
   },
   {
    "id": "c4",
    "type": "saisie",
    "cell": "C4",
    "attendu": 24.9,
    "points": 1
   },
   {
    "id": "a5",
    "type": "saisie",
    "cell": "A5",
    "attendu": "Carte mémoire",
    "points": 1
   },
   {
    "id": "b5",
    "type": "saisie",
    "cell": "B5",
    "attendu": 6,
    "points": 1
   },
   {
    "id": "c5",
    "type": "saisie",
    "cell": "C5",
    "attendu": 12.5,
    "points": 1
   }
  ]
 },
 "calc-01-e1": {
  "titre": "Le total des ventes",
  "module": "calc-01",
  "grille": [
   [
    "Trimestre",
    "Ventes (€)"
   ],
   [
    "T1",
    1250
   ],
   [
    "T2",
    1480
   ],
   [
    "T3",
    1120
   ],
   [
    "T4",
    1850
   ],
   [
    "Total",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "B2:B5",
    "min": 800,
    "max": 2600,
    "pas": 10
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "total",
    "cell": "B6",
    "ref": "=SOMME(B2:B5)",
    "mustUse": [
     "SOMME"
    ],
    "points": 2
   }
  ]
 },
 "calc-01-e2": {
  "titre": "Total, moyenne et recette",
  "module": "calc-01",
  "grille": [
   [
    "Jour",
    "Crêpes vendues",
    "",
    "Prix d'une crêpe (€)",
    1.5
   ],
   [
    "Lundi",
    42
   ],
   [
    "Mardi",
    38
   ],
   [
    "Mercredi",
    65
   ],
   [
    "Jeudi",
    40
   ],
   [
    "Vendredi",
    57
   ],
   [
    "Samedi",
    88
   ],
   [
    "Dimanche",
    73
   ],
   [
    "Total",
    ""
   ],
   [
    "Moyenne par jour",
    ""
   ],
   [
    "Recette (€)",
    ""
   ],
   [
    "Manque pour 500 €",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "B2:B8",
    "min": 20,
    "max": 95,
    "pas": 1
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "total",
    "cell": "B9",
    "ref": "=SOMME(B2:B8)",
    "mustUse": [
     "SOMME"
    ],
    "points": 1
   },
   {
    "id": "moy",
    "cell": "B10",
    "ref": "=MOYENNE(B2:B8)",
    "mustUse": [
     "MOYENNE"
    ],
    "points": 1
   },
   {
    "id": "recette",
    "cell": "B11",
    "ref": "=PRODUIT(B9;E1)",
    "mustUse": [
     "PRODUIT"
    ],
    "points": 1
   },
   {
    "id": "manque",
    "cell": "B12",
    "ref": "=500-B11",
    "mustUse": [],
    "points": 1
   }
  ]
 },
 "calc-01-e5": {
  "titre": "Les pièges des formules",
  "module": "calc-01",
  "grille": [
   [
    "Produit",
    "Stock",
    "Suffisant ?",
    "",
    "Stock minimum",
    10
   ],
   [
    "Cahiers",
    25,
    ""
   ],
   [
    "Stylos",
    10,
    ""
   ],
   [
    "Gommes",
    7,
    ""
   ],
   [
    "Règles",
    12,
    ""
   ],
   [
    "Compas",
    9,
    ""
   ],
   [
    "Total",
    ""
   ],
   [
    "Moyenne",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "F1",
    "liste": [
     8,
     10,
     12,
     15
    ]
   },
   {
    "plage": "B2",
    "min": 15,
    "max": 40,
    "pas": 1
   },
   {
    "cellule": "B3",
    "egal": "F1"
   },
   {
    "plage": "B4:B6",
    "min": 2,
    "max": 30,
    "pas": 1
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "b7",
    "cell": "B7",
    "ref": "=SOMME(B2:B6)",
    "mustUse": [
     "SOMME"
    ],
    "points": 1
   },
   {
    "id": "c2",
    "cell": "C2",
    "ref": "=SI(B2>=$F$1;\"Oui\";\"Non\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c3",
    "cell": "C3",
    "ref": "=SI(B3>=$F$1;\"Oui\";\"Non\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c4",
    "cell": "C4",
    "ref": "=SI(B4>=$F$1;\"Oui\";\"Non\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c5",
    "cell": "C5",
    "ref": "=SI(B5>=$F$1;\"Oui\";\"Non\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c6",
    "cell": "C6",
    "ref": "=SI(B6>=$F$1;\"Oui\";\"Non\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "b8",
    "cell": "B8",
    "ref": "=MOYENNE(B2:B6)",
    "mustUse": [
     "MOYENNE"
    ],
    "points": 1
   }
  ]
 },
 "calc-01-e3": {
  "titre": "Réussi ou échec ?",
  "module": "calc-01",
  "grille": [
   [
    "Élève",
    "Note /20",
    "Résultat"
   ],
   [
    "Alex",
    14,
    ""
   ],
   [
    "Bilal",
    8,
    ""
   ],
   [
    "Chloé",
    11,
    ""
   ],
   [
    "Dylan",
    9.5,
    ""
   ],
   [
    "Emma",
    10,
    ""
   ],
   [
    "Farid",
    16.5,
    ""
   ],
   [
    "",
    "",
    ""
   ],
   [
    "Moyenne de la classe",
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "A2:A7",
    "liste": [
     "Alex",
     "Bilal",
     "Chloé",
     "Dylan",
     "Emma",
     "Farid",
     "Inès",
     "Jules",
     "Lina",
     "Maël",
     "Nora",
     "Oscar",
     "Sarah",
     "Tom",
     "Yasmine",
     "Zoé",
     "Hugo",
     "Manon"
    ],
    "unique": true
   },
   {
    "plage": "B2:B5",
    "min": 3,
    "max": 19,
    "pas": 0.5
   },
   {
    "plage": "B7",
    "min": 3,
    "max": 19,
    "pas": 0.5
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "c2",
    "cell": "C2",
    "ref": "=SI(B2>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c3",
    "cell": "C3",
    "ref": "=SI(B3>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c4",
    "cell": "C4",
    "ref": "=SI(B4>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c5",
    "cell": "C5",
    "ref": "=SI(B5>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c6",
    "cell": "C6",
    "ref": "=SI(B6>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c7",
    "cell": "C7",
    "ref": "=SI(B7>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "b9",
    "cell": "B9",
    "ref": "=MOYENNE(B2:B7)",
    "mustUse": [
     "MOYENNE"
    ],
    "points": 2
   },
   {
    "id": "recopie",
    "type": "recopie",
    "plage": "C2:C7",
    "points": 1
   }
  ]
 },
 "calc-01-e4": {
  "titre": "Les soldes",
  "module": "calc-01",
  "grille": [
   [
    "Article",
    "Prix (€)",
    "Remise (€)",
    "Prix soldé (€)",
    "",
    "Taux de remise",
    0.2
   ],
   [
    "Veste",
    80,
    "",
    ""
   ],
   [
    "Pull",
    45,
    "",
    ""
   ],
   [
    "Baskets",
    95,
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "G1",
    "liste": [
     0.1,
     0.15,
     0.2,
     0.25,
     0.3,
     0.4
    ]
   },
   {
    "plage": "B2:B4",
    "min": 20,
    "max": 150,
    "pas": 5
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "c2",
    "cell": "C2",
    "ref": "=B2*$G$1",
    "points": 1
   },
   {
    "id": "c3",
    "cell": "C3",
    "ref": "=B3*$G$1",
    "points": 1
   },
   {
    "id": "c4",
    "cell": "C4",
    "ref": "=B4*$G$1",
    "points": 1
   },
   {
    "id": "d2",
    "cell": "D2",
    "ref": "=B2-C2",
    "points": 1
   },
   {
    "id": "d3",
    "cell": "D3",
    "ref": "=B3-C3",
    "points": 1
   },
   {
    "id": "d4",
    "cell": "D4",
    "ref": "=B4-C4",
    "points": 1
   }
  ]
 },
 "calc-01-e6": {
  "titre": "Figer le taux avec $",
  "module": "calc-01",
  "grille": [
   [
    "Article",
    "Prix HT (€)",
    "TVA (€)",
    "Prix TTC (€)",
    "Taux de TVA",
    0.21
   ],
   [
    "Casque audio",
    40,
    "",
    ""
   ],
   [
    "Webcam",
    55,
    "",
    ""
   ],
   [
    "Clé USB",
    12,
    "",
    ""
   ],
   [
    "Imprimante",
    130,
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "B2:B5",
    "min": 8,
    "max": 180,
    "pas": 1
   },
   {
    "plage": "F1",
    "liste": [
     0.06,
     0.12,
     0.21
    ]
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "c2",
    "cell": "C2",
    "ref": "=B2*$F$1",
    "points": 1
   },
   {
    "id": "c3",
    "cell": "C3",
    "ref": "=B3*$F$1",
    "points": 1
   },
   {
    "id": "c4",
    "cell": "C4",
    "ref": "=B4*$F$1",
    "points": 1
   },
   {
    "id": "c5",
    "cell": "C5",
    "ref": "=B5*$F$1",
    "points": 1
   },
   {
    "id": "recopie",
    "type": "recopie",
    "plage": "C2:C5",
    "points": 1
   },
   {
    "id": "d2",
    "cell": "D2",
    "ref": "=B2+C2",
    "points": 1
   },
   {
    "id": "d3",
    "cell": "D3",
    "ref": "=B3+C3",
    "points": 1
   },
   {
    "id": "d4",
    "cell": "D4",
    "ref": "=B4+C4",
    "points": 1
   },
   {
    "id": "d5",
    "cell": "D5",
    "ref": "=B5+C5",
    "points": 1
   }
  ]
 },
 "calc-02-e4": {
  "titre": "Les formats de nombre",
  "module": "calc-02",
  "grille": [
   [
    "Article",
    "Prix",
    "Remise",
    "Poids (kg)"
   ],
   [
    "Ordinateur portable",
    649,
    0.1,
    1.8
   ],
   [
    "Tablette",
    299.9,
    0.15,
    0.47
   ],
   [
    "Écran 24 pouces",
    159,
    0.05,
    3.25
   ],
   [
    "Imprimante",
    89.5,
    0.2,
    4.6
   ],
   [
    "Routeur",
    59.99,
    0,
    0.35
   ],
   [
    "Total",
    "",
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "B2:B6",
    "min": 20,
    "max": 900,
    "pas": 0.01
   },
   {
    "plage": "C2:C6",
    "liste": [
     0,
     0.05,
     0.1,
     0.15,
     0.2,
     0.25
    ]
   },
   {
    "plage": "D2:D6",
    "min": 0.2,
    "max": 6,
    "pas": 0.05
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "prix",
    "type": "format",
    "plage": "B2:B6",
    "attendu": {
     "format": "monetaire"
    },
    "points": 1
   },
   {
    "id": "remises",
    "type": "format",
    "plage": "C2:C6",
    "attendu": {
     "format": "pourcent"
    },
    "points": 1
   },
   {
    "id": "poids",
    "type": "format",
    "plage": "D2:D6",
    "attendu": {
     "format": "decimal",
     "decimales": 2
    },
    "points": 1
   },
   {
    "id": "b7",
    "cell": "B7",
    "ref": "=SOMME(B2:B6)",
    "mustUse": [
     "SOMME"
    ],
    "points": 1
   },
   {
    "id": "total",
    "type": "format",
    "plage": "B7",
    "attendu": {
     "format": "monetaire"
    },
    "points": 1
   }
  ]
 },
 "calc-02-e1": {
  "titre": "Mettre en page une facture",
  "module": "calc-02",
  "grille": [
   [
    "Facture n° 2026-118",
    "",
    "",
    ""
   ],
   [
    "Article",
    "Prix unitaire",
    "Quantité",
    "Total"
   ],
   [
    "Clé USB 64 Go",
    12.9,
    4,
    ""
   ],
   [
    "Souris sans fil",
    18.5,
    2,
    ""
   ],
   [
    "Tapis de souris ergonomique",
    6.75,
    5,
    ""
   ],
   [
    "Hub USB-C",
    34,
    1,
    ""
   ],
   [
    "Total",
    "",
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "B3:B6",
    "min": 2,
    "max": 60,
    "pas": 0.05
   },
   {
    "plage": "C3:C6",
    "min": 1,
    "max": 10,
    "pas": 1
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "d3",
    "cell": "D3",
    "ref": "=PRODUIT(B3;C3)",
    "points": 1,
    "mustUse": [
     "PRODUIT"
    ]
   },
   {
    "id": "d4",
    "cell": "D4",
    "ref": "=PRODUIT(B4;C4)",
    "points": 1,
    "mustUse": [
     "PRODUIT"
    ]
   },
   {
    "id": "d5",
    "cell": "D5",
    "ref": "=PRODUIT(B5;C5)",
    "points": 1,
    "mustUse": [
     "PRODUIT"
    ]
   },
   {
    "id": "d6",
    "cell": "D6",
    "ref": "=PRODUIT(B6;C6)",
    "points": 1,
    "mustUse": [
     "PRODUIT"
    ]
   },
   {
    "id": "d7",
    "cell": "D7",
    "ref": "=SOMME(D3:D6)",
    "points": 1,
    "mustUse": [
     "SOMME"
    ]
   },
   {
    "id": "titre",
    "type": "format",
    "plage": "A1:D1",
    "attendu": {
     "fusion": true,
     "gras": true
    },
    "points": 1
   },
   {
    "id": "entetes",
    "type": "format",
    "plage": "A2:D2",
    "attendu": {
     "gras": true,
     "alignement": "centre"
    },
    "points": 1
   },
   {
    "id": "prix",
    "type": "format",
    "plage": "B3:B6",
    "attendu": {
     "format": "monetaire"
    },
    "points": 1
   },
   {
    "id": "totaux",
    "type": "format",
    "plage": "D3:D7",
    "attendu": {
     "format": "monetaire"
    },
    "points": 1
   },
   {
    "id": "bordures",
    "type": "format",
    "plage": "A2:D7",
    "attendu": {
     "bordures": "toutes"
    },
    "points": 1
   },
   {
    "id": "largeur",
    "type": "format",
    "plage": "A2:A7",
    "attendu": {
     "largeurMin": 120
    },
    "points": 1
   }
  ]
 },
 "calc-02-e3": {
  "titre": "Bordures et contour",
  "module": "calc-02",
  "grille": [
   [
    "Horaire de la semaine",
    "",
    "",
    "",
    "",
    "",
    ""
   ],
   [
    "Heure",
    "Lundi",
    "Mardi",
    "Mercredi",
    "",
    "Légende",
    ""
   ],
   [
    "8 h 20",
    "Français",
    "Math",
    "Bureautique",
    "",
    "B",
    "Bureautique"
   ],
   [
    "9 h 10",
    "Math",
    "Bureautique",
    "Sciences",
    "",
    "S",
    "Sciences"
   ],
   [
    "10 h 15",
    "Sciences",
    "Français",
    "Math",
    "",
    "",
    ""
   ],
   [
    "11 h 05",
    "Bureautique",
    "Sciences",
    "Français",
    "",
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "B3:D6",
    "liste": [
     "Français",
     "Math",
     "Sciences",
     "Bureautique",
     "Histoire",
     "Anglais",
     "Géographie",
     "Éducation physique"
    ]
   },
   {
    "plage": "A3:A6",
    "liste": [
     "8 h 20",
     "9 h 10",
     "10 h 15",
     "11 h 05",
     "13 h 10",
     "14 h 00",
     "14 h 50"
    ],
    "unique": true
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "quadrillage",
    "type": "format",
    "plage": "A2:D6",
    "attendu": {
     "bordures": "toutes"
    },
    "points": 1
   },
   {
    "id": "contour",
    "type": "format",
    "plage": "A2:D6",
    "attendu": {
     "bordures": "exterieur",
     "exterieurEpais": true
    },
    "points": 1
   },
   {
    "id": "legende",
    "type": "format",
    "plage": "F2:G3",
    "attendu": {
     "bordures": "exterieur"
    },
    "points": 1
   },
   {
    "id": "titre",
    "type": "format",
    "plage": "A1:D1",
    "attendu": {
     "fusion": true
    },
    "points": 1
   }
  ]
 },
 "calc-02-e2": {
  "titre": "Préparer l'impression",
  "module": "calc-02",
  "grille": [
   [
    "Planning des exposés",
    "",
    "",
    ""
   ],
   [
    "Date",
    "Élève",
    "Sujet",
    "Durée (min)"
   ],
   [
    "12 janvier",
    "Alex",
    "Le recyclage",
    10
   ],
   [
    "19 janvier",
    "Bilal",
    "Les volcans",
    12
   ],
   [
    "26 janvier",
    "Chloé",
    "L'énergie solaire",
    8
   ]
  ],
  "variables": [
   {
    "plage": "B3:B5",
    "liste": [
     "Alex",
     "Bilal",
     "Chloé",
     "Dylan",
     "Emma",
     "Farid",
     "Inès",
     "Jules",
     "Lina",
     "Maël",
     "Nora",
     "Oscar",
     "Sarah",
     "Tom",
     "Yasmine",
     "Zoé",
     "Hugo",
     "Manon"
    ],
    "unique": true
   },
   {
    "plage": "D3:D5",
    "min": 5,
    "max": 15,
    "pas": 1
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "page",
    "type": "format",
    "plage": "A1:D5",
    "attendu": {
     "page": {
      "orientation": "paysage",
      "centrerH": true,
      "enTete": true,
      "piedPage": "Page 1"
     }
    },
    "points": 2
   }
  ]
 },
 "calc-03-e3": {
  "titre": "Badges avec CONCATENER",
  "module": "calc-03",
  "grille": [
   [
    "Prénom",
    "Nom",
    "Table",
    "Badge",
    "Place"
   ],
   [
    "Léa",
    "Dubois",
    3,
    "",
    ""
   ],
   [
    "Noah",
    "Lejeune",
    7,
    "",
    ""
   ],
   [
    "Emma",
    "Collin",
    1,
    "",
    ""
   ],
   [
    "Lucas",
    "Renard",
    12,
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "A2:A5",
    "liste": [
     "Alex",
     "Bilal",
     "Chloé",
     "Dylan",
     "Emma",
     "Farid",
     "Inès",
     "Jules",
     "Lina",
     "Maël",
     "Nora",
     "Oscar",
     "Sarah",
     "Tom",
     "Yasmine",
     "Zoé"
    ],
    "unique": true
   },
   {
    "plage": "B2:B5",
    "liste": [
     "Dubois",
     "Lejeune",
     "Collin",
     "Renard",
     "Lambert",
     "Martin",
     "Simon",
     "Laurent",
     "Dupont",
     "Fontaine"
    ],
    "unique": true
   },
   {
    "plage": "C2:C5",
    "min": 1,
    "max": 20,
    "pas": 1
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "d2",
    "cell": "D2",
    "ref": "=CONCATENER(A2;\" \";B2)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "d3",
    "cell": "D3",
    "ref": "=CONCATENER(A3;\" \";B3)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "d4",
    "cell": "D4",
    "ref": "=CONCATENER(A4;\" \";B4)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "d5",
    "cell": "D5",
    "ref": "=CONCATENER(A5;\" \";B5)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "recopieD",
    "type": "recopie",
    "plage": "D2:D5",
    "points": 1
   },
   {
    "id": "e2",
    "cell": "E2",
    "ref": "=CONCATENER(\"Table \";C2)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "e3",
    "cell": "E3",
    "ref": "=CONCATENER(\"Table \";C3)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "e4",
    "cell": "E4",
    "ref": "=CONCATENER(\"Table \";C4)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "e5",
    "cell": "E5",
    "ref": "=CONCATENER(\"Table \";C5)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   }
  ]
 },
 "calc-03-e1": {
  "titre": "Étiquettes de colis",
  "module": "calc-03",
  "grille": [
   [
    "Prénom",
    "Nom",
    "Ville",
    "Étiquette",
    "Poids (kg)"
   ],
   [
    "Léa",
    "Dubois",
    "Arlon",
    "",
    2.4
   ],
   [
    "Noah",
    "Lejeune",
    "Namur",
    "",
    7.8
   ],
   [
    "Emma",
    "Collin",
    "Liège",
    "",
    4.1
   ],
   [
    "Lucas",
    "Renard",
    "Mons",
    "",
    12.5
   ]
  ],
  "variables": [
   {
    "plage": "A2:A5",
    "liste": [
     "Léa",
     "Noah",
     "Emma",
     "Lucas",
     "Inès",
     "Hugo",
     "Zoé",
     "Adam",
     "Lina",
     "Jules"
    ],
    "unique": true
   },
   {
    "plage": "B2:B5",
    "liste": [
     "Dubois",
     "Lejeune",
     "Collin",
     "Renard",
     "Lambert",
     "Martin",
     "Simon",
     "Laurent",
     "Dupont",
     "Fontaine"
    ],
    "unique": true
   },
   {
    "plage": "C2:C5",
    "liste": [
     "Arlon",
     "Namur",
     "Liège",
     "Mons",
     "Bastogne",
     "Virton",
     "Charleroi",
     "Wavre"
    ]
   },
   {
    "plage": "E2:E3",
    "min": 0.5,
    "max": 4.9,
    "pas": 0.1
   },
   {
    "plage": "E4:E5",
    "min": 5.1,
    "max": 15,
    "pas": 0.1
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "d2",
    "cell": "D2",
    "ref": "=A2&\" \"&B2&\" - \"&C2",
    "points": 1
   },
   {
    "id": "d3",
    "cell": "D3",
    "ref": "=A3&\" \"&B3&\" - \"&C3",
    "points": 1
   },
   {
    "id": "d4",
    "cell": "D4",
    "ref": "=A4&\" \"&B4&\" - \"&C4",
    "points": 1
   },
   {
    "id": "d5",
    "cell": "D5",
    "ref": "=A5&\" \"&B5&\" - \"&C5",
    "points": 1
   },
   {
    "id": "recopie",
    "type": "recopie",
    "plage": "D2:D5",
    "points": 1
   },
   {
    "id": "lourds",
    "type": "format",
    "plage": "E2:E5",
    "attendu": {
     "mfc": {
      "condition": {
       "type": "nombre",
       "op": "superieur",
       "valeurs": [
        5
       ]
      },
      "couleur": "rouge"
     }
    },
    "points": 2
   }
  ]
 },
 "calc-03-e2": {
  "titre": "Les couleurs du bulletin",
  "module": "calc-03",
  "grille": [
   [
    "Élève",
    "Note /20",
    "Résultat"
   ],
   [
    "Alex",
    14,
    ""
   ],
   [
    "Bilal",
    8,
    ""
   ],
   [
    "Chloé",
    17.5,
    ""
   ],
   [
    "Dylan",
    9.5,
    ""
   ],
   [
    "Emma",
    10,
    ""
   ],
   [
    "Farid",
    16,
    ""
   ]
  ],
  "variables": [
   {
    "plage": "A2:A7",
    "liste": [
     "Alex",
     "Bilal",
     "Chloé",
     "Dylan",
     "Emma",
     "Farid",
     "Inès",
     "Jules",
     "Lina",
     "Maël",
     "Nora",
     "Oscar",
     "Sarah",
     "Tom",
     "Yasmine",
     "Zoé"
    ],
    "unique": true
   },
   {
    "plage": "B2:B3",
    "min": 3,
    "max": 9.5,
    "pas": 0.5
   },
   {
    "plage": "B4:B5",
    "min": 10,
    "max": 15.5,
    "pas": 0.5
   },
   {
    "plage": "B6:B7",
    "min": 16,
    "max": 20,
    "pas": 0.5
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "c2",
    "cell": "C2",
    "ref": "=SI(B2>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c3",
    "cell": "C3",
    "ref": "=SI(B3>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c4",
    "cell": "C4",
    "ref": "=SI(B4>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c5",
    "cell": "C5",
    "ref": "=SI(B5>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c6",
    "cell": "C6",
    "ref": "=SI(B6>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c7",
    "cell": "C7",
    "ref": "=SI(B7>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "rouge",
    "type": "format",
    "plage": "B2:B7",
    "attendu": {
     "mfc": {
      "condition": {
       "type": "nombre",
       "op": "inferieur",
       "valeurs": [
        10
       ]
      },
      "couleur": "rouge"
     }
    },
    "points": 1
   },
   {
    "id": "vert",
    "type": "format",
    "plage": "B2:B7",
    "attendu": {
     "mfc": {
      "condition": {
       "type": "nombre",
       "op": "superieurEgal",
       "valeurs": [
        16
       ]
      },
      "couleur": "vert"
     }
    },
    "points": 1
   },
   {
    "id": "echec",
    "type": "format",
    "plage": "C2:C7",
    "attendu": {
     "mfc": {
      "condition": {
       "type": "texte",
       "op": "contient",
       "valeurs": [
        "Échec"
       ]
      },
      "couleur": "rouge"
     }
    },
    "points": 1
   }
  ]
 }
};
