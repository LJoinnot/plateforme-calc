/*
 * corriges-theorie.js — Formatifs et sommatifs des modules « Le matériel » (mat-…), « Logiciels et systèmes » (log-…),
 * « Utiliser le clavier » (cla-…) et « Traitement de texte » (txt-…) à partir de leurs sources PRIVÉES (jamais dans le dépôt).
 *   node tools/corriges-theorie.js /mnt/project-files/corriges/theorie-formatifs.json /mnt/project-files/corriges/clavier-texte-formatifs.json
 * Chaque source <nom>-formatifs.json donne son propre fichier d'import Import-corriges-<nom>.gs à côté d'elle
 * (fonction importerMesCorriges<Nom>) ; TheorieExercices.gs (tests, démo locale) réunit toutes les sources données.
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
const sources = process.argv.slice(2).filter((x) => x.endsWith(".json"));
if (!sources.length) { console.error("Usage : node tools/corriges-theorie.js <theorie-formatifs.json> [clavier-texte-formatifs.json …]"); process.exit(1); }
const racine = path.join(__dirname, "..");
const DOSSIERS = { mat: "materiel", log: "logiciels", cla: "clavier", txt: "traitement-texte", dia: "presentations", blo: "programmation/contenu/blocs", mpy: "programmation/contenu/python-editeur", pyt: "programmation/contenu/python", sec: "securite", res: "reseau" };
const dossierContenu = (prefixe) => (DOSSIERS[prefixe].includes("/") ? path.join(racine, "modules", DOSSIERS[prefixe]) : path.join(racine, "modules", DOSSIERS[prefixe], "contenu"));
const PREFIXES = Object.keys(DOSSIERS).join("|");
const formatifs = {}, sommatifs = {};
const imports = [];
for (const src of sources) {
  const source = JSON.parse(fs.readFileSync(src, "utf8"));
  const f1 = {}, s1 = {};
  for (const [id, ex] of Object.entries(source)) {
    const { type, ...serveur } = ex;
    const prefixe = id.slice(0, 3);
    if (!DOSSIERS[prefixe]) throw new Error("Identifiant inattendu (mat-, log-, cla-, txt-, dia-, blo-, mpy-, pyt-, sec- ou res-) : " + id);
    if (JSON.stringify(serveur).length > 45000) throw new Error(id + " : trop long pour une cellule du classeur.");
    if (type === "sommatif") { if (!new RegExp(`^(${PREFIXES})-eval-s\\d+$`).test(id)) throw new Error("Identifiant de sommatif inattendu : " + id); sommatifs[id] = s1[id] = serveur; continue; }
    if (!new RegExp(`^(${PREFIXES})-\\d\\d-f\\d+$`).test(id)) throw new Error("Identifiant de formatif inattendu : " + id);
    formatifs[id] = f1[id] = serveur;
    const publique = { titre: ex.titre, enonce: ex.enonce, type: "formatif", taches: ex.taches.map(TheorieEngine.publique) };
    const texte = JSON.stringify(publique);
    for (const champ of TheorieEngine.champsSolution()) if (texte.includes(`"${champ}":`)) throw new Error(id + " : le champ " + champ + " fuiterait dans l'énoncé public.");
    fs.writeFileSync(path.join(dossierContenu(prefixe), id + ".json"), JSON.stringify(publique, null, 1) + "\n");
  }
  const nom = path.basename(src).replace(/-formatifs\.json$/, "").replace(/\.json$/, "");
  const Nom = nom.split("-").map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join("");
  const fonction = nom === "theorie" ? "importerMesCorrigesTheorie" : "importerMesCorriges" + Nom;
  const cible = path.join(path.dirname(src), "Import-corriges-" + nom + ".gs");
  const onglets = [...new Set(Object.keys(f1).concat(Object.keys(s1)).map((id) => ({ mat: "Matériel", log: "Logiciels", cla: "Clavier", txt: "Texte", dia: "Diapo", blo: "Blocs", mpy: "Python éditeur", pyt: "Python", sec: "Sécurité", res: "Réseau" })[id.slice(0, 3)] + " - Corrigés"))].join(", ");
  fs.writeFileSync(cible,
    `// ${path.basename(cible)} — PRIVÉ. À coller dans Apps Script (nouveau fichier), exécuter ${fonction}, puis SUPPRIMER ce fichier.\n` +
    `// Écrit les formatifs et sommatifs dans les onglets cachés : ${onglets}.\n` +
    `function ${fonction}() {\n  var n = importerCorrigesTheorie(` + JSON.stringify(f1) + ", " + JSON.stringify(s1) + ");\n" +
    `  Logger.log(n + " exercice(s) écrits dans les onglets ${onglets}.");\n}\n`);
  imports.push(path.basename(cible));
}
fs.writeFileSync(path.join(racine, "apps-script", "theorie", "TheorieExercices.gs"),
  "// TheorieExercices.gs — CORRIGÉS PRIVÉS (tests et démo locale). Généré par tools/corriges-theorie.js. NE JAMAIS VERSIONNER.\n" +
  "var THEORIE_FORMATIFS_PRIVES = " + JSON.stringify(formatifs) + ";\nvar THEORIE_SOMMATIFS_PRIVES = " + JSON.stringify(sommatifs) + ";\n");
console.log(Object.keys(formatifs).length + " formatif(s) et " + Object.keys(sommatifs).length + " sommatif(s) : énoncés publics, TheorieExercices.gs et " + imports.join(", ") + " écrits.");
