/*
 * corriges-theorie.js — Formatifs et sommatifs des modules « Le matériel » (mat-…) et « Logiciels et systèmes » (log-…)
 * à partir de leur source PRIVÉE (jamais dans le dépôt).
 *   node tools/corriges-theorie.js <theorie-formatifs.json> [Import-corriges-theorie.gs]
 * Écrit :
 *   - modules/<materiel|logiciels>/contenu/<id>.json : énoncé public des formatifs, activités SANS solution (TheorieEngine.publique) ;
 *     rien de public pour les sommatifs (l'énoncé n'est envoyé qu'à l'ouverture de l'épreuve) ;
 *   - apps-script/theorie/TheorieExercices.gs : corrigés pour les tests et la démo locale (ignoré par Git) ;
 *   - le fichier privé d'import pour Apps Script (par défaut à côté de la source) : à coller dans Apps Script,
 *     exécuter importerMesCorrigesTheorie, puis supprimer.
 */
const fs = require("fs");
const path = require("path");
const TheorieEngine = require("../modules/theorie/js/moteur/theorie-engine.js");
const [src, importGs] = process.argv.slice(2);
if (!src) { console.error("Usage : node tools/corriges-theorie.js <theorie-formatifs.json> [Import-corriges-theorie.gs]"); process.exit(1); }
const source = JSON.parse(fs.readFileSync(src, "utf8"));
const racine = path.join(__dirname, "..");
const DOSSIERS = { mat: "materiel", log: "logiciels" };
const formatifs = {}, sommatifs = {};
for (const [id, ex] of Object.entries(source)) {
  const { type, ...serveur } = ex;
  const prefixe = id.slice(0, 3);
  if (!DOSSIERS[prefixe]) throw new Error("Identifiant inattendu (mat-… ou log-…) : " + id);
  if (JSON.stringify(serveur).length > 45000) throw new Error(id + " : trop long pour une cellule du classeur.");
  if (type === "sommatif") { if (!/^(mat|log)-eval-s\d+$/.test(id)) throw new Error("Identifiant de sommatif inattendu : " + id); sommatifs[id] = serveur; continue; }
  if (!/^(mat|log)-\d\d-f\d+$/.test(id)) throw new Error("Identifiant de formatif inattendu : " + id);
  formatifs[id] = serveur;
  const publique = { titre: ex.titre, enonce: ex.enonce, type: "formatif", taches: ex.taches.map(TheorieEngine.publique) };
  const texte = JSON.stringify(publique);
  for (const champ of TheorieEngine.champsSolution()) if (texte.includes(`"${champ}":`)) throw new Error(id + " : le champ " + champ + " fuiterait dans l'énoncé public.");
  fs.writeFileSync(path.join(racine, "modules", DOSSIERS[prefixe], "contenu", id + ".json"), JSON.stringify(publique, null, 1) + "\n");
}
fs.writeFileSync(path.join(racine, "apps-script", "theorie", "TheorieExercices.gs"),
  "// TheorieExercices.gs — CORRIGÉS PRIVÉS (tests et démo locale). Généré par tools/corriges-theorie.js. NE JAMAIS VERSIONNER.\n" +
  "var THEORIE_FORMATIFS_PRIVES = " + JSON.stringify(formatifs) + ";\nvar THEORIE_SOMMATIFS_PRIVES = " + JSON.stringify(sommatifs) + ";\n");
const cible = importGs || path.join(path.dirname(src), "Import-corriges-theorie.gs");
fs.writeFileSync(cible,
  "// Import-corriges-theorie.gs — PRIVÉ. À coller dans Apps Script (nouveau fichier), exécuter importerMesCorrigesTheorie, puis SUPPRIMER ce fichier.\n" +
  "// Écrit les formatifs et sommatifs des modules Le matériel et Logiciels dans les onglets cachés « Matériel - Corrigés » et « Logiciels - Corrigés ».\n" +
  "function importerMesCorrigesTheorie() {\n  var n = importerCorrigesTheorie(" + JSON.stringify(formatifs) + ", " + JSON.stringify(sommatifs) + ");\n" +
  "  Logger.log(n + \" exercice(s) écrits dans les onglets Matériel - Corrigés et Logiciels - Corrigés.\");\n}\n");
console.log(Object.keys(formatifs).length + " formatif(s) et " + Object.keys(sommatifs).length + " sommatif(s) : énoncés publics, TheorieExercices.gs et " + path.basename(cible) + " écrits.");
