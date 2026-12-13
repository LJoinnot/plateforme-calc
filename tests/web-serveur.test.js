// web-serveur.test.js — Correction serveur du module HTML et CSS (Web.gs) avec le vrai Code.gs dans le harnais Apps Script.
// Les formatifs sont corrigés par le serveur avec les critères privés (WebExercices.gs, généré par tools/corriges-web.js) ;
// les solutions de référence viennent de la source privée (jamais dans le dépôt).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const H = require("../tools/gas-harness.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }

const SOURCE = process.env.WEB_FORMATIFS || "/mnt/project-files/corriges/web-formatifs.json";
if (!fs.existsSync(path.join(__dirname, "..", "apps-script", "html-css", "WebExercices.gs")) || !fs.existsSync(SOURCE)) {
  console.log("web-serveur : corrigés privés absents (node tools/corriges-web.js <web-formatifs.json>), tests sautés.");
  process.exit(0);
}
const toute = JSON.parse(fs.readFileSync(SOURCE, "utf8"));
const source = Object.fromEntries(Object.entries(toute).filter(([, e]) => e.type !== "sommatif"));
const sommatifs = Object.fromEntries(Object.entries(toute).filter(([, e]) => e.type === "sommatif"));
const publics = (id) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "modules", "html-css", "contenu", id + ".json"), "utf8"));

const gas = H();
gas.run("initialiserClasseur");
const prof = Object.fromEntries(gas.rows("Configuration").map((r) => [r[0], r[1]])).CodeProfesseur;
const imp = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Nom;Prénom;Classe\nDupont;Camille;3TID\n" });
const eleve = imp.messages[0].code;

t("onglets Web créés par l'initialisation", () => {
  for (const nom of ["Web - Formatif", "Web - Progression", "Web - Corrigés"]) assert.ok(gas.sheets[nom], nom);
});
t("énoncés publics sans critères de correction", () => {
  for (const id of Object.keys(source)) {
    const ex = publics(id);
    assert.strictEqual(ex.type, "formatif");
    ex.taches.forEach((x) => assert.deepStrictEqual(Object.keys(x).sort(), ["consigne", "id", "points"], id + " " + x.id));
    assert.ok(!JSON.stringify(ex).includes("selecteur"), id);
  }
});
for (const [id, ex] of Object.entries(source)) {
  t(`${id} : projet de départ non validé`, () => {
    const r = gas.post({ action: "formatif.soumettre", code: eleve, exId: id, projet: publics(id).projet });
    assert.strictEqual(r.ok, true, r.erreur); assert.strictEqual(r.valide, false);
    assert.ok(r.resultats.some((x) => !x.ok && x.message), "conseils");
    assert.ok(!JSON.stringify(r).includes("selecteur"), "aucun critère renvoyé");
  });
  t(`${id} : solution de référence validée`, () => {
    const r = gas.post({ action: "formatif.soumettre", code: eleve, exId: id, projet: ex.solution });
    assert.strictEqual(r.ok, true, r.erreur);
    assert.strictEqual(r.valide, true, JSON.stringify(r.resultats.filter((x) => !x.ok)));
    assert.strictEqual(r.score, r.max); assert.strictEqual(r.essai, 2);
  });
}
t("lignes écrites dans « Web - Formatif », pas dans le tableur", () => {
  assert.strictEqual(gas.rows("Web - Formatif").length, Object.keys(source).length * 2);
  assert.strictEqual(gas.rows("Tableur - Formatif").length, 0);
});
t("progression renvoyée à la connexion", () => {
  const r = gas.post({ action: "connexion", code: eleve });
  assert.strictEqual(r.progression["web-04-f1"].valide, true);
  assert.strictEqual(r.progression["web-04-f1"].essais, 2);
});
t("indice : pénalité appliquée à la validation", () => {
  const id = "web-03-f1";
  const autre = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Nom;Prénom;Classe\nMartin;Léa;3TID\n" }).messages[0].code;
  const i = gas.post({ action: "formatif.indice", code: autre, exId: id });
  assert.ok(i.indice.length > 5);
  const r = gas.post({ action: "formatif.soumettre", code: autre, exId: id, projet: source[id].solution });
  assert.strictEqual(r.valide, true); assert.strictEqual(r.score, r.max - 0.5);
});
t("même envoi rejoué (idEnvoi) : une seule ligne", () => {
  const avant = gas.rows("Web - Formatif").length;
  const q = { action: "formatif.soumettre", code: eleve, exId: "web-01-f1", projet: publics("web-01-f1").projet, idEnvoi: "rejeu-1" };
  gas.post(q); gas.post(q);
  assert.strictEqual(gas.rows("Web - Formatif").length, avant + 1);
});
t("projet trafiqué refusé proprement", () => {
  assert.strictEqual(gas.post({ action: "formatif.soumettre", code: eleve, exId: "web-04-f1", projet: "pas un projet" }).ok, false);
  assert.strictEqual(gas.post({ action: "formatif.soumettre", code: eleve, exId: "web-04-f1", projet: { "index.html": "x".repeat(250000) } }).ok, false);
});
t("entraînement : recorrigé par le serveur, écrit dans « Web - Progression »", () => {
  const ex = publics("web-04-e1");
  const faux = gas.post({ action: "entrainement.valider", code: eleve, exId: "web-04-e1", projet: ex.projet });
  assert.strictEqual(faux.reussi, false);
  const lignes = gas.rows("Web - Progression");
  assert.strictEqual(lignes[lignes.length - 1][5], "web-04-e1");
  assert.strictEqual(lignes[lignes.length - 1][7], "commence");
});
t("entraînement réussi : « reussi » renvoyé dans les activités", () => {
  const p = { ...publics("web-01-e1").projet, "css/style.css": "", "pages/agenda.html": "", "pages/membres.html": "" };
  const r = gas.post({ action: "entrainement.valider", code: eleve, exId: "web-01-e1", projet: p });
  assert.strictEqual(r.reussi, true, JSON.stringify(r)); assert.strictEqual(r.activites["web-01-e1"].etat, "reussi");
});
t("leçon vue : « Web - Progression »", () => {
  gas.post({ action: "progression.enregistrer", code: eleve, exId: "web-01-l1", type: "lecon", etat: "vue" });
  assert.ok(gas.rows("Web - Progression").some((l) => l[5] === "web-01-l1" && l[7] === "vue"));
  assert.ok(!gas.rows("Tableur - Progression").some((l) => l[5] === "web-01-l1"));
  assert.strictEqual(gas.post({ action: "connexion", code: eleve }).activites["web-01-l1"].etat, "vue");
});
t("onglet « Web - Corrigés » prioritaire sur les corrigés locaux", () => {
  const so = Object.fromEntries(Object.entries(sommatifs).map(([k, { solution, type, ...e }]) => [k, e]));
  gas.run("importerCorrigesWeb", { "web-04-f1": { titre: "Autre", taches: [{ id: "t1", type: "doctype", points: 1 }] } }, so);
  const r = gas.post({ action: "formatif.soumettre", code: eleve, exId: "web-04-f1", projet: publics("web-04-f1").projet });
  assert.strictEqual(r.max, 1); assert.strictEqual(r.valide, true);
  assert.strictEqual(gas.post({ action: "formatif.soumettre", code: eleve, exId: "web-03-f1", projet: {} }).ok, false, "absent de l'onglet : inconnu");
});

// ---------------------------------------------------------------------------
// Sommatif HTML/CSS : onglets « Web - Sommatif », « Web - Brouillons », « Web - Connexions sommatif »
// ---------------------------------------------------------------------------
const [idS, S] = Object.entries(sommatifs)[0];
gas.run("ecrireConfig", "CodeEpreuve", "NON");
const fin = () => new Date(Date.now() + 3600000).toISOString();
t("sommatif web : énoncé pas dans le dépôt", () => assert.ok(!fs.existsSync(path.join(__dirname, "..", "modules", "html-css", "contenu", idS + ".json"))));
t("sommatif web : proposé au professeur", () => {
  const e = gas.post({ action: "admin.etat", code: prof });
  assert.ok(e.sommatifs.some((x) => x.id === idS), JSON.stringify(e.sommatifs));
});
const eleveS = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Nom;Prénom;Classe\nLeroy;Sam;3TID\n" }).messages[0].code;
const eleveT = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Nom;Prénom;Classe\nNoel;Ana;3TID\n" }).messages[0].code;
t("sommatif web : ouverture par le professeur", () => {
  const r = gas.post({ action: "admin.config", code: prof, changements: { SommatifActif: idS, EtatSommatif: "OUVERT", FinSommatif: fin() } });
  assert.strictEqual(r.ok, true, r.erreur);
});
let ouvert;
t("sommatif web : énoncé sans critères", () => {
  ouvert = gas.post({ action: "sommatif.ouvrir", code: eleveS });
  assert.strictEqual(ouvert.ok, true, ouvert.erreur);
  assert.strictEqual(ouvert.moteur, "web"); assert.ok(ouvert.projet["index.html"]);
  ouvert.taches.forEach((x) => assert.deepStrictEqual(Object.keys(x).sort(), ["consigne", "id", "points"]));
  assert.ok(!JSON.stringify(ouvert).includes("selecteur"));
  assert.strictEqual(ouvert.taches.reduce((a, x) => a + x.points, 0), 20);
});
t("sommatif web : sauvegarde dans « Web - Brouillons »", () => {
  const r = gas.post({ action: "sommatif.sauver", code: eleveS, exId: idS, reponses: S.solution });
  assert.strictEqual(r.enregistre, true, JSON.stringify(r));
  assert.strictEqual(gas.rows("Web - Brouillons").length, 1);
  assert.strictEqual(gas.rows("Tableur - Brouillons").filter((l) => l[1] === idS).length, 0);
  const re = gas.post({ action: "sommatif.ouvrir", code: eleveS });
  assert.deepStrictEqual(re.brouillon.reponses["css/style.css"], S.solution["css/style.css"]);
});
t("sommatif web : copie rendue dans « Web - Sommatif », 20/20", () => {
  const r = gas.post({ action: "sommatif.rendre", code: eleveS, exId: idS, reponses: S.solution });
  assert.strictEqual(r.enregistre, true, JSON.stringify(r)); assert.ok(r.score === undefined, "aucun score à l'élève");
  const l = gas.rows("Web - Sommatif").find((x) => x[5] === idS);
  assert.ok(l); assert.strictEqual(l[6], 20); assert.strictEqual(l[8], 20);
  assert.strictEqual(gas.rows("Tableur - Sommatif").filter((x) => x[5] === idS).length, 0);
  assert.ok(gas.rows("Web - Connexions sommatif").some((x) => x[5] === idS));
});
t("sommatif web : copie de départ notée bas, déjà rendu ensuite", () => {
  gas.post({ action: "sommatif.ouvrir", code: eleveT });
  gas.post({ action: "sommatif.rendre", code: eleveT, exId: idS, reponses: ouvert.projet });
  const l = gas.rows("Web - Sommatif").find((x) => normal(x[1]) === normal(eleveT));
  assert.ok(l && l[6] < 5, String(l && l[6]));
  assert.strictEqual(gas.post({ action: "sommatif.ouvrir", code: eleveT }).ok, false);
});
t("sommatif web : suivi enseignant et résultats publiés", () => {
  const e = gas.post({ action: "admin.etat", code: prof });
  assert.strictEqual(e.ok, true, e.erreur);
  gas.post({ action: "admin.publication", code: prof, exId: idS, classe: "3TID", publier: true });
  const r = gas.post({ action: "resultats", code: eleveS });
  const s = r.sommatif.find((x) => x.exId === idS);
  assert.ok(s, JSON.stringify(r.sommatif)); assert.strictEqual(s.moteur, "web");
  assert.ok(s.details.every((d) => d.ok && d.consigne));
});
t("sommatif web : autoriser à recommencer", () => {
  const r = gas.post({ action: "admin.recommencer", code: prof, cible: eleveT, exId: idS });
  assert.strictEqual(r.ok, true, r.erreur);
  assert.ok(!gas.rows("Web - Sommatif").some((x) => normal(x[1]) === normal(eleveT)));
});
function normal(c) { return String(c).replace(/[^A-Za-z0-9]/g, "").toUpperCase(); }
console.log(n + " tests serveur HTML/CSS réussis");
