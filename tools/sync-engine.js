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

const dir = path.join(__dirname, "..", "apps-script");

// Entraînements (publics, sans enjeu) recopiés pour que le serveur les recorrige avant de donner un booster
const catalogue = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "content", "catalogue.json"), "utf8"));
const entrainements = {};
catalogue.modules.forEach((m) => m.etapes.filter((e) => e.type === "entrainement").forEach((e) => {
  const ex = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "content", "calc", e.id + ".json"), "utf8"));
  entrainements[e.id] = { titre: ex.titre, module: m.id, grille: ex.grille, variables: ex.variables || null, origine: ex.origine || "A1", taches: ex.taches.map(({ astuce, consigne, ...t }) => t) };
}));
fs.writeFileSync(path.join(dir, "Entrainements.gs"),
  "// Entrainements.gs — COPIE AUTOMATIQUE des entraînements publics (content/calc). Ne pas modifier : lancer node tools/sync-engine.js\n" +
  "// Le serveur les recorrige pour décider qu'un entraînement est réussi (et donc qu'il rapporte un booster).\n" +
  "var ENTRAINEMENTS = " + JSON.stringify(entrainements, null, 1) + ";\n");
console.log("Entrainements.gs mis à jour (" + Object.keys(entrainements).length + " entraînements).");

// Fichier unique à coller dans Apps Script (installation simplifiée) : moteur + exercices d'exemple + serveur
const morceaux = ["Engine.gs", "Exercices.exemple.gs", "Entrainements.gs", "Cartes.gs", "Crypto.gs", "Code.gs", "Boosters.gs", "Remediation.gs"].map((f) => `// ===== ${f} =====\n` + fs.readFileSync(path.join(dir, f), "utf8"));
fs.writeFileSync(path.join(dir, "Plateforme-tout-en-un.gs"),
  "// Plateforme-tout-en-un.gs — À COLLER TEL QUEL dans Apps Script (fichier Code.gs). Généré par tools/sync-engine.js.\n" +
  "// Les vraies épreuves et leurs corrigés vivent dans l'onglet caché « Tableur - Corrigés » du classeur (jamais ici) :\n" +
  "// ce fichier peut donc être recollé à chaque mise à jour sans rien perdre. Les exercices ci-dessous sont des exemples publics,\n" +
  "// utilisés seulement tant que l'onglet Corrigés est vide (le panneau enseignant le signale).\n\n" +
  morceaux.join("\n\n"));
console.log("Plateforme-tout-en-un.gs mis à jour.");
