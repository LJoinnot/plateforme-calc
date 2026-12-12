// aide-corriges.js — Réponses de référence lues dans apps-script/tableur/Exercices.gs (privé, ignoré par Git).
// Les tests ne contiennent ainsi aucune réponse en clair : le dépôt public ne permet pas de les retrouver.
// Exercices.gs se génère avec : node tools/corriges.js <Import-corriges.gs> <exemples-tests.json>
const fs = require("fs"), path = require("path"), vm = require("vm");
const fichier = path.join(__dirname, "..", "apps-script", "tableur", "Exercices.gs");
if (!fs.existsSync(fichier)) { console.error("apps-script/tableur/Exercices.gs manquant : lance d'abord node tools/corriges.js (voir docs/installation.md)."); process.exit(1); }
const c = {}; vm.createContext(c); vm.runInContext(fs.readFileSync(fichier, "utf8"), c);
/** { cellule: formule de référence } pour un formatif ou un sommatif. */
function reponses(exId) {
  const ex = (c.FORMATIFS || {})[exId] || (c.SOMMATIFS || {})[exId];
  if (!ex) throw new Error("Exercice inconnu dans Exercices.gs : " + exId);
  return Object.fromEntries(ex.taches.filter((t) => t.cell && t.ref).map((t) => [t.cell, t.ref]));
}
/** Même formule, une ligne plus bas et sans $ : l'erreur typique d'une recopie sans références figées. */
const recopieSansDollar = (f) => f.replace(/\$/g, "").replace(/([A-Z]+)(\d+)/g, (m, col, l) => col + (Number(l) + 1));
module.exports = { reponses, recopieSansDollar };
