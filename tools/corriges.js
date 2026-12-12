/*
 * corriges.js — Prépare les deux fichiers d'exercices à partir des corrigés PRIVÉS (jamais dans le dépôt).
 *
 *   node tools/corriges.js <Import-corriges.gs> [exemples-tests.json]
 *
 * - <Import-corriges.gs> : le fichier privé que le professeur exécute dans Apps Script (onglet « Tableur - Corrigés »).
 * - [exemples-tests.json] : sommatifs d'exemple AVEC formules, utilisés seulement par les tests locaux.
 *
 * Écrit :
 * - apps-script/tableur/Exercices.gs (ignoré par Git) : formatifs complets + sommatifs d'exemple complets, pour les tests
 *   (tools/gas-harness.js) et le mode démo local (tools/dev-server.js) ;
 * - apps-script/tableur/Exercices.exemple.gs (public) : les mêmes exercices SANS aucune réponse (ni formule de référence,
 *   ni indice, ni critère de mise en forme). Le dépôt public ne contient ainsi aucune réponse.
 */
const fs = require("fs");
const path = require("path");

const [fichierCorriges, fichierExemples] = process.argv.slice(2);
if (!fichierCorriges) { console.error("Usage : node tools/corriges.js <Import-corriges.gs> [exemples-tests.json]"); process.exit(1); }

function lireImport(f) {
  const src = fs.readFileSync(f, "utf8");
  const a = src.indexOf("importerCorriges(") + "importerCorriges(".length;
  const b = src.lastIndexOf("});") + 1;
  return JSON.parse(src.slice(a, b));
}

const prive = lireImport(fichierCorriges);
const exemples = fichierExemples ? JSON.parse(fs.readFileSync(fichierExemples, "utf8")) : { sommatifs: {} };
const formatifs = prive.formatifs || {};
const sommatifs = exemples.sommatifs || {};

// Ce qui reste visible dans le fichier public : la structure de l'énoncé, jamais la réponse.
const SECRETS = ["ref", "attendu", "frozen"];
function squelette(ex) {
  const { indice, ...reste } = ex;
  return { ...reste, taches: ex.taches.map((t) => { const c = { ...t }; SECRETS.forEach((k) => delete c[k]); return c; }) };
}
const objet = (o, f) => "{\n" + Object.keys(o).map((k) => "  " + JSON.stringify(k) + ": " + JSON.stringify(f ? f(o[k]) : o[k])).join(",\n") + ",\n}";

const dir = path.join(__dirname, "..", "apps-script", "tableur");
const entetePublic = `/**
 * Exercices.exemple.gs — SQUELETTES PUBLICS (aucune réponse). Généré par tools/corriges.js : ne pas modifier à la main.
 *
 * Le dépôt est public : les formules de référence, les indices et les critères de mise en forme n'y figurent JAMAIS.
 * Les vrais exercices et leurs corrigés vivent dans l'onglet caché « Tableur - Corrigés » du classeur
 * (fichier privé Import-corriges.gs, exécuté une fois dans Apps Script puis supprimé).
 * Tant que cet onglet est vide, le serveur refuse de corriger (message « corrigés non importés »).
 *
 * Format d'un exercice (identique dans l'onglet Corrigés) : { titre, grille, taches: [{ id, cell, ref, mustUse, points,
 * consigne, formatif }], indice } ; tâche de mise en forme : { id, type: "format", plage, attendu: {…}, points, consigne }.
 * Clés de attendu : gras, italique, souligne, alignement, format, decimales, remplissage, couleurTexte, fusion, bordures,
 * exterieurEpais, largeurMin, hauteurMin, renvoi, mfc, page { orientation, centrerH, centrerV, enTete, piedPage,
 * ajusterLargeur, grille, margesMax }. SOMMATIFS : preparation (formatifs à réussir avant), versions: { B: { grille } }.
 */

`;
fs.writeFileSync(path.join(dir, "Exercices.exemple.gs"),
  entetePublic + "var FORMATIFS = " + objet(formatifs, squelette) + ";\n\nvar SOMMATIFS = " + objet(sommatifs, squelette) + ";\n");
fs.writeFileSync(path.join(dir, "Exercices.gs"),
  "// Exercices.gs — PRIVÉ (ignoré par Git), généré par tools/corriges.js pour les tests et le mode démo local.\n\n" +
  "var FORMATIFS = " + objet(formatifs) + ";\n\nvar SOMMATIFS = " + objet(sommatifs) + ";\n");
console.log(`Exercices.exemple.gs (public, sans réponses) et Exercices.gs (privé) écrits : ${Object.keys(formatifs).length} formatifs, ${Object.keys(sommatifs).length} sommatifs.`);
