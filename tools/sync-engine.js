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
const SOUS_DOSSIER = { "TheorieEngine.gs": "theorie", "TheorieEntrainements.gs": "theorie", "CartesTheorie.gs": "theorie", "CartesClavierTexte.gs": "theorie", "CartesPresentations.gs": "theorie", "AstroPython.gs": "theorie", "CartesGalaxie4.gs": "theorie", "AstroReseau.gs": "theorie", "CartesReseau.gs": "theorie", "Theorie.gs": "theorie", "WebEngine.gs": "html-css", "WebEntrainements.gs": "html-css", "Web.gs": "html-css", "Engine.gs": "tableur", "Exercices.exemple.gs": "tableur", "Exercices.gs": "tableur", "Entrainements.gs": "tableur", "Cartes.gs": "noyau", "Crypto.gs": "noyau", "Code.gs": "noyau", "Boosters.gs": "noyau", "Remediation.gs": "noyau", "Cmd.gs": "cmd", "Academie.gs": "noyau", "Equipage.gs": "noyau", "Parchemin.gs": "noyau" };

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

// Module HTML et CSS : moteur partagé + entraînements publics (recorrigés par le serveur)
fs.writeFileSync(path.join(dir, "html-css", "WebEngine.gs"),
  "// WebEngine.gs — COPIE AUTOMATIQUE de modules/html-css/js/moteur/web-engine.js (ne pas modifier ici : lancer node tools/sync-engine.js)\n" +
  fs.readFileSync(path.join(__dirname, "..", "modules", "html-css", "js", "moteur", "web-engine.js"), "utf8"));
const catWeb = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "modules", "html-css", "contenu", "catalogue.json"), "utf8"));
const entrWeb = {};
catWeb.modules.forEach((m) => m.etapes.filter((e) => e.type === "entrainement").forEach((e) => {
  const ex = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "modules", "html-css", "contenu", e.id + ".json"), "utf8"));
  entrWeb[e.id] = { titre: ex.titre, module: m.id, taches: ex.taches.map(({ astuce, consigne, ...t }) => t) };
}));
fs.writeFileSync(path.join(dir, "html-css", "WebEntrainements.gs"),
  "// WebEntrainements.gs — COPIE AUTOMATIQUE des entraînements HTML/CSS publics (modules/html-css/contenu). Ne pas modifier : lancer node tools/sync-engine.js\n" +
  "var WEB_ENTRAINEMENTS = " + JSON.stringify(entrWeb, null, 1) + ";\n");
console.log("WebEngine.gs et WebEntrainements.gs mis à jour (" + Object.keys(entrWeb).length + " entraînements HTML/CSS).");

// Modules « Le matériel » et « Logiciels et systèmes » : moteur d'activités partagé + entraînements publics des deux modules
fs.writeFileSync(path.join(dir, "theorie", "TheorieEngine.gs"),
  "// TheorieEngine.gs — COPIE AUTOMATIQUE de modules/theorie/js/moteur/theorie-engine.js (ne pas modifier ici : lancer node tools/sync-engine.js)\n" +
  fs.readFileSync(path.join(__dirname, "..", "modules", "theorie", "js", "moteur", "theorie-engine.js"), "utf8"));
// Galaxie des 4e : interpréteur Python + simulateurs (corrige les activités « programme »)
fs.writeFileSync(path.join(dir, "theorie", "AstroPython.gs"),
  "// AstroPython.gs — COPIE AUTOMATIQUE de modules/programmation/js/moteur/astro-python.js (ne pas modifier ici : lancer node tools/sync-engine.js)\n" +
  fs.readFileSync(path.join(__dirname, "..", "modules", "programmation", "js", "moteur", "astro-python.js"), "utf8"));
// Galaxie des 6e : simulateur de réseau (corrige les activités « reseau »)
fs.writeFileSync(path.join(dir, "theorie", "AstroReseau.gs"),
  "// AstroReseau.gs — COPIE AUTOMATIQUE de modules/reseau/js/moteur/astro-reseau.js (ne pas modifier ici : lancer node tools/sync-engine.js)\n" +
  fs.readFileSync(path.join(__dirname, "..", "modules", "reseau", "js", "moteur", "astro-reseau.js"), "utf8"));
const entrTheorie = {};
["materiel", "logiciels", "clavier", "traitement-texte", "presentations", "programmation/contenu/blocs", "programmation/contenu/python-editeur", "programmation/contenu/python", "securite", "reseau"].forEach((dossier) => {
  const rep = dossier.includes("/") ? path.join(__dirname, "..", "modules", dossier) : path.join(__dirname, "..", "modules", dossier, "contenu");
  const cat = JSON.parse(fs.readFileSync(path.join(rep, "catalogue.json"), "utf8"));
  cat.modules.forEach((m) => m.etapes.filter((e) => e.type === "entrainement").forEach((e) => {
    const ex = JSON.parse(fs.readFileSync(path.join(rep, e.id + ".json"), "utf8"));
    entrTheorie[e.id] = { titre: ex.titre, module: m.id, taches: ex.taches.map(({ astuce, consigne, ...t }) => t) };
  }));
});
fs.writeFileSync(path.join(dir, "theorie", "TheorieEntrainements.gs"),
  "// TheorieEntrainements.gs — COPIE AUTOMATIQUE des entraînements publics (modules/materiel et modules/logiciels). Ne pas modifier : lancer node tools/sync-engine.js\n" +
  "var THEORIE_ENTRAINEMENTS = " + JSON.stringify(entrTheorie, null, 1) + ";\n");
console.log("TheorieEngine.gs et TheorieEntrainements.gs mis à jour (" + Object.keys(entrTheorie).length + " entraînements Matériel / Logiciels / Clavier / Texte / Présentations / galaxies des 4e et des 6e).");

// Fichier unique à coller dans Apps Script (installation simplifiée) : moteur + exercices d'exemple + serveur
const morceaux = ["Engine.gs", "Exercices.exemple.gs", "Entrainements.gs", "Cartes.gs", "Crypto.gs", "Code.gs", "Boosters.gs", "Remediation.gs", "Cmd.gs", "Academie.gs", "Equipage.gs", "Parchemin.gs", "WebEngine.gs", "WebEntrainements.gs", "Web.gs", "TheorieEngine.gs", "AstroPython.gs", "AstroReseau.gs", "TheorieEntrainements.gs", "CartesTheorie.gs", "CartesClavierTexte.gs", "CartesPresentations.gs", "CartesGalaxie4.gs", "CartesReseau.gs", "Theorie.gs"].map((f) => `// ===== ${f} =====\n` + fs.readFileSync(path.join(dir, SOUS_DOSSIER[f], f), "utf8"));
fs.writeFileSync(path.join(dir, "Plateforme-tout-en-un.gs"),
  "// Plateforme-tout-en-un.gs — À COLLER TEL QUEL dans Apps Script (fichier Code.gs). Généré par tools/sync-engine.js.\n" +
  "// Les vraies épreuves et leurs corrigés vivent dans les onglets cachés « … - Corrigés » du classeur (Tableur, Web, Matériel, Logiciels, Clavier, Texte, Diapo, Blocs, Python éditeur, Python, Sécurité, Réseau) (jamais ici) :\n" +
  "// ce fichier peut donc être recollé à chaque mise à jour sans rien perdre. Les exercices ci-dessous sont des exemples publics,\n" +
  "// utilisés seulement tant que l'onglet Corrigés est vide (le panneau enseignant le signale).\n\n" +
  morceaux.join("\n\n"));
console.log("Plateforme-tout-en-un.gs mis à jour.");
