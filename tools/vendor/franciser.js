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
// Affichage des booléens dans la grille : VRAI / FAUX (comme Calc) au lieu de TRUE / FALSE.
// Ciblé sur la fonction qui produit le texte affiché d'une cellule (type 3 = booléen).
const avantBool = 'return typeof r=="string"?t.t===3?r.toUpperCase():r.replace(/[\\r\\n]/g,""):typeof r=="number"?t.t===3?r?"TRUE":"FALSE":r.toString():typeof r=="boolean"?r?"TRUE":"FALSE":""';
const apresBool = 'return typeof r=="string"?t.t===3?(/^true$/i.test(r)?"VRAI":/^false$/i.test(r)?"FAUX":r.toUpperCase()):r.replace(/[\\r\\n]/g,""):typeof r=="number"?t.t===3?r?"VRAI":"FAUX":r.toString():typeof r=="boolean"?r?"VRAI":"FAUX":""';
if (src.includes(avantBool)) src = src.split(avantBool).join(apresBool);
else if (!src.includes(apresBool)) console.warn("ATTENTION : affichage VRAI/FAUX non appliqué (code Univer différent).");
const avantBool2 = 'if(t.t===3){if(typeof r=="string")return r.toUpperCase();if(typeof r=="number")return r?"TRUE":"FALSE"}return typeof r=="boolean"?r?"TRUE":"FALSE":String(r)}';
const apresBool2 = 'if(t.t===3){if(typeof r=="string")return /^true$/i.test(r)?"VRAI":/^false$/i.test(r)?"FAUX":r.toUpperCase();if(typeof r=="number")return r?"VRAI":"FAUX"}return typeof r=="boolean"?r?"VRAI":"FAUX":String(r)}';
if (src.includes(avantBool2)) src = src.split(avantBool2).join(apresBool2);
else if (!src.includes(apresBool2)) console.warn("ATTENTION : affichage VRAI/FAUX (2) non appliqué.");
fs.writeFileSync(fichier, src);
console.log("Codes d'erreur et booléens francisés.");
