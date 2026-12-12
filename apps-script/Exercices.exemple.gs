/**
 * Exercices.exemple.gs — EXEMPLE PUBLIC (exercices de démonstration).
 *
 * Dans l'éditeur Apps Script, ce fichier s'appelle « Exercices.gs ».
 * Les vraies épreuves ne doivent JAMAIS être commitées : le dépôt est public (GitHub Pages gratuit).
 * Garde-les uniquement dans Apps Script (et éventuellement dans apps-script/Exercices.gs en local,
 * fichier ignoré par Git).
 *
 * FORMATIFS : la grille et les cellules doivent être IDENTIQUES à celles de l'énoncé public
 *             (content/calc/<id>.json). Un test automatique le vérifie.
 * SOMMATIFS : l'énoncé complet n'existe qu'ici ; il est envoyé à l'élève uniquement
 *             quand l'épreuve est ouverte, sans les formules de référence (ref).
 *
 * Chaque tâche : { id, cell, ref (formule de référence, syntaxe française), mustUse (fonctions
 * imposées), points, consigne, formatif (le formatif qui entraîne cette compétence) }. La correction compare la formule de l'élève à la référence sur
 * les données de l'énoncé ET sur 3 variantes des données : une formule « recopiée en dur »
 * (=5700, =SOMME(5700)…) est donc refusée.
 *
 * Tâche de mise en forme : { id, type: "format", plage, attendu: {…}, points, consigne }. Clés de attendu :
 * gras, italique, souligne, alignement, format, decimales, remplissage, couleurTexte, fusion, bordures,
 * exterieurEpais, largeurMin, hauteurMin, renvoi, mfc, et page : { orientation: "paysage", centrerH, centrerV,
 * enTete (true ou texte attendu), piedPage, ajusterLargeur, grille, margesMax (cm) } (Format › Page… de l'élève).
 * competence (facultatif) : nom de la compétence affichée dans le suivi ; sinon déduite (SOMME, Fonction SI, Bordures…).
 * SOMMATIFS : versions: { B: { grille: [...] } } donne à la moitié de la classe d'autres données (même structure,
 * mêmes tâches) ; la version de chaque élève est tirée de son code et notée dans l'onglet Sommatif.
 */

var FORMATIFS = {
  "calc-01-f1": {
    titre: "Budget de la classe verte",
    grille: [
      ["Poste", "Montant (€)", "", "Nombre d'élèves", 24],
      ["Transport", 450],
      ["Hébergement", 1280],
      ["Repas", 960],
      ["Activités", 540],
      ["Assurance", 85],
      ["Total", ""],
      ["Moyenne par poste", ""],
      ["Poste le plus cher", ""],
      ["Coût par élève", ""],
    ],
    indice: "Pour le total, la moyenne et le maximum, utilise une plage continue B2:B6 (deux-points). Pour le coût par élève, divise le total (B7) par la cellule qui contient le nombre d'élèves.",
    taches: [
      { id: "total", cell: "B7", ref: "=SOMME(B2:B6)", mustUse: ["SOMME"], points: 2 },
      { id: "moyenne", cell: "B8", ref: "=MOYENNE(B2:B6)", mustUse: ["MOYENNE"], points: 2 },
      { id: "max", cell: "B9", ref: "=MAX(B2:B6)", mustUse: ["MAX"], points: 2 },
      { id: "parEleve", cell: "B10", ref: "=B7/E1", mustUse: [], points: 2 },
    ],
  },
  "calc-01-f2": {
    titre: "Gestion du stock",
    grille: [
      ["Article", "Stock", "Seuil", "Action"],
      ["Clés USB", 42, 20, ""],
      ["Souris", 8, 15, ""],
      ["Claviers", 12, 10, ""],
      ["Câbles HDMI", 3, 10, ""],
      ["Casques", 25, 12, ""],
      ["", "", "", ""],
      ["Articles à commander", "", "", ""],
    ],
    indice: "En D2 : =SI(condition;\"Commander\";\"OK\") avec la condition « le stock est inférieur au seuil ». Recopie ensuite vers le bas. En B8, compte les « Commander » avec NB.SI.",
    taches: [
      { id: "d2", cell: "D2", ref: "=SI(B2<C2;\"Commander\";\"OK\")", mustUse: ["SI"], points: 1 },
      { id: "d3", cell: "D3", ref: "=SI(B3<C3;\"Commander\";\"OK\")", mustUse: ["SI"], points: 1 },
      { id: "d4", cell: "D4", ref: "=SI(B4<C4;\"Commander\";\"OK\")", mustUse: ["SI"], points: 1 },
      { id: "d5", cell: "D5", ref: "=SI(B5<C5;\"Commander\";\"OK\")", mustUse: ["SI"], points: 1 },
      { id: "d6", cell: "D6", ref: "=SI(B6<C6;\"Commander\";\"OK\")", mustUse: ["SI"], points: 1 },
      { id: "nb", cell: "B8", ref: "=NB.SI(D2:D6;\"Commander\")", mustUse: ["NB.SI"], points: 3 },
    ],
  },
  "calc-01-f3": {
    titre: "Bon de commande de fournitures",
    grille: [["Article", "Prix unitaire (€)", "Quantité", "Total (€)", "", "Taux de TVA", 0.21], ["Classeurs", 3.2, 25, ""], ["Stylos", 0.85, 120, ""], ["Cahiers", 1.6, 60, ""], ["Calculatrices", 12.5, 8, ""], ["Total HT", "", "", ""], ["TVA", "", "", ""], ["Total TTC", "", "", ""]],
    indice: "Total d'une ligne : =B2*C2, puis recopie. Total HT : =SOMME(D2:D5). TVA : le total HT multiplié par la cellule du taux (G1), jamais par 21. Total TTC : total HT + TVA.",
    taches: [
      { id: "d2", cell: "D2", ref: "=B2*C2", points: 1 },
      { id: "d3", cell: "D3", ref: "=B3*C3", points: 1 },
      { id: "d4", cell: "D4", ref: "=B4*C4", points: 1 },
      { id: "d5", cell: "D5", ref: "=B5*C5", points: 1 },
      { id: "d6", cell: "D6", ref: "=SOMME(D2:D5)", mustUse: ["SOMME"], points: 2 },
      { id: "d7", cell: "D7", ref: "=D6*G1", points: 2 },
      { id: "d8", cell: "D8", ref: "=D6+D7", points: 2 },
    ],
  },
  "calc-01-f4": {
    titre: "Primes des vendeurs",
    grille: [["Vendeur", "Ventes (€)", "Prime (€)", "", "Objectif (€)", 2000], ["Nadia", 2450, "", "", "Taux de prime", 0.05], ["Hugo", 1800, ""], ["Inès", 3100, ""], ["Tom", 1950, ""], ["Zoé", 2000, ""], ["", "", ""], ["Vendeurs avec prime", "", ""]],
    indice: "En C2 : =SI(B2>=$F$1;B2*$F$2;0). Les dollars gardent F1 et F2 pendant la recopie. Zoé a exactement l'objectif : utilise >=. En B8 : =NB.SI(C2:C6;\">0\").",
    taches: [
      { id: "c2", cell: "C2", ref: "=SI(B2>=$F$1;B2*$F$2;0)", mustUse: ["SI"], points: 1 },
      { id: "c3", cell: "C3", ref: "=SI(B3>=$F$1;B3*$F$2;0)", mustUse: ["SI"], points: 1 },
      { id: "c4", cell: "C4", ref: "=SI(B4>=$F$1;B4*$F$2;0)", mustUse: ["SI"], points: 1 },
      { id: "c5", cell: "C5", ref: "=SI(B5>=$F$1;B5*$F$2;0)", mustUse: ["SI"], points: 1 },
      { id: "c6", cell: "C6", ref: "=SI(B6>=$F$1;B6*$F$2;0)", mustUse: ["SI"], points: 1 },
      { id: "nb", cell: "B8", ref: "=NB.SI(C2:C6;\">0\")", mustUse: ["NB.SI"], points: 3 },
    ],
  },
  "calc-02-f1": {
    titre: "Relevé de notes mis en page",
    grille: [["Relevé de notes — Bureautique", "", "", "", ""], ["Élève", "Test 1", "Test 2", "Test 3", "Moyenne"], ["Alex Martin", 14, 12.5, 16, ""], ["Bilal Haddad", 9, 11, 8.5, ""], ["Chloé Lambert", 17, 15.5, 18, ""], ["Dylan Petit", 11.5, 9, 12, ""], ["Moyenne de la classe", "", "", "", ""]],
    indice: "Moyenne d'un élève : =MOYENNE(B3:D3). Une décimale : bouton 0,0 puis « supprimer une décimale », ou Format › Cellules…. Contour épais : après « Toutes les bordures », choisis « Bordure extérieure épaisse ».",
    taches: [{"id": "e3", "cell": "E3", "ref": "=MOYENNE(B3:D3)", "consigne": "Moyenne de l'élève (MOYENNE).", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "e4", "cell": "E4", "ref": "=MOYENNE(B4:D4)", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "e5", "cell": "E5", "ref": "=MOYENNE(B5:D5)", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "e6", "cell": "E6", "ref": "=MOYENNE(B6:D6)", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "b7", "cell": "B7", "ref": "=MOYENNE(B3:B6)", "consigne": "Moyenne de la classe pour ce test.", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "c7", "cell": "C7", "ref": "=MOYENNE(C3:C6)", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "d7", "cell": "D7", "ref": "=MOYENNE(D3:D6)", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "titre", "type": "format", "plage": "A1:E1", "attendu": {"fusion": true}, "consigne": "Titre fusionné et centré sur A1:E1.", "points": 1}, {"id": "entetes", "type": "format", "plage": "A2:E2", "attendu": {"gras": true, "alignement": "centre", "remplissage": true}, "consigne": "En-têtes en gras, centrés, avec une couleur d'arrière-plan.", "points": 1}, {"id": "decimales", "type": "format", "plage": "B3:E7", "attendu": {"format": "decimal", "decimales": 1}, "consigne": "Notes et moyennes avec exactement 1 décimale.", "points": 2}, {"id": "quadrillage", "type": "format", "plage": "A2:E7", "attendu": {"bordures": "toutes"}, "consigne": "Toutes les bordures sur A2:E7.", "points": 1}, {"id": "contour", "type": "format", "plage": "A2:E7", "attendu": {"bordures": "exterieur", "exterieurEpais": true}, "consigne": "Contour épais autour de A2:E7.", "points": 1}, {"id": "largeur", "type": "format", "plage": "A2:A7", "attendu": {"largeurMin": 150}, "consigne": "Colonne A assez large.", "points": 1}],
  },
  "calc-03-f1": {
    titre: "Résultats de l'interrogation",
    grille: [["Prénom", "Nom", "Note /20", "Résultat", "Message"], ["Alex", "Martin", 14, "", ""], ["Bilal", "Haddad", 8, "", ""], ["Chloé", "Lambert", 11, "", ""], ["Dylan", "Petit", 9.5, "", ""], ["Emma", "Renard", 10, "", ""]],
    indice: "D2 : =SI(C2>=10;\"Réussi\";\"Échec\"). E2 : =A2&\" : \"&D2. Mise en forme conditionnelle : sélectionne la plage puis Format › Conditionnel › Condition….",
    taches: [{"id": "d2", "cell": "D2", "ref": "=SI(C2>=10;\"Réussi\";\"Échec\")", "consigne": "Résultat (SI) : Réussi à partir de 10.", "points": 1, "mustUse": ["SI"]}, {"id": "d3", "cell": "D3", "ref": "=SI(C3>=10;\"Réussi\";\"Échec\")", "points": 1, "mustUse": ["SI"]}, {"id": "d4", "cell": "D4", "ref": "=SI(C4>=10;\"Réussi\";\"Échec\")", "points": 1, "mustUse": ["SI"]}, {"id": "d5", "cell": "D5", "ref": "=SI(C5>=10;\"Réussi\";\"Échec\")", "points": 1, "mustUse": ["SI"]}, {"id": "d6", "cell": "D6", "ref": "=SI(C6>=10;\"Réussi\";\"Échec\")", "points": 1, "mustUse": ["SI"]}, {"id": "e2", "cell": "E2", "ref": "=A2&\" : \"&D2", "consigne": "Message : « Alex : Réussi ».", "points": 1}, {"id": "e3", "cell": "E3", "ref": "=A3&\" : \"&D3", "points": 1}, {"id": "e4", "cell": "E4", "ref": "=A4&\" : \"&D4", "points": 1}, {"id": "e5", "cell": "E5", "ref": "=A5&\" : \"&D5", "points": 1}, {"id": "e6", "cell": "E6", "ref": "=A6&\" : \"&D6", "points": 1}, {"id": "echecs", "type": "format", "plage": "D2:D6", "attendu": {"mfc": {"condition": {"type": "texte", "op": "contient", "valeurs": ["Échec"]}, "couleur": "rouge"}}, "consigne": "Les « Échec » en rouge (mise en forme conditionnelle).", "points": 2}, {"id": "notes", "type": "format", "plage": "C2:C6", "attendu": {"mfc": {"condition": {"type": "nombre", "op": "superieurEgal", "valeurs": [10]}, "couleur": "vert"}}, "consigne": "Les notes d'au moins 10 en vert (mise en forme conditionnelle).", "points": 2}],
  },
  "calc-01-f5": {
    titre: "Répétition générale : devis BureauPlus",
    grille: [["Article", "Prix unitaire (€)", "Quantité", "Total (€)", "", "Paramètres", ""], ["Chaise de bureau", 89, 4, "", "", "Seuil de remise (€)", 600], ["Lampe LED", 24.5, 6, "", "", "Taux de remise", 0.08], ["Caisson à tiroirs", 119, 1, "", "", "Taux de TVA", 0.21], ["Repose-pieds", 32, 5, "", "", "", ""], ["Total HT", "", "", "", "", "", ""], ["Remise", "", "", "", "", "", ""], ["TVA", "", "", "", "", "", ""], ["Total TTC", "", "", "", "", "", ""], ["Lignes avec quantité ≥ 5", "", "", "", "", "", ""]],
    indice: "Totaux de ligne : =B2*C2. Total HT : =SOMME(D2:D5). Remise : =SI(D6>=G2;D6*G3;0). TVA : =(D6-D7)*G4. Total TTC : =D6-D7+D8. Lignes : =NB.SI(C2:C5;\">=5\").",
    taches: [{"id": "d2", "cell": "D2", "ref": "=B2*C2", "consigne": "Total de la ligne (prix × quantité).", "points": 1}, {"id": "d3", "cell": "D3", "ref": "=B3*C3", "consigne": "Total de la ligne.", "points": 1}, {"id": "d4", "cell": "D4", "ref": "=B4*C4", "consigne": "Total de la ligne.", "points": 1}, {"id": "d5", "cell": "D5", "ref": "=B5*C5", "consigne": "Total de la ligne.", "points": 1}, {"id": "d6", "cell": "D6", "ref": "=SOMME(D2:D5)", "mustUse": ["SOMME"], "consigne": "Total HT avec SOMME.", "points": 2}, {"id": "d7", "cell": "D7", "ref": "=SI(D6>=G2;D6*G3;0)", "mustUse": ["SI"], "consigne": "Remise : si le total HT atteint le seuil (G2), total HT × taux (G3), sinon 0.", "points": 3}, {"id": "d8", "cell": "D8", "ref": "=(D6-D7)*G4", "consigne": "TVA sur le total HT après remise.", "points": 2}, {"id": "d9", "cell": "D9", "ref": "=D6-D7+D8", "consigne": "Total TTC.", "points": 2}, {"id": "d10", "cell": "D10", "ref": "=NB.SI(C2:C5;\">=5\")", "mustUse": ["NB.SI"], "consigne": "Nombre de lignes dont la quantité est d'au moins 5 (NB.SI).", "points": 2}],
  },
  "calc-03-f2": {
    titre: "Répétition générale : bulletin de la classe",
    grille: [["Bulletin — 2e période", "", "", "", "", "", "", ""], ["Prénom", "Nom", "Français", "Math", "Sciences", "Moyenne", "Résultat", "Élève", "", "Seuil de réussite", 12], ["Lina", "Collin", 13, 11, 14.5, "", "", ""], ["Malik", "Bernard", 10, 9.5, 12, "", "", ""], ["Nora", "Simon", 16, 17, 15, "", "", ""], ["Oscar", "Leroy", 8, 11.5, 10, "", "", ""], ["Moyenne de la classe", "", "", "", "", "", "", ""]],
    indice: "F3 : =MOYENNE(C3:E3). G3 : =SI(F3>=$K$2;\"Réussi\";\"Échec\"). H3 : =A3&\" \"&B3. La mise en page se règle dans Format › Page… (onglet Page : Paysage, Centrer horizontalement ; En-tête : ton nom).",
    taches: [{"id": "f3", "cell": "F3", "ref": "=MOYENNE(C3:E3)", "mustUse": ["MOYENNE"], "consigne": "Moyenne de l'élève (MOYENNE).", "points": 1}, {"id": "f4", "cell": "F4", "ref": "=MOYENNE(C4:E4)", "mustUse": ["MOYENNE"], "consigne": "Moyenne de l'élève.", "points": 1}, {"id": "f5", "cell": "F5", "ref": "=MOYENNE(C5:E5)", "mustUse": ["MOYENNE"], "consigne": "Moyenne de l'élève.", "points": 1}, {"id": "f6", "cell": "F6", "ref": "=MOYENNE(C6:E6)", "mustUse": ["MOYENNE"], "consigne": "Moyenne de l'élève.", "points": 1}, {"id": "g3", "cell": "G3", "ref": "=SI(F3>=$K$2;\"Réussi\";\"Échec\")", "mustUse": ["SI"], "consigne": "« Réussi » si la moyenne atteint le seuil (K2), sinon « Échec ».", "points": 1}, {"id": "g4", "cell": "G4", "ref": "=SI(F4>=$K$2;\"Réussi\";\"Échec\")", "mustUse": ["SI"], "consigne": "Résultat.", "points": 1}, {"id": "g5", "cell": "G5", "ref": "=SI(F5>=$K$2;\"Réussi\";\"Échec\")", "mustUse": ["SI"], "consigne": "Résultat.", "points": 1}, {"id": "g6", "cell": "G6", "ref": "=SI(F6>=$K$2;\"Réussi\";\"Échec\")", "mustUse": ["SI"], "consigne": "Résultat.", "points": 1}, {"id": "h3", "cell": "H3", "ref": "=A3&\" \"&B3", "consigne": "Prénom et nom séparés par un espace.", "points": 1}, {"id": "h4", "cell": "H4", "ref": "=A4&\" \"&B4", "consigne": "Prénom et nom.", "points": 1}, {"id": "h5", "cell": "H5", "ref": "=A5&\" \"&B5", "consigne": "Prénom et nom.", "points": 1}, {"id": "h6", "cell": "H6", "ref": "=A6&\" \"&B6", "consigne": "Prénom et nom.", "points": 1}, {"id": "f7", "cell": "F7", "ref": "=MOYENNE(F3:F6)", "mustUse": ["MOYENNE"], "consigne": "Moyenne de la classe.", "points": 1}, {"id": "titre", "type": "format", "plage": "A1:H1", "attendu": {"fusion": true, "gras": true}, "consigne": "Titre fusionné et centré sur A1:H1, en gras.", "points": 1}, {"id": "decimales", "type": "format", "plage": "C3:F7", "attendu": {"format": "decimal", "decimales": 1}, "consigne": "Notes et moyennes (C3:F7) avec une décimale.", "points": 1}, {"id": "contour", "type": "format", "plage": "A2:H7", "attendu": {"bordures": "toutes", "exterieurEpais": true}, "consigne": "Toutes les bordures sur A2:H7, contour épais.", "points": 2}, {"id": "echecs", "type": "format", "plage": "G3:G6", "attendu": {"mfc": {"condition": {"type": "texte", "op": "contient", "valeurs": ["Échec"]}, "couleur": "rouge"}}, "consigne": "Mise en forme conditionnelle : les « Échec » en rouge.", "points": 2}, {"id": "page", "type": "format", "plage": "A1:H7", "attendu": {"page": {"orientation": "paysage", "centrerH": true, "enTete": true}}, "consigne": "Mise en page : paysage, tableau centré horizontalement, ton prénom et ton nom dans l'en-tête (Format › Page…). Vérifie avec Fichier › Aperçu.", "points": 2}],
  },
};

var SOMMATIFS = {
  "S1": {
    titre: "Exemple : facture de matériel",
    // Formatifs qui préparent cette épreuve (affichés au professeur avant l'ouverture)
    preparation: ["calc-01-f1", "calc-01-f2", "calc-01-f3", "calc-01-f4", "calc-01-f5"],
    consigne: "Complète la facture de la société (exemple public, pas une vraie épreuve). Utilise toujours des références de cellules (jamais de nombres recopiés) : les paramètres de la colonne G doivent pouvoir changer sans que tu doives modifier tes formules.",
    grille: [
      ["Article", "Prix unitaire (€)", "Quantité", "Total (€)", "", "Paramètres", ""],
      ["Écran 24 pouces", 149.9, 2, "", "", "Seuil de remise (€)", 500],
      ["Clavier sans fil", 39.5, 6, "", "", "Taux de remise", 0.1],
      ["Webcam HD", 59, 3, "", "", "Taux de TVA", 0.21],
      ["Station d'accueil", 129, 1, "", "", "", ""],
      ["Total HT", "", "", "", "", "", ""],
      ["Remise", "", "", "", "", "", ""],
      ["TVA", "", "", "", "", "", ""],
      ["Total TTC", "", "", "", "", "", ""],
      ["Lignes avec quantité ≥ 5", "", "", "", "", "", ""],
    ],
    // Version B : mêmes tâches et même structure, autres données (tirée au hasard pour la moitié de la classe).
    versions: {
      B: {
        grille: [
          ["Article", "Prix unitaire (€)", "Quantité", "Total (€)", "", "Paramètres", ""],
          ["Imprimante laser", 189, 1, "", "", "Seuil de remise (€)", 400],
          ["Souris ergonomique", 24.9, 8, "", "", "Taux de remise", 0.05],
          ["Casque audio", 45, 2, "", "", "Taux de TVA", 0.21],
          ["Disque SSD 1 To", 79.5, 5, "", "", "", ""],
          ["Total HT", "", "", "", "", "", ""],
          ["Remise", "", "", "", "", "", ""],
          ["TVA", "", "", "", "", "", ""],
          ["Total TTC", "", "", "", "", "", ""],
          ["Lignes avec quantité ≥ 5", "", "", "", "", "", ""],
        ],
      },
    },
    largeurs: { A: 190, B: 120, C: 80, D: 110, F: 150, G: 80 },
    mise_en_forme: { gras: ["A1:G1", "A6:A10"], monetaire: ["B2:B5", "D2:D9"], pourcent: ["G3:G4"] },
    taches: [
      { id: "d2", cell: "D2", formatif: "calc-01-f3", ref: "=B2*C2", consigne: "Total de la ligne (prix × quantité).", points: 1 },
      { id: "d3", cell: "D3", formatif: "calc-01-f3", ref: "=B3*C3", consigne: "Total de la ligne.", points: 1 },
      { id: "d4", cell: "D4", formatif: "calc-01-f3", ref: "=B4*C4", consigne: "Total de la ligne.", points: 1 },
      { id: "d5", cell: "D5", formatif: "calc-01-f3", ref: "=B5*C5", consigne: "Total de la ligne.", points: 1 },
      { id: "d6", cell: "D6", formatif: "calc-01-f1", ref: "=SOMME(D2:D5)", mustUse: ["SOMME"], consigne: "Total HT avec la fonction SOMME.", points: 2 },
      { id: "d7", cell: "D7", formatif: "calc-01-f4", ref: "=SI(D6>=G2;D6*G3;0)", mustUse: ["SI"], consigne: "Remise : si le total HT atteint le seuil (G2), la remise vaut total HT × taux (G3), sinon 0.", points: 3 },
      { id: "d8", cell: "D8", formatif: "calc-01-f3", ref: "=(D6-D7)*G4", consigne: "TVA calculée sur le total HT après remise.", points: 2 },
      { id: "d9", cell: "D9", formatif: "calc-01-f3", ref: "=D6-D7+D8", consigne: "Total TTC.", points: 2 },
      { id: "d10", cell: "D10", formatif: "calc-01-f2", ref: "=NB.SI(C2:C5;\">=5\")", mustUse: ["NB.SI"], consigne: "Nombre de lignes dont la quantité est d'au moins 5 (NB.SI).", points: 2 },
    ],
  },
  "S2": {
    titre: "Bulletin de la classe",
    consigne: "Complète et mets en page le bulletin (mise en page d'impression comprise : Format › Page…). Utilise des références de cellules (le seuil de réussite est en K2) : jamais de nombres ni de noms recopiés.",
    preparation: ["calc-02-f1", "calc-03-f1", "calc-01-f4", "calc-03-f2"],
    grille: [["Bulletin — 3e période", "", "", "", "", "", "", ""], ["Prénom", "Nom", "Français", "Math", "Sciences", "Moyenne", "Résultat", "Élève", "", "Seuil de réussite", 10], ["Alex", "Martin", 14, 12.5, 16, "", "", ""], ["Bilal", "Haddad", 9, 11, 8.5, "", "", ""], ["Chloé", "Lambert", 17, 15.5, 18, "", "", ""], ["Dylan", "Petit", 11.5, 9, 8, "", "", ""], ["Emma", "Renard", 10, 12, 9, "", "", ""], ["Moyenne de la classe", "", "", "", "", "", "", ""]],
    versions: {
      B: { grille: [["Bulletin — 3e période", "", "", "", "", "", "", ""], ["Prénom", "Nom", "Français", "Math", "Sciences", "Moyenne", "Résultat", "Élève", "", "Seuil de réussite", 10], ["Farah", "Benali", 12, 8.5, 11, "", "", ""], ["Gaël", "Dubois", 15, 16.5, 14, "", "", ""], ["Hugo", "Lemaire", 7.5, 10, 9, "", "", ""], ["Inès", "Moreau", 13, 11.5, 12, "", "", ""], ["Jules", "Fontaine", 9.5, 8, 11, "", "", ""], ["Moyenne de la classe", "", "", "", "", "", "", ""]] },
    },
    largeurs: { A: 90, B: 90, J: 120 },
    mise_en_forme: { gras: [] },
    taches: [{"id": "f3", "cell": "F3", "ref": "=MOYENNE(C3:E3)", "consigne": "Moyenne de l'élève (MOYENNE).", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "f4", "cell": "F4", "ref": "=MOYENNE(C4:E4)", "consigne": "Moyenne de l'élève.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "f5", "cell": "F5", "ref": "=MOYENNE(C5:E5)", "consigne": "Moyenne de l'élève.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "f6", "cell": "F6", "ref": "=MOYENNE(C6:E6)", "consigne": "Moyenne de l'élève.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "f7", "cell": "F7", "ref": "=MOYENNE(C7:E7)", "consigne": "Moyenne de l'élève.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "g3", "cell": "G3", "ref": "=SI(F3>=$K$2;\"Réussi\";\"Échec\")", "consigne": "« Réussi » si la moyenne atteint le seuil (K2), sinon « Échec ».", "points": 1, "mustUse": ["SI"], "formatif": "calc-03-f1"}, {"id": "g4", "cell": "G4", "ref": "=SI(F4>=$K$2;\"Réussi\";\"Échec\")", "consigne": "Résultat.", "points": 1, "mustUse": ["SI"], "formatif": "calc-03-f1"}, {"id": "g5", "cell": "G5", "ref": "=SI(F5>=$K$2;\"Réussi\";\"Échec\")", "consigne": "Résultat.", "points": 1, "mustUse": ["SI"], "formatif": "calc-03-f1"}, {"id": "g6", "cell": "G6", "ref": "=SI(F6>=$K$2;\"Réussi\";\"Échec\")", "consigne": "Résultat.", "points": 1, "mustUse": ["SI"], "formatif": "calc-03-f1"}, {"id": "g7", "cell": "G7", "ref": "=SI(F7>=$K$2;\"Réussi\";\"Échec\")", "consigne": "Résultat.", "points": 1, "mustUse": ["SI"], "formatif": "calc-03-f1"}, {"id": "h3", "cell": "H3", "ref": "=A3&\" \"&B3", "consigne": "Prénom et nom séparés par un espace.", "points": 1, "formatif": "calc-03-f1"}, {"id": "h4", "cell": "H4", "ref": "=A4&\" \"&B4", "consigne": "Prénom et nom.", "points": 1, "formatif": "calc-03-f1"}, {"id": "h5", "cell": "H5", "ref": "=A5&\" \"&B5", "consigne": "Prénom et nom.", "points": 1, "formatif": "calc-03-f1"}, {"id": "h6", "cell": "H6", "ref": "=A6&\" \"&B6", "consigne": "Prénom et nom.", "points": 1, "formatif": "calc-03-f1"}, {"id": "h7", "cell": "H7", "ref": "=A7&\" \"&B7", "consigne": "Prénom et nom.", "points": 1, "formatif": "calc-03-f1"}, {"id": "c8", "cell": "C8", "ref": "=MOYENNE(C3:C7)", "consigne": "Moyenne de la classe.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "d8", "cell": "D8", "ref": "=MOYENNE(D3:D7)", "consigne": "Moyenne de la classe.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "e8", "cell": "E8", "ref": "=MOYENNE(E3:E7)", "consigne": "Moyenne de la classe.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "f8", "cell": "F8", "ref": "=MOYENNE(F3:F7)", "consigne": "Moyenne de la classe.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "titre", "type": "format", "plage": "A1:H1", "attendu": {"fusion": true, "gras": true}, "consigne": "Titre fusionné et centré sur A1:H1, en gras.", "points": 1, "formatif": "calc-02-f1"}, {"id": "entetes", "type": "format", "plage": "A2:H2", "attendu": {"gras": true, "alignement": "centre"}, "consigne": "En-têtes A2:H2 en gras et centrés.", "points": 1, "formatif": "calc-02-f1"}, {"id": "decimales", "type": "format", "plage": "C3:F8", "attendu": {"format": "decimal", "decimales": 1}, "consigne": "Notes et moyennes (C3:F8) avec une décimale.", "points": 2, "formatif": "calc-02-f1"}, {"id": "quadrillage", "type": "format", "plage": "A2:H8", "attendu": {"bordures": "toutes"}, "consigne": "Toutes les bordures sur A2:H8.", "points": 1, "formatif": "calc-02-f1"}, {"id": "contour", "type": "format", "plage": "A2:H8", "attendu": {"bordures": "exterieur", "exterieurEpais": true}, "consigne": "Contour épais autour de A2:H8.", "points": 1, "formatif": "calc-02-f1"}, {"id": "echecs", "type": "format", "plage": "G3:G7", "attendu": {"mfc": {"condition": {"type": "texte", "op": "contient", "valeurs": ["Échec"]}, "couleur": "rouge"}}, "consigne": "Mise en forme conditionnelle : les « Échec » en rouge.", "points": 2, "formatif": "calc-03-f1"}, {"id": "moyennes", "type": "format", "plage": "F3:F7", "attendu": {"mfc": {"condition": {"type": "nombre", "op": "inferieur", "valeurs": [10]}, "couleur": "rouge"}}, "consigne": "Mise en forme conditionnelle : les moyennes inférieures à 10 en rouge.", "points": 2, "formatif": "calc-03-f1"}, {"id": "largeur", "type": "format", "plage": "H2:H8", "attendu": {"largeurMin": 140}, "consigne": "Colonne H assez large pour lire les noms.", "points": 1, "formatif": "calc-02-f1"}, {"id": "page", "type": "format", "plage": "A1:H8", "attendu": {"page": {"orientation": "paysage", "centrerH": true, "enTete": true}}, "consigne": "Mise en page : paysage, tableau centré horizontalement, ton prénom et ton nom dans l'en-tête (Format › Page…).", "points": 2, "formatif": "calc-03-f2"}],
  },
};
