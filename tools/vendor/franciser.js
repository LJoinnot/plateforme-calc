/*
 * franciser.js — Après la construction du paquet Univer, remplace les codes d'erreur anglais
 * par ceux de LibreOffice Calc en français (#NOM?, #VALEUR!, #N/D, #NOMBRE!).
 * Le remplacement porte sur les chaînes exactes du code (toutes les occurrences, donc cohérent
 * pour le calcul ET l'affichage).
 */
const fs = require("fs");
const path = require("path");
const fichier = path.join(__dirname, "..", "..", "vendor", "univer", "univer.js");
let src = fs.readFileSync(fichier, "utf8");
const table = { "#NAME?": "#NOM?", "#VALUE!": "#VALEUR!", "#N/A": "#N/D", "#NUM!": "#NOMBRE!", "#NULL!": "#NUL!" };
for (const [en, fr] of Object.entries(table)) {
  for (const q of ['"', "'", "`"]) src = src.split(q + en + q).join(q + fr + q);
}
fs.writeFileSync(fichier, src);
console.log("Codes d'erreur francisés.");
