/*
 * sync-engine.js — Copie le moteur de formules du site vers Apps Script.
 * À lancer après toute modification de modules/tableur/js/moteur/calc-engine.js :
 *   node tools/sync-engine.js
 * Puis recopier apps-script/tableur/Engine.gs dans l'éditeur Apps Script.
 */
const fs = require("fs");
const path = require("path");
const src = path.join(__dirname, "..", "modules", "tableur", "js", "moteur", "calc-engine.js");
const dst = path.join(__dirname, "..", "apps-script", "tableur", "Engine.gs");
const header = "// Engine.gs — COPIE AUTOMATIQUE de modules/tableur/js/moteur/calc-engine.js (ne pas modifier ici : lancer tools/sync-engine.js)\n";
fs.writeFileSync(dst, header + fs.readFileSync(src, "utf8"));
console.log("Engine.gs mis à jour.");

const dir = path.join(__dirname, "..", "apps-script");
// Sous-dossier de chaque fichier serveur : noyau/ (commun à tous les modules) ou tableur/ (module Tableur)
const SOUS_DOSSIER = { "Engine.gs": "tableur", "Exercices.exemple.gs": "tableur", "Exercices.gs": "tableur", "Entrainements.gs": "tableur", "Cartes.gs": "noyau", "Crypto.gs": "noyau", "Code.gs": "noyau", "Boosters.gs": "noyau", "Remediation.gs": "noyau", "Cmd.gs": "cmd", "Academie.gs": "noyau" };

// Entraînements (publics, sans enjeu) recopiés pour que le serveur les recorrige avant de donner un booster
const catalogue = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "modules", "tableur", "contenu", "catalogue.json"), "utf8"));
const entrainements = {};
catalogue.modules.forEach((m) => m.etapes.filter((e) => e.type === "entrainement").forEach((e) => {
  const ex = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "modules", "tableur", "contenu", e.id + ".json"), "utf8"));
  entrainements[e.id] = { titre: ex.titre, module: m.id, grille: ex.grille, variables: ex.variables || null, origine: ex.origine || "A1", taches: ex.taches.map(({ astuce, consigne, ...t }) => t) };
}));
fs.writeFileSync(path.join(dir, "tableur", "Entrainements.gs"),
  "// Entrainements.gs — COPIE AUTOMATIQUE des entraînements publics (modules/tableur/contenu). Ne pas modifier : lancer node tools/sync-engine.js\n" +
  "// Le serveur les recorrige pour décider qu'un entraînement est réussi (et donc qu'il rapporte un booster).\n" +
  "var ENTRAINEMENTS = " + JSON.stringify(entrainements, null, 1) + ";\n");
console.log("Entrainements.gs mis à jour (" + Object.keys(entrainements).length + " entraînements).");

// Fichier unique à coller dans Apps Script (installation simplifiée) : moteur + exercices d'exemple + serveur
const morceaux = ["Engine.gs", "Exercices.exemple.gs", "Entrainements.gs", "Cartes.gs", "Crypto.gs", "Code.gs", "Boosters.gs", "Remediation.gs", "Cmd.gs", "Academie.gs"].map((f) => `// ===== ${f} =====\n` + fs.readFileSync(path.join(dir, SOUS_DOSSIER[f], f), "utf8"));
fs.writeFileSync(path.join(dir, "Plateforme-tout-en-un.gs"),
  "// Plateforme-tout-en-un.gs — À COLLER TEL QUEL dans Apps Script (fichier Code.gs). Généré par tools/sync-engine.js.\n" +
  "// Les vraies épreuves et leurs corrigés vivent dans l'onglet caché « Tableur - Corrigés » du classeur (jamais ici) :\n" +
  "// ce fichier peut donc être recollé à chaque mise à jour sans rien perdre. Les exercices ci-dessous sont des exemples publics,\n" +
  "// utilisés seulement tant que l'onglet Corrigés est vide (le panneau enseignant le signale).\n\n" +
  morceaux.join("\n\n"));
console.log("Plateforme-tout-en-un.gs mis à jour.");
