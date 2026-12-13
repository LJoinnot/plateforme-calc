/*
 * corriges-web.js — Formatifs du module HTML et CSS à partir de leur source PRIVÉE (jamais dans le dépôt).
 *   node tools/corriges-web.js <web-formatifs.json> [Import-corriges-web.gs]
 * Écrit :
 *   - modules/html-css/contenu/<id>.json : énoncé public (titre, énoncé, projet de départ, consignes), SANS critères de correction ;
 *   - apps-script/html-css/WebExercices.gs : corrigés pour les tests et la démo locale (ignoré par Git) ;
 *   - le fichier privé d'import pour Apps Script (par défaut à côté de la source) : à coller dans Apps Script,
 *     exécuter importerMesCorrigesWeb, puis supprimer.
 * La source privée contient aussi une solution de référence par formatif (« solution »), utilisée par les tests seulement.
 */
const fs = require("fs");
const path = require("path");
const [src, importGs] = process.argv.slice(2);
if (!src) { console.error("Usage : node tools/corriges-web.js <web-formatifs.json> [Import-corriges-web.gs]"); process.exit(1); }
const source = JSON.parse(fs.readFileSync(src, "utf8"));
const racine = path.join(__dirname, "..");
const prives = {}, sommatifs = {};
for (const [id, ex] of Object.entries(source)) {
  const { solution, type, ...serveur } = ex;
  // Sommatif : rien de public (l'énoncé n'est envoyé qu'à l'ouverture de l'épreuve)
  if (type === "sommatif") { if (!/^web-[a-z0-9]+-s\d+$/.test(id)) throw new Error("Identifiant de sommatif inattendu : " + id); sommatifs[id] = serveur; continue; }
  if (!/^web-\d\d-f\d+$/.test(id)) throw new Error("Identifiant de formatif inattendu : " + id);
  prives[id] = serveur;
  const publique = {
    titre: ex.titre, enonce: ex.enonce, type: "formatif",
    ...(ex.arborescence ? { arborescence: true } : {}), ...(ex.medias ? { medias: ex.medias } : {}),
    projet: ex.projet,
    taches: ex.taches.map((t) => ({ id: t.id, consigne: t.consigne, points: t.points || 1 })),
  };
  fs.writeFileSync(path.join(racine, "modules", "html-css", "contenu", id + ".json"), JSON.stringify(publique, null, 1) + "\n");
}
fs.writeFileSync(path.join(racine, "apps-script", "html-css", "WebExercices.gs"),
  "// WebExercices.gs — CORRIGÉS PRIVÉS (tests et démo locale). Généré par tools/corriges-web.js. NE JAMAIS VERSIONNER.\n" +
  "var WEB_FORMATIFS_PRIVES = " + JSON.stringify(prives) + ";\nvar WEB_SOMMATIFS_PRIVES = " + JSON.stringify(sommatifs) + ";\n");
const cible = importGs || path.join(path.dirname(src), "Import-corriges-web.gs");
fs.writeFileSync(cible,
  "// Import-corriges-web.gs — PRIVÉ. À coller dans Apps Script (nouveau fichier), exécuter importerMesCorrigesWeb, puis SUPPRIMER ce fichier.\n" +
  "// Écrit les formatifs HTML/CSS et leurs critères de correction dans l'onglet caché « Web - Corrigés ».\n" +
  "function importerMesCorrigesWeb() {\n  var n = importerCorrigesWeb(" + JSON.stringify(prives) + ", " + JSON.stringify(sommatifs) + ");\n" +
  "  Logger.log(n + \" exercice(s) HTML/CSS écrits dans l'onglet Web - Corrigés.\");\n}\n");
console.log(Object.keys(prives).length + " formatif(s) et " + Object.keys(sommatifs).length + " sommatif(s) HTML/CSS : énoncés publics, WebExercices.gs et " + path.basename(cible) + " écrits.");
