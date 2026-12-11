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
};

var SOMMATIFS = {
  "S1": {
    titre: "Facture TechArlon",
    // Formatifs qui préparent cette épreuve (affichés au professeur avant l'ouverture)
    preparation: ["calc-01-f1", "calc-01-f2", "calc-01-f3", "calc-01-f4"],
    consigne: "Complète la facture de la société TechArlon. Utilise toujours des références de cellules (jamais de nombres recopiés) : les paramètres de la colonne G doivent pouvoir changer sans que tu doives modifier tes formules.",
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
};
