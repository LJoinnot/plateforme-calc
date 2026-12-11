/*
 * sync-engine.js — Copie le moteur de formules du site vers Apps Script.
 * À lancer après toute modification de js/engine/calc-engine.js :
 *   node tools/sync-engine.js
 * Puis recopier apps-script/Engine.gs dans l'éditeur Apps Script.
 */
const fs = require("fs");
const path = require("path");
const src = path.join(__dirname, "..", "js", "engine", "calc-engine.js");
const dst = path.join(__dirname, "..", "apps-script", "Engine.gs");
const header = "// Engine.gs — COPIE AUTOMATIQUE de js/engine/calc-engine.js (ne pas modifier ici : lancer tools/sync-engine.js)\n";
fs.writeFileSync(dst, header + fs.readFileSync(src, "utf8"));
console.log("Engine.gs mis à jour.");

// Fichier unique à coller dans Apps Script (installation simplifiée) : moteur + exercices d'exemple + serveur
const dir = path.join(__dirname, "..", "apps-script");
const morceaux = ["Engine.gs", "Exercices.exemple.gs", "Code.gs"].map((f) => `// ===== ${f} =====\n` + fs.readFileSync(path.join(dir, f), "utf8"));
fs.writeFileSync(path.join(dir, "Plateforme-tout-en-un.gs"),
  "// Plateforme-tout-en-un.gs — À COLLER TEL QUEL dans Apps Script (fichier Code.gs). Généré par tools/sync-engine.js.\n" +
  "// Pour vos vraies épreuves : modifiez la partie « Exercices » directement dans Apps Script, jamais dans le dépôt public.\n\n" +
  morceaux.join("\n\n"));
console.log("Plateforme-tout-en-un.gs mis à jour.");
