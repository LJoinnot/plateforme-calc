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
