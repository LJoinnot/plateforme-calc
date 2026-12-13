const assert = require("assert");
const { reponses: R, recopieSansDollar } = require("./aide-corriges.js");
const H = require("../tools/gas-harness.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }
const gas = H();
gas.run("initialiserClasseur");
const cfg = () => Object.fromEntries(gas.rows("Configuration").map(r => [r[0], r[1]]));
const prof = cfg().CodeProfesseur;
// Les tests historiques ouvrent l'épreuve sans code d'épreuve (testé à part, à la fin)
gas.run("ecrireConfig", "CodeEpreuve", "NON");
t("code prof généré", () => assert.match(prof, /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/));
t("connexion prof", () => assert.strictEqual(gas.post({ action: "connexion", code: prof }).role, "prof"));
t("code inconnu", () => assert.strictEqual(gas.post({ action: "connexion", code: "XXXX-YYYY" }).ok, false));
let imp;
t("import élèves", () => {
  imp = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Nom;Prénom;Classe\nDupont;Camille;3TID\nMartin\tLéa\t3TID\nDupont;Camille;3TID\n" });
  assert.strictEqual(imp.ajoutes, 2);
  assert.match(imp.messages[0].texte, /Bonjour Camille/);
  assert.match(imp.messages[0].texte, new RegExp(imp.messages[0].code));
});
t("message prêt dans l'onglet Élèves", () => {
  const l = gas.rows("Élèves").find(r => r[2] === "Camille");
  assert.match(l[6], /Bonjour Camille/); assert.ok(l[6].includes(l[0]));
});
t("élève tapé à la main : code et message créés par le menu", () => {
  gas.sheets["Élèves"].appendRow(["", "Durand", "Noa", "3TID"]);
  const r = gas.run("completerEleves");
  assert.strictEqual(r.codes, 1);
  const l = gas.rows("Élèves").find(x => x[2] === "Noa");
  assert.match(l[0], /^[A-Z0-9]{4}-[A-Z0-9]{4}$/); assert.strictEqual(l[4], "OUI"); assert.match(l[6], /Bonjour Noa/);
  assert.strictEqual(gas.post({ action: "connexion", code: l[0] }).prenom, "Noa");
  assert.strictEqual(gas.run("completerEleves").codes, 0, "pas de second code");
  const d = gas.sheets["Élèves"].data; d.splice(d.findIndex(x => x[2] === "Noa"), 1); gas.run("oublier"); gas.run("oublierPartage", "Élèves");
});
t("import refusé pour élève", () => assert.strictEqual(gas.post({ action: "admin.eleves.importer", code: imp.messages[0].code, liste: "A;B" }).ok, false));
const eleve = imp.messages[0].code;
t("connexion élève (code sans tiret, minuscules)", () => { const r = gas.post({ action: "connexion", code: eleve.replace("-", "").toLowerCase() }); assert.strictEqual(r.prenom, "Camille"); });
t("formatif faux", () => {
  const r = gas.post({ action: "formatif.soumettre", code: eleve, exId: "calc-01-f1", reponses: { ...R("calc-01-f1"), B7: "=SOMME(B2:B5)", B9: "1280", B10: "=B7/24" } });
  assert.strictEqual(r.valide, false);
  assert.deepStrictEqual(r.resultats.map(x => x.ok), [false, true, false, false]);
  assert.ok(r.resultats[2].conseils[0].includes("nombre"));
  assert.ok(!JSON.stringify(r).includes("=SOMME(B2:B6)"), "la réponse ne doit pas fuiter");
});
t("indice", () => assert.ok(gas.post({ action: "formatif.indice", code: eleve, exId: "calc-01-f1" }).indice.length > 10));
t("formatif juste avec pénalité", () => {
  const r = gas.post({ action: "formatif.soumettre", code: eleve, exId: "calc-01-f1", reponses: R("calc-01-f1") });
  assert.strictEqual(r.valide, true); assert.strictEqual(r.score, 7.5); assert.strictEqual(r.essai, 2);
});
t("progression", () => { const p = gas.post({ action: "connexion", code: eleve }).progression["calc-01-f1"]; assert.strictEqual(p.valide, true); assert.strictEqual(p.score, 7.5); assert.strictEqual(p.indice, true); });
t("sommatif fermé", () => { assert.strictEqual(gas.post({ action: "sommatif.etat", code: eleve }).ouvert, false); assert.strictEqual(gas.post({ action: "sommatif.ouvrir", code: eleve }).ok, false); });
t("ouverture refusée sans heure limite", () => { const r = gas.post({ action: "admin.config", code: prof, changements: { EtatSommatif: "OUVERT" } }); assert.strictEqual(r.ok, false); assert.match(r.erreur, /heure limite/); });
t("prof ouvre avec heure limite", () => assert.strictEqual(gas.post({ action: "admin.config", code: prof, changements: { EtatSommatif: "OUVERT", FinSommatif: new Date(Date.now() + 3600e3).toISOString() } }).ouvert, true));
let enonce;
t("énoncé sans corrigé", () => {
  enonce = gas.post({ action: "sommatif.ouvrir", code: eleve });
  assert.strictEqual(enonce.ok, true); assert.strictEqual(enonce.taches.length, 9);
  assert.ok(!JSON.stringify(enonce).includes("ref"));
  assert.ok(!JSON.stringify(enonce).includes("D6*G3"));
});
t("sauvegarde de la copie en cours et reprise", () => {
  assert.strictEqual(gas.post({ action: "sommatif.sauver", code: eleve, exId: "S1", reponses: { D2: "=B2*C2" }, miseEnForme: { cellules: { A1: { g: 1 } } } }).enregistre, true);
  assert.strictEqual(gas.post({ action: "sommatif.sauver", code: eleve, exId: "S1", reponses: { D2: "=B2*C2", D3: "=B3*C3" } }).enregistre, true);
  assert.strictEqual(gas.rows("Tableur - Brouillons").length, 1);
  const b = gas.post({ action: "sommatif.ouvrir", code: eleve }).brouillon;
  assert.strictEqual(b.reponses.D3, "=B3*C3");
});
t("rendre : aucun score renvoyé", () => {
  const r = gas.post({ action: "sommatif.rendre", code: eleve, exId: "S1", reponses: { ...R("S1"), D7: "=SI(D6>=500;D6*0,1;0)" }, journal: { sortiesOnglet: 2, collages: 0 } });
  assert.strictEqual(r.ok, true); assert.deepStrictEqual(Object.keys(r).filter(k => k !== "version").sort(), ["enregistre", "message", "ok"]);
  const row = gas.rows("Tableur - Sommatif")[0];
  assert.strictEqual(row[6], 12); assert.strictEqual(row[7], 15); assert.strictEqual(row[13], 2);
});
t("double rendu refusé", () => assert.strictEqual(gas.post({ action: "sommatif.ouvrir", code: eleve }).ok, false));
t("résultats non publiés", () => { const r = gas.post({ action: "resultats", code: eleve }); assert.strictEqual(r.publies, false); assert.strictEqual(r.sommatif.length, 0); });
t("publication par classe : une autre classe ne publie rien", () => {
  const p = gas.post({ action: "admin.publication", code: prof, exId: "S1", classe: "4TQ", publier: true });
  assert.strictEqual(p.ok, true); assert.deepStrictEqual(p.publications, ["S1:4TQ"]);
  const r = gas.post({ action: "resultats", code: eleve });
  assert.strictEqual(r.publies, false); assert.strictEqual(r.sommatif.length, 0);
  assert.strictEqual(gas.post({ action: "admin.publication", code: eleve, exId: "S1", classe: "3TID", publier: true }).ok, false);
  const e = gas.post({ action: "admin.etat", code: prof });
  assert.strictEqual(e.copiesParEpreuve.S1["3TID"], 1);
});
t("publication pour la classe de l'élève", () => {
  gas.post({ action: "admin.publication", code: prof, exId: "S1", classe: "3TID", publier: true });
  assert.strictEqual(gas.post({ action: "resultats", code: eleve }).sommatif.length, 1);
  assert.strictEqual(gas.post({ action: "sommatif.etat", code: eleve }).resultatsPublies, true);
  gas.post({ action: "admin.publication", code: prof, exId: "S1", classe: "3TID", publier: false });
  assert.strictEqual(gas.post({ action: "resultats", code: eleve }).sommatif.length, 0);
  gas.post({ action: "admin.publication", code: prof, exId: "S1", classe: "4TQ", publier: false });
});
t("publication (ancien réglage PublierResultats = tout)", () => {
  gas.post({ action: "admin.config", code: prof, changements: { PublierResultats: "OUI" } });
  const r = gas.post({ action: "resultats", code: eleve });
  assert.strictEqual(r.sommatif[0].note20, 16);
  const d7 = r.sommatif[0].details.find(d => d.cell === "D7"); assert.strictEqual(d7.ok, false); assert.strictEqual(d7.corrige, "=SI(D6>=G2;D6*G3;0)");
});
t("élève ne peut pas modifier la config", () => assert.strictEqual(gas.post({ action: "admin.config", code: eleve, changements: { PublierResultats: "OUI" } }).ok, false));
t("messages par classe", () => assert.strictEqual(gas.post({ action: "admin.eleves.messages", code: prof, classe: "3tid" }).messages.length, 2));
// cohérence énoncés publics / corrigés privés
const fs = require("fs"), path = require("path");
t("énoncés formatifs identiques", () => {
  for (const id of Object.keys(gas.context.FORMATIFS)) {
    const pub = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "modules", "tableur", "contenu", id + ".json"), "utf8"));
    const priv = gas.context.FORMATIFS[id];
    assert.strictEqual(JSON.stringify(pub.grille), JSON.stringify(priv.grille), id + " : grille");
    assert.strictEqual(pub.taches.map(x => x.cell).join(), priv.taches.map(x => x.cell).join(), id + " : cellules");
    assert.ok(!JSON.stringify(pub).includes('"ref"'), id + " : le fichier public ne doit pas contenir de corrigé");
  }
});
t("Engine.gs à jour", () => assert.ok(fs.readFileSync(path.join(__dirname, "..", "apps-script", "tableur", "Engine.gs"), "utf8").includes(fs.readFileSync(path.join(__dirname, "..", "modules", "tableur", "js", "moteur", "calc-engine.js"), "utf8"))));
t("formatif : un renvoi du même envoi n'est enregistré qu'une fois", () => {
  const avant = gas.rows("Tableur - Formatif").length;
  const req = { action: "formatif.soumettre", code: imp.messages[1].code, exId: "calc-01-f2", reponses: { D2: R("calc-01-f2").D2 }, idEnvoi: "abc-123" };
  const r1 = gas.post(req), r2 = gas.post(req);
  assert.strictEqual(gas.rows("Tableur - Formatif").length, avant + 1);
  assert.strictEqual(r1.essai, 1); assert.strictEqual(r2.essai, 1); assert.strictEqual(r2.enregistre, true);
});
t("progression dans le classeur", () => {
  const e2 = imp.messages[1].code;
  const r = gas.post({ action: "progression.enregistrer", code: e2, exId: "calc-01-l1", type: "lecon", etat: "vue", idEnvoi: "p1" });
  gas.post({ action: "progression.enregistrer", code: e2, exId: "calc-01-l1", type: "lecon", etat: "vue", idEnvoi: "p1" });
  // Un entraînement ne peut plus se déclarer « réussi » lui-même : seul entrainement.valider (recorrection) le peut
  gas.post({ action: "progression.enregistrer", code: e2, exId: "calc-01-e1", type: "entrainement", etat: "reussi", score: 2, max: 2, idEnvoi: "p2" });
  assert.strictEqual(r.activites["calc-01-l1"].etat, "vue");
  assert.strictEqual(gas.rows("Tableur - Progression").length, 2);
  assert.strictEqual(gas.post({ action: "connexion", code: e2 }).activites["calc-01-e1"].etat, "commence");
  const v = gas.post({ action: "entrainement.valider", code: e2, exId: "calc-01-e1", reponses: { B6: "=SOMME(B2:B5)" }, idEnvoi: "p3" });
  assert.strictEqual(v.reussi, true);
  const c = gas.post({ action: "connexion", code: e2 });
  assert.strictEqual(c.activites["calc-01-e1"].etat, "reussi");
  assert.strictEqual(gas.post({ action: "progression.enregistrer", code: e2, exId: "x", type: "pirate", etat: "vue" }).ok, false);
});
t("export bulletin", () => {
  const b = gas.post({ action: "admin.bulletin", code: prof });
  assert.ok(b.entetes.includes("P1 formatif (%)") || b.periodes.length === 4);
  assert.strictEqual(b.lignes.length, 2);
  const camille = b.lignes.find(l => l[2] === "Camille");
  assert.strictEqual(camille[b.entetes.indexOf("Moyenne sommatif (/20)")], 16);
  const iP = b.entetes.findIndex(h => / formatif \(%\)$/.test(h) && camille[b.entetes.indexOf(h)] !== "");
  assert.ok(iP >= 0, "une période contient les formatifs");
  assert.strictEqual(gas.post({ action: "admin.bulletin", code: eleve }).ok, false);
  assert.strictEqual(gas.run("genererBulletin"), 2);
});
const parfait = require("./aide-format.js");
t("sommatifs : le corrigé obtient tous les points", () => {
  const E = gas.context.CalcEngine;
  for (const [id, ex] of Object.entries(gas.context.SOMMATIFS)) {
    if (ex.moteur === "web" || ex.moteur === "theorie") continue; // HTML et CSS, Matériel, Logiciels : tests dédiés
    const g = E.gridFromRows(ex.grille);
    const ref = Object.fromEntries(ex.taches.filter(x => x.cell).map(x => [x.cell, x.ref]));
    for (const v of ["A", ...Object.keys(ex.versions || {})]) {
      const gv = E.gridFromRows(gas.context.grilleVersion(ex, v));
      const r = E.gradeAll(ex.taches, ref, gv, { variants: 3, seed: 9, format: parfait(ex.taches) });
      assert.strictEqual(r.total, r.max, id + " version " + v + " " + r.results.filter(x => !x.ok).map(x => x.cell + " " + x.conseils.join(" ")).join(" | "));
    }
  }
});
t("énoncés formatifs : mêmes plages de mise en forme", () => {
  for (const id of Object.keys(gas.context.FORMATIFS)) {
    const pub = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "modules", "tableur", "contenu", id + ".json"), "utf8"));
    assert.strictEqual(pub.taches.map(x => x.plage || "").join(), gas.context.FORMATIFS[id].taches.map(x => x.plage || "").join(), id);
    assert.ok(!JSON.stringify(pub).includes('"attendu"'), id + " : critères de mise en forme cachés");
  }
});
// Formatifs : chaque corrigé obtient tous les points, une copie vide aucun ; le sommatif repose sur eux
t("corrigés formatifs complets", () => {
  const E = gas.context.CalcEngine;
  for (const [id, ex] of Object.entries(gas.context.FORMATIFS)) {
    const g = E.gridFromRows(ex.grille);
    const ref = Object.fromEntries(ex.taches.filter(x => x.cell).map(x => [x.cell, x.ref]));
    const r = E.gradeAll(ex.taches, ref, g, { variants: 3, seed: 7, format: parfait(ex.taches) });
    assert.strictEqual(r.total, r.max, id + " : référence " + r.results.filter(x => !x.ok).map(x => x.cell + " " + x.conseils.join(" ")).join(" | "));
    assert.strictEqual(E.gradeAll(ex.taches, {}, g, { format: {} }).total, 0, id + " : vide");
  }
});
t("f4 : =SI sans $ refusé après recopie", () => {
  const r = gas.post({ action: "formatif.soumettre", code: prof, exId: "calc-01-f4", reponses: { C2: R("calc-01-f4").C2.replace(/\$/g, ""), C3: recopieSansDollar(R("calc-01-f4").C2) } });
  assert.strictEqual(r.resultats.find(x => x.cell === "C2").ok, true);
  assert.strictEqual(r.resultats.find(x => x.cell === "C3").ok, false);
});
t("sommatif relié aux formatifs", () => {
  for (const [id, s] of Object.entries(gas.context.SOMMATIFS)) if (!s.interne && s.moteur !== "web" && s.moteur !== "theorie") for (const x of s.taches) assert.ok(gas.context.FORMATIFS[x.formatif], id + " " + x.cell + " : formatif lié manquant");
});
t("préparation : élève et professeur", () => {
  const e = gas.post({ action: "sommatif.etat", code: eleve });
  assert.deepStrictEqual(e.preparation.map(f => f.id), ["calc-01-f1", "calc-01-f2", "calc-01-f3", "calc-01-f4", "calc-01-f5"]);
  assert.strictEqual(e.preparation[0].valide, true);
  assert.ok(!JSON.stringify(e).includes("ref"));
  const a = gas.post({ action: "admin.etat", code: prof });
  assert.strictEqual(a.preparation.formatifs[0].valides, 1);
  assert.strictEqual(a.preparation.formatifs[2].commences, 0);
  assert.strictEqual(a.preparation.elevesPrets, 0);
  assert.strictEqual(a.preparation.taches.find(x => x.cell === "D7").formatif, "calc-01-f4");
});
// ---- Connexions limitées par poste
t("blocage après 10 codes faux depuis un même poste", () => {
  for (let i = 0; i < 10; i++) assert.strictEqual(gas.post({ action: "connexion", code: "ZZZZ-ZZZ" + (i % 9 + 1), poste: "PC-TEST" }).ok, false);
  const r = gas.post({ action: "connexion", code: eleve, poste: "PC-TEST" });
  assert.strictEqual(r.ok, false); assert.match(r.erreur, /Trop de codes/);
  assert.strictEqual(gas.post({ action: "connexion", code: eleve, poste: "PC-AUTRE" }).ok, true);
  for (const k of Object.keys(gas.cache)) delete gas.cache[k];
});
// ---- Essais plafonnés au formatif, « 2 essais de plus » accordés par le prof
const lea = imp.messages[1].code;
t("plafond d'essais au formatif", () => {
  const deja = (gas.post({ action: "connexion", code: lea }).progression["calc-01-f2"] || { essais: 0 }).essais;
  for (let i = deja + 1; i <= 5; i++) { const x = gas.post({ action: "formatif.soumettre", code: lea, exId: "calc-01-f2", reponses: {} }); assert.strictEqual(x.essaisMax, 5, JSON.stringify(x).slice(0, 200)); }
  const r = gas.post({ action: "formatif.soumettre", code: lea, exId: "calc-01-f2", reponses: {} });
  assert.strictEqual(r.ok, false); assert.match(r.erreur, /5 essais/);
  assert.strictEqual(gas.post({ action: "connexion", code: lea }).progression["calc-01-f2"].essaisMax, 5);
  assert.strictEqual(gas.post({ action: "admin.recommencer", code: prof, cible: lea, exId: "calc-01-f2" }).ok, true);
  assert.strictEqual(gas.post({ action: "formatif.soumettre", code: lea, exId: "calc-01-f2", reponses: {} }).essai, 6);
  assert.strictEqual(gas.post({ action: "admin.recommencer", code: eleve, cible: lea, exId: "calc-01-f2" }).ok, false);
});
// ---- Heure limite, envoi automatique, ramassage, hors délai
const S1ref = Object.fromEntries(gas.context.SOMMATIFS.S1.taches.map(x => [x.cell, x.ref]));
const derniereCopie = (code) => gas.rows("Tableur - Sommatif").filter(l => l[1] === code).pop();
const finDans = (min) => gas.run("ecrireConfig", "FinSommatif", new Date(Date.now() + min * 60e3));
t("version A/B et heure limite transmises à l'élève", () => {
  const o = gas.post({ action: "sommatif.ouvrir", code: lea });
  assert.ok(["A", "B"].includes(o.version));
  assert.strictEqual(JSON.stringify(o.grille), JSON.stringify(gas.context.grilleVersion(gas.context.SOMMATIFS.S1, o.version)));
  assert.ok(o.fin && o.maintenant);
  assert.ok(gas.post({ action: "sommatif.etat", code: lea }).fin);
});
t("suivi en direct : élève en cours", () => {
  gas.post({ action: "sommatif.sauver", code: lea, exId: "S1", reponses: S1ref });
  const a = gas.post({ action: "admin.etat", code: prof });
  const e = a.suivi.enCours.find(x => x.prenom === "Léa");
  assert.ok(e && e.sauvegarde && e.silenceMin === 0);
  assert.strictEqual(a.suivi.copies.length, 1);
});
t("après l'heure limite : sauvegarde refusée, envoi automatique accepté (tolérance)", () => {
  finDans(-5);
  assert.strictEqual(gas.post({ action: "sommatif.ouvrir", code: lea }).ok, false);
  assert.strictEqual(gas.post({ action: "sommatif.sauver", code: lea, exId: "S1", reponses: {} }).delaiDepasse, true);
  assert.strictEqual(gas.post({ action: "sommatif.rendre", code: lea, exId: "S1", reponses: S1ref, auto: true }).enregistre, true);
  const l = derniereCopie(lea);
  assert.match(l[17], /^Automatique \(heure limite\) \(reçue \+5 min, tolérée\)$/, "arrivée réelle notée");
  assert.strictEqual(l[8], 20);
  assert.ok(Math.abs(new Date(l[11]) - (Date.now() - 5 * 60e3)) < 60e3, "fin = heure limite");
});
t("autoriser à recommencer un sommatif", () => {
  const r = gas.post({ action: "admin.recommencer", code: prof, cible: lea, exId: "S1" });
  assert.match(r.message, /retirée/);
  assert.ok(!derniereCopie(lea));
  assert.ok(!Object.keys(gas.props).some(k => k.startsWith("debut_S1_") && k.endsWith(lea.replace("-", ""))));
});
t("copie ramassée depuis la dernière sauvegarde", () => {
  finDans(60);
  gas.post({ action: "sommatif.ouvrir", code: lea });
  gas.post({ action: "sommatif.sauver", code: lea, exId: "S1", reponses: Object.assign({}, S1ref, { D10: "" }) });
  finDans(-20);
  assert.strictEqual(gas.post({ action: "admin.etat", code: prof }).ramassees, 1);
  const l = derniereCopie(lea);
  assert.strictEqual(l[17], "Ramassée (dernière sauvegarde)");
  assert.strictEqual(l[6], 13);
  assert.strictEqual(gas.post({ action: "admin.etat", code: prof }).ramassees, 0, "une seule fois");
});
t("ramassage automatique par le déclencheur horaire", () => {
  gas.post({ action: "admin.recommencer", code: prof, cible: lea, exId: "S1" });
  finDans(60);
  gas.post({ action: "sommatif.ouvrir", code: lea });
  gas.post({ action: "sommatif.sauver", code: lea, exId: "S1", reponses: S1ref });
  finDans(-15);
  gas.run("ramasserAuto");
  assert.strictEqual(derniereCopie(lea)[17], "Ramassée (dernière sauvegarde)");
});
t("modification à la main de Configuration : cache vidé", () => {
  gas.cache["l_Configuration"] = "[]"; gas.cache["l_Élèves"] = "[]";
  gas.run("onEdit", { range: { getSheet: () => ({ getName: () => "Configuration" }) } });
  assert.ok(!("l_Configuration" in gas.cache));
  assert.ok("l_Élèves" in gas.cache);
  gas.run("onEdit", { range: { getSheet: () => ({ getName: () => "Élèves" }) } });
  assert.ok(!("l_Élèves" in gas.cache));
});
t("copie arrivée trop tard : gardée mais signalée", () => {
  gas.post({ action: "admin.recommencer", code: prof, cible: lea, exId: "S1" });
  finDans(60);
  gas.post({ action: "sommatif.ouvrir", code: lea });
  finDans(-25);
  gas.post({ action: "sommatif.rendre", code: lea, exId: "S1", reponses: S1ref });
  assert.match(derniereCopie(lea)[17], /^Hors délai \(\+2[45] min\)$/);
});
t("fermeture à la main : l'heure limite devient maintenant", () => {
  finDans(60);
  gas.post({ action: "admin.config", code: prof, changements: { EtatSommatif: "OUVERT" } });
  const a = gas.post({ action: "admin.config", code: prof, changements: { EtatSommatif: "FERME" } });
  assert.ok(Math.abs(new Date(a.config.FinSommatif) - Date.now()) < 5000);
});
// ---- Charge : réservation de la copie, erreurs temporaires, brouillons jamais supprimés
t("copie en cours d'écriture : erreur temporaire, puis une seule copie", () => {
  gas.post({ action: "admin.recommencer", code: prof, cible: lea, exId: "S1" });
  finDans(60);
  gas.post({ action: "admin.config", code: prof, changements: { EtatSommatif: "OUVERT" } });
  gas.post({ action: "sommatif.ouvrir", code: lea });
  gas.post({ action: "sommatif.sauver", code: lea, exId: "S1", reponses: S1ref });
  const nbBrouillons = gas.rows("Tableur - Brouillons").length;
  const cle = "rendu_S1_" + lea.replace("-", "");
  gas.props[cle] = "encours:" + Date.now();
  const r = gas.post({ action: "sommatif.rendre", code: lea, exId: "S1", reponses: S1ref });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.temporaire, true);
  delete gas.props[cle];
  assert.strictEqual(gas.post({ action: "sommatif.rendre", code: lea, exId: "S1", reponses: S1ref }).enregistre, true);
  assert.strictEqual(gas.post({ action: "sommatif.rendre", code: lea, exId: "S1", reponses: S1ref }).enregistre, true);
  assert.strictEqual(gas.rows("Tableur - Sommatif").filter(l => l[1] === lea && l[5] === "S1").length, 1);
  assert.strictEqual(gas.props[cle], "fait");
  gas.post({ action: "admin.recommencer", code: prof, cible: lea, exId: "S1" });
  assert.strictEqual(gas.rows("Tableur - Brouillons").length, nbBrouillons, "ligne de brouillon vidée, pas supprimée");
  assert.ok(!(cle in gas.props));
  gas.post({ action: "admin.config", code: prof, changements: { EtatSommatif: "FERME" } });
});
// ---- Compétences
t("suivi par compétence et retour aux élèves", () => {
  const s = gas.post({ action: "admin.suivi", code: prof });
  assert.ok(s.competences.includes("SOMME") && s.competences.includes("Fonction SI"));
  const c = s.eleves.find(e => e.prenom === "Camille").parCompetence;
  assert.ok(c["SOMME"].total >= 2 && c["Fonction SI"].ok < c["Fonction SI"].total);
  const r = gas.post({ action: "resultats", code: eleve });
  assert.ok(r.sommatif[0].competences["Fonction SI"]);
});
// ---- Nettoyage du test de charge : seule la classe TEST-CHARGE est effacée
t("nettoyage TEST-CHARGE", () => {
  const imp2 = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Charge;Un;TEST-CHARGE\nCharge;Deux;TEST-CHARGE" });
  const avant = gas.rows("Élèves").length;
  assert.strictEqual(gas.post({ action: "admin.test.nettoyer", code: prof, classe: "3TID" }).ok, false);
  assert.strictEqual(gas.post({ action: "admin.test.nettoyer", code: prof, classe: "TEST-CHARGE" }).lignes, 2);
  assert.strictEqual(gas.rows("Élèves").length, avant - 2);
  assert.strictEqual(gas.post({ action: "connexion", code: imp2.messages[0].code }).ok, false);
  assert.strictEqual(gas.post({ action: "connexion", code: eleve }).ok, true);
});
// ---- Envois d'élèves sans verrou long (audit P1-14) et index par élève (P1-16)
t("deux envois du même élève : le second attend (erreur temporaire, réessayée par le navigateur)", () => {
  const code = eleve.replace("-", "");
  gas.cache["res_" + code] = "encours:" + Date.now() + ":x";
  const r = gas.post({ action: "formatif.soumettre", code: eleve, exId: "calc-01-f3", reponses: {} });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.temporaire, true);
  delete gas.cache["res_" + code];
  assert.strictEqual(gas.post({ action: "progression.enregistrer", code: eleve, exId: "calc-01-l1", type: "lecon", etat: "vue" }).ok, true);
  assert.ok(!gas.cache["res_" + code], "réservation libérée");
});
t("index par élève : à jour après chaque envoi, refait après une modification à la main", () => {
  const code = eleve.replace("-", "");
  const avant = gas.post({ action: "connexion", code: eleve }).activites;
  assert.ok(Object.keys(gas.cache).some(k => k.startsWith("ix_") && k.endsWith("_p_" + code)), "index créé");
  gas.post({ action: "progression.enregistrer", code: eleve, exId: "calc-02-l1", type: "lecon", etat: "vue" });
  assert.ok(gas.post({ action: "connexion", code: eleve }).activites["calc-02-l1"], "ligne ajoutée visible");
  const d = gas.sheets["Tableur - Progression"].data; const i = d.findIndex(l => l[5] === "calc-02-l1" && l[1] === eleve);
  d.splice(i, 1); gas.run("oublier"); gas.run("onEdit", { range: { getSheet: () => ({ getName: () => "Tableur - Progression" }) } });
  assert.ok(!gas.post({ action: "connexion", code: eleve }).activites["calc-02-l1"], "modification à la main prise en compte");
  assert.ok(avant);
});
// ---- Test de charge sur une épreuve fictive (audit P1-15) : jamais le vrai sommatif
t("test de charge : épreuve fictive TEST-CHARGE, réservée à sa classe, puis tout est remis", () => {
  assert.ok(!gas.post({ action: "admin.etat", code: prof }).sommatifs.some(s => s.id === "TEST-CHARGE"), "pas proposée dans le panneau");
  const avant = gas.post({ action: "admin.etat", code: prof }).config;
  const imp2 = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Charge;Un;TEST-CHARGE" });
  const ch = imp2.messages[0].code;
  gas.post({ action: "admin.config", code: prof, changements: { SommatifActif: "TEST-CHARGE", FinSommatif: new Date(Date.now() + 15 * 60e3).toISOString(), CodeEpreuve: "NON", EtatSommatif: "OUVERT" } });
  assert.strictEqual(gas.post({ action: "sommatif.ouvrir", code: eleve }).ok, false, "un vrai élève ne l'ouvre pas");
  const o = gas.post({ action: "sommatif.ouvrir", code: ch });
  assert.strictEqual(o.ok, true); assert.strictEqual(o.taches.length, 12); assert.ok(!o.taches.some(x => x.ref));
  const reponses = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ["D" + (i + 3), "=SOMME(B" + (i + 3) + ":C" + (i + 3) + ")"]));
  assert.strictEqual(gas.post({ action: "sommatif.rendre", code: ch, exId: "TEST-CHARGE", reponses, journal: {} }).enregistre, true);
  assert.strictEqual(gas.rows("Tableur - Sommatif").find(l => l[1] === ch)[6], 12);
  gas.post({ action: "admin.config", code: prof, changements: { EtatSommatif: "FERME" } });
  gas.post({ action: "admin.config", code: prof, changements: { SommatifActif: avant.SommatifActif, CodeEpreuve: avant.CodeEpreuve, FinSommatif: avant.FinSommatif } });
  gas.post({ action: "admin.test.nettoyer", code: prof, classe: "TEST-CHARGE" });
  const apres = gas.post({ action: "admin.etat", code: prof }).config;
  assert.strictEqual(apres.SommatifActif, avant.SommatifActif); assert.strictEqual(apres.FinSommatif, avant.FinSommatif);
  assert.ok(!gas.rows("Tableur - Sommatif").some(l => l[4] === "TEST-CHARGE"));
});
// ---- Bulletin équitable : formatifs qui comptent, copies hors délai
t("bulletin : un formatif envoyé par un seul élève sur trois ne compte pas pour les autres", () => {
  const imp3 = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Un;Élève;4TQ\nDeux;Élève;4TQ\nTrois;Élève;4TQ" });
  const seul = imp3.messages[0].code;
  gas.post({ action: "formatif.soumettre", code: seul, exId: "calc-01-f2", reponses: { D2: R("calc-01-f2").D2 }, idEnvoi: "bq1" });
  const b = gas.post({ action: "admin.bulletin", code: prof, classe: "4TQ" });
  const p = b.periodes.find((x) => b.comptes[x] && b.comptes[x]["4TQ"]);
  assert.deepStrictEqual(b.comptes[p]["4TQ"], { ids: [], source: "auto" });
  const autre = b.lignes.find((l) => l[3] === imp3.messages[1].code);
  assert.strictEqual(autre[b.entetes.indexOf(p + " formatif (%)")], "", "pas de 0 pour les autres");
  // Le professeur choisit : le formatif compte pour toute la classe
  const c = gas.post({ action: "admin.bulletin.comptes", code: prof, periode: p, classe: "4TQ", formatifs: ["calc-01-f2"], classeBulletin: "4TQ" });
  assert.deepStrictEqual(c.comptes[p]["4TQ"], { ids: ["calc-01-f2"], source: "choix" });
  assert.strictEqual(c.lignes.find((l) => l[3] === imp3.messages[1].code)[c.entetes.indexOf(p + " formatif (%)")], 0);
  assert.strictEqual(gas.rows("Tableur - Formatifs comptés").length, 1);
  const r = gas.post({ action: "admin.bulletin.comptes", code: prof, periode: p, classe: "4TQ", formatifs: null, classeBulletin: "4TQ" });
  assert.strictEqual(r.comptes[p]["4TQ"].source, "auto");
  assert.strictEqual(gas.rows("Tableur - Formatifs comptés").length, 0);
  assert.strictEqual(gas.post({ action: "admin.bulletin.comptes", code: eleve, periode: p, classe: "4TQ", formatifs: [] }).ok, false);
});
t("bulletin : copie hors délai exclue de la moyenne, sauf si le professeur l'accepte", () => {
  const code = gas.rows("Élèves").find((l) => l[3] === "4TQ")[0];
  gas.run("ajouterLigne", "Tableur - Sommatif", [new Date(), code, "Un", "Élève", "4TQ", "S2", 10, 20, 15, 7.5, new Date(), new Date(), 30, 0, 0, "[]", "x1", "Hors délai (+14 min)", "A"]);
  const ligne = () => { const b = gas.post({ action: "admin.bulletin", code: prof, classe: "4TQ" }); return [b, b.lignes.find((l) => l[3] === code)]; };
  let [b, l] = ligne();
  assert.strictEqual(l[b.entetes.indexOf(gas.context.SOMMATIFS.S2.titre + " (/20)")], "Hors délai (15)");
  assert.strictEqual(l[b.entetes.indexOf("Moyenne sommatif (/20)")], "");
  assert.match(gas.post({ action: "admin.copie.accepter", code: prof, cible: code, exId: "S2" }).message, /acceptée/);
  [b, l] = ligne();
  assert.strictEqual(l[b.entetes.indexOf("Moyenne sommatif (/20)")], 15);
  assert.strictEqual(gas.post({ action: "admin.copie.accepter", code: eleve, cible: code, exId: "S2" }).ok, false);
});
// ---- Corrigés absents : rien n'est corrigé au hasard
t("exemple public sans réponses : correction refusée avec un message clair", () => {
  const ex = gas.context.FORMATIFS["calc-01-f3"];
  const t0 = ex.taches[0], sauve = t0.ref;
  delete t0.ref;
  const r = gas.post({ action: "formatif.soumettre", code: eleve, exId: "calc-01-f3", reponses: {} });
  t0.ref = sauve;
  assert.strictEqual(r.ok, false); assert.match(r.erreur, /corrigés/);
});
// ---- Purge de fin d'année
t("purge annuelle des données personnelles", () => {
  gas.run("purgerDonnees");
  assert.strictEqual(gas.rows("Élèves").length, 0);
  assert.strictEqual(gas.rows("Tableur - Sommatif").length, 0);
  assert.ok(!Object.keys(gas.props).some(k => /^(debut_|bonus_)/.test(k)));
  assert.strictEqual(gas.post({ action: "connexion", code: eleve }).ok, false);
  assert.ok(gas.rows("Configuration").length > 3, "la configuration reste");
});
console.log(n + " tests serveur réussis");
