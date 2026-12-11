const assert = require("assert");
const H = require("../tools/gas-harness.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }
const gas = H();
gas.run("initialiserClasseur");
const cfg = () => Object.fromEntries(gas.rows("Configuration").map(r => [r[0], r[1]]));
const prof = cfg().CodeProfesseur;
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
t("import refusé pour élève", () => assert.strictEqual(gas.post({ action: "admin.eleves.importer", code: imp.messages[0].code, liste: "A;B" }).ok, false));
const eleve = imp.messages[0].code;
t("connexion élève (code sans tiret, minuscules)", () => { const r = gas.post({ action: "connexion", code: eleve.replace("-", "").toLowerCase() }); assert.strictEqual(r.prenom, "Camille"); });
t("formatif faux", () => {
  const r = gas.post({ action: "formatif.soumettre", code: eleve, exId: "calc-01-f1", reponses: { B7: "=SOMME(B2:B5)", B8: "=MOYENNE(B2:B6)", B9: "1280", B10: "=B7/24" } });
  assert.strictEqual(r.valide, false);
  assert.deepStrictEqual(r.resultats.map(x => x.ok), [false, true, false, false]);
  assert.ok(r.resultats[2].conseils[0].includes("nombre"));
  assert.ok(!JSON.stringify(r).includes("=SOMME(B2:B6)"), "la réponse ne doit pas fuiter");
});
t("indice", () => assert.ok(gas.post({ action: "formatif.indice", code: eleve, exId: "calc-01-f1" }).indice.length > 10));
t("formatif juste avec pénalité", () => {
  const r = gas.post({ action: "formatif.soumettre", code: eleve, exId: "calc-01-f1", reponses: { B7: "=SOMME(B2:B6)", B8: "=MOYENNE(B2:B6)", B9: "=MAX(B2:B6)", B10: "=B7/$E$1" } });
  assert.strictEqual(r.valide, true); assert.strictEqual(r.score, 7.5); assert.strictEqual(r.essai, 2);
});
t("progression", () => { const p = gas.post({ action: "connexion", code: eleve }).progression["calc-01-f1"]; assert.strictEqual(p.valide, true); assert.strictEqual(p.score, 7.5); assert.strictEqual(p.indice, true); });
t("sommatif fermé", () => { assert.strictEqual(gas.post({ action: "sommatif.etat", code: eleve }).ouvert, false); assert.strictEqual(gas.post({ action: "sommatif.ouvrir", code: eleve }).ok, false); });
t("prof ouvre", () => assert.strictEqual(gas.post({ action: "admin.config", code: prof, changements: { EtatSommatif: "OUVERT" } }).ouvert, true));
let enonce;
t("énoncé sans corrigé", () => {
  enonce = gas.post({ action: "sommatif.ouvrir", code: eleve });
  assert.strictEqual(enonce.ok, true); assert.strictEqual(enonce.taches.length, 9);
  assert.ok(!JSON.stringify(enonce).includes("ref"));
  assert.ok(!JSON.stringify(enonce).includes("D6*G3"));
});
t("rendre : aucun score renvoyé", () => {
  const r = gas.post({ action: "sommatif.rendre", code: eleve, exId: "S1", reponses: { D2: "=B2*C2", D3: "=B3*C3", D4: "=B4*C4", D5: "=B5*C5", D6: "=SOMME(D2:D5)", D7: "=SI(D6>=500;D6*0,1;0)", D8: "=(D6-D7)*G4", D9: "=D6-D7+D8", D10: "=NB.SI(C2:C5;\">=5\")" }, journal: { sortiesOnglet: 2, collages: 0 } });
  assert.strictEqual(r.ok, true); assert.deepStrictEqual(Object.keys(r).sort(), ["message", "ok"]);
  const row = gas.rows("Sommatif")[0];
  assert.strictEqual(row[6], 12); assert.strictEqual(row[7], 15); assert.strictEqual(row[13], 2);
});
t("double rendu refusé", () => assert.strictEqual(gas.post({ action: "sommatif.ouvrir", code: eleve }).ok, false));
t("résultats non publiés", () => { const r = gas.post({ action: "resultats", code: eleve }); assert.strictEqual(r.publies, false); assert.strictEqual(r.sommatif.length, 0); });
t("publication", () => {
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
    const pub = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "content", "calc", id + ".json"), "utf8"));
    const priv = gas.context.FORMATIFS[id];
    assert.strictEqual(JSON.stringify(pub.grille), JSON.stringify(priv.grille), id + " : grille");
    assert.strictEqual(pub.taches.map(x => x.cell).join(), priv.taches.map(x => x.cell).join(), id + " : cellules");
    assert.ok(!JSON.stringify(pub).includes('"ref"'), id + " : le fichier public ne doit pas contenir de corrigé");
  }
});
t("Engine.gs à jour", () => assert.ok(fs.readFileSync(path.join(__dirname, "..", "apps-script", "Engine.gs"), "utf8").includes(fs.readFileSync(path.join(__dirname, "..", "js", "engine", "calc-engine.js"), "utf8"))));
// Formatifs : chaque corrigé obtient tous les points, une copie vide aucun ; le sommatif repose sur eux
t("corrigés formatifs complets", () => {
  const E = gas.context.CalcEngine;
  for (const [id, ex] of Object.entries(gas.context.FORMATIFS)) {
    const g = E.gridFromRows(ex.grille);
    const ref = Object.fromEntries(ex.taches.map(x => [x.cell, x.ref]));
    const r = E.gradeTasks(ex.taches, ref, g, { variants: 3, seed: 7 });
    assert.strictEqual(r.total, r.max, id + " : référence");
    assert.strictEqual(E.gradeTasks(ex.taches, {}, g).total, 0, id + " : vide");
  }
});
t("f4 : =SI sans $ refusé après recopie", () => {
  const r = gas.post({ action: "formatif.soumettre", code: prof, exId: "calc-01-f4", reponses: { C2: "=SI(B2>=F1;B2*F2;0)", C3: "=SI(B3>=F2;B3*F3;0)" } });
  assert.strictEqual(r.resultats.find(x => x.cell === "C2").ok, true);
  assert.strictEqual(r.resultats.find(x => x.cell === "C3").ok, false);
});
t("sommatif relié aux formatifs", () => {
  for (const [id, s] of Object.entries(gas.context.SOMMATIFS)) for (const x of s.taches) assert.ok(gas.context.FORMATIFS[x.formatif], id + " " + x.cell + " : formatif lié manquant");
});
t("préparation : élève et professeur", () => {
  const e = gas.post({ action: "sommatif.etat", code: eleve });
  assert.deepStrictEqual(e.preparation.map(f => f.id), ["calc-01-f1", "calc-01-f2", "calc-01-f3", "calc-01-f4"]);
  assert.strictEqual(e.preparation[0].valide, true);
  assert.ok(!JSON.stringify(e).includes("ref"));
  const a = gas.post({ action: "admin.etat", code: prof });
  assert.strictEqual(a.preparation.formatifs[0].valides, 1);
  assert.strictEqual(a.preparation.formatifs[2].commences, 0);
  assert.strictEqual(a.preparation.elevesPrets, 0);
  assert.strictEqual(a.preparation.taches.find(x => x.cell === "D7").formatif, "calc-01-f4");
});
console.log(n + " tests serveur réussis");
