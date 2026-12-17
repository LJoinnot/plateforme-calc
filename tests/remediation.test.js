// Tests des entraînements à données variables (moteur) et de la remédiation automatique (Remediation.gs).
const assert = require("assert");
const { reponses: R, recopieSansDollar } = require("./aide-corriges.js");
const fs = require("fs");
const path = require("path");
const E = require("../modules/tableur/js/moteur/calc-engine.js");
const H = require("../tools/gas-harness.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }

const dir = path.join(__dirname, "..", "modules", "tableur", "contenu");
const catalogue = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "modules", "tableur", "contenu", "catalogue.json"), "utf8"));
const entrainements = [];
catalogue.modules.forEach((m) => m.etapes.filter((e) => e.type === "entrainement").forEach((e) => entrainements.push([e.id, JSON.parse(fs.readFileSync(path.join(dir, e.id + ".json"), "utf8"))])));

// ---- Données variables
t("tous les entraînements ont des données variables", () => entrainements.forEach(([id, ex]) => assert.ok(E.aDonneesVariables(ex), id)));
t("même graine = même grille, autre graine = autre grille", () => entrainements.forEach(([id, ex]) => {
  assert.deepStrictEqual(E.genererGrille(ex, 12345), E.genererGrille(ex, 12345), id);
  const vues = new Set(); for (let g = 1; g <= 6; g++) vues.add(JSON.stringify(E.genererGrille(ex, g * 7919)));
  assert.ok(vues.size >= 4, id + " : trop peu de variété");
}));
t("sans graine : la grille d'origine", () => entrainements.forEach(([id, ex]) => assert.deepStrictEqual(E.genererGrille(ex, null), ex.grille, id)));
t("les règles sont respectées (bornes, pas, listes sans doublon, égalité)", () => entrainements.forEach(([id, ex]) => {
  for (let g = 1; g <= 40; g++) {
    const grille = E.gridFromRows(E.genererGrille(ex, g * 104729), ex.origine || "A1");
    ex.variables.forEach((d) => {
      const cells = E.rangeCells(d.plage || d.cellule).flat();
      if (d.egal) { cells.forEach((c) => assert.strictEqual(grille[c], grille[d.egal], id + " " + c)); return; }
      cells.forEach((c) => {
        const v = grille[c];
        if (d.liste) assert.ok(d.liste.includes(v), `${id} ${c} = ${v}`);
        else { assert.ok(v >= d.min && v <= d.max, `${id} ${c} = ${v}`); assert.ok(Math.abs(Math.round((v - d.min) / (d.pas || 1)) * (d.pas || 1) - (v - d.min)) < 1e-6, `${id} ${c} pas`); }
      });
      if (d.unique) assert.strictEqual(new Set(cells.map((c) => grille[c])).size, cells.length, id + " doublon");
    });
  }
}));
t("pour 40 tirages : la référence est juste, une feuille vide est fausse", () => entrainements.forEach(([id, ex]) => {
  const formules = ex.taches.filter((x) => x.type !== "format");
  if (!formules.length) return;
  const rep = {}; formules.forEach((x) => { rep[x.cell] = x.type === "saisie" ? String(x.attendu).replace(".", ",") : x.ref; });
  for (let g = 1; g <= 40; g++) {
    const grille = E.gridFromRows(E.genererGrille(ex, g * 15485863), ex.origine || "A1");
    const r = E.gradeAll(formules, rep, grille, { variants: 3 });
    assert.strictEqual(r.total, r.max, `${id} graine ${g} : ${JSON.stringify(r.results.filter((x) => !x.ok))}`);
    const vide = E.gradeAll(formules, {}, grille, { variants: 3 });
    assert.ok(vide.total < vide.max, id);
  }
}));
t("les textes n'ont plus de {{…}} une fois remplis", () => entrainements.forEach(([id, ex]) => {
  const rows = E.genererGrille(ex, 42);
  const textes = [ex.consigne, ...ex.taches.map((x) => x.consigne || ""), ...ex.taches.map((x) => x.astuce || "")];
  textes.forEach((tx) => { const r = E.remplirTexte(tx, rows, ex.origine); assert.ok(!/\{\{|\}\}/.test(r), id + " : " + r); assert.ok(!/« ?»/.test(r)); });
}));
t("remplirTexte : nombres et pourcentages à la française", () => {
  const rows = [["Taux", 0.15], ["Prix", 12.5]];
  assert.strictEqual(E.remplirTexte("{{B1|%}} de {{B2}} € pour {{A2}}", rows), "15 % de 12,5 € pour Prix");
});

// ---- Remédiation (serveur)
const gas = H();
gas.run("initialiserClasseur");
const cfg = () => Object.fromEntries(gas.rows("Configuration").map((r) => [r[0], r[1]]));
const prof = cfg().CodeProfesseur;
const imp = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Dupont;Camille;3TID\nMartin;Léa;3TID" });
const [cam, lea] = imp.messages.map((m) => m.code);
const C = gas.context;
// Horloge du faux Apps Script : chaque new Date() avance d'une seconde. Sans cela, deux lignes écrites dans la même
// milliseconde (formatif raté puis entraînement réussi) ont le même horodatage et l'ordre « après le formatif » devient aléatoire.
{
  const VraieDate = Date;
  let horloge = VraieDate.now();
  class DateTest extends VraieDate {
    constructor(...a) { if (a.length) super(...a); else super(horloge += 1000); }
    static now() { return horloge; }
  }
  C.Date = DateTest;
}
const juste = (id) => { const ex = C.ENTRAINEMENTS[id]; const r = {}; ex.taches.filter((x) => x.cell).forEach((x) => { r[x.cell] = x.ref; }); return r; };

t("chaque compétence du programme a au moins un entraînement de remédiation", () => {
  const idx = C.indexRemediation();
  ["SOMME", "MOYENNE", "PRODUIT", "Fonction SI", "Concaténation", "Mise en forme", "Bordures", "Mise en forme conditionnelle", "Mise en page"].forEach((k) => {
    assert.ok((idx.entrainements[k] || []).length, "pas d'entraînement pour " + k);
    assert.ok((idx.cartes[k] || []).length, "pas de carte pour " + k);
  });
});
t("aucune remédiation tant qu'il n'y a pas de formatif", () => {
  const r = gas.post({ action: "connexion", code: cam });
  assert.deepStrictEqual(r.remediation, []);
});
let rem;
t("formatif raté sur SOMME : remédiation ciblée dans la réponse", () => {
  const r = gas.post({ action: "formatif.soumettre", code: cam, exId: "calc-01-f1", reponses: { ...R("calc-01-f1"), B7: "=B2+B3" } });
  rem = r.remediation;
  assert.strictEqual(rem.length, 1, JSON.stringify(rem));
  assert.strictEqual(rem[0].competence, "SOMME");
  assert.deepStrictEqual(rem[0].entrainements.map((e) => e.id), ["calc-01-e1", "calc-01-e2"]);
  assert.ok(rem[0].entrainements.every((e) => !e.fait));
  assert.ok(rem[0].cartes.length >= 1 && rem[0].cartes.length <= 3);
  assert.ok(rem[0].cartes.every((c) => c.nom && c.possedee === false));
  assert.strictEqual(rem[0].faite, false);
});
t("l'autre élève n'est pas concerné ; connexion et résultats renvoient la remédiation", () => {
  assert.deepStrictEqual(gas.post({ action: "connexion", code: lea }).remediation, []);
  assert.strictEqual(gas.post({ action: "connexion", code: cam }).remediation.length, 1);
  assert.strictEqual(gas.post({ action: "resultats", code: cam }).remediation.length, 1);
});
t("entraînement conseillé réussi (données tirées par la graine) : coché", () => {
  const r = gas.post({ action: "entrainement.valider", code: cam, exId: "calc-01-e1", reponses: juste("calc-01-e1"), graine: 987654, idEnvoi: "r1" });
  assert.strictEqual(r.reussi, true);
  assert.deepStrictEqual(r.remediation[0].entrainements.map((e) => e.fait), [true, false]);
  assert.ok(!r.gains.some((g) => g.type === "revision"));
});
t("valeur recopiée au lieu d'une formule : refusée par le serveur", () => {
  const ex = C.ENTRAINEMENTS["calc-01-e5"];
  const g = C.CalcEngine.gridFromRows(C.CalcEngine.genererGrille(ex, 555), "A1");
  const rep = juste("calc-01-e5"); rep.B7 = String(g.B2 + g.B3 + g.B4 + g.B5 + g.B6);
  const r = gas.post({ action: "entrainement.valider", code: cam, exId: "calc-01-e5", reponses: rep, graine: 555, idEnvoi: "r2" });
  assert.strictEqual(r.reussi, false);
  assert.strictEqual(r.remediation[0].faite, false);
});
t("deuxième entraînement réussi : remédiation terminée + booster de révision ciblé", () => {
  const r = gas.post({ action: "entrainement.valider", code: cam, exId: "calc-01-e2", reponses: juste("calc-01-e2"), graine: 31337, idEnvoi: "r3" });
  assert.strictEqual(r.reussi, true);
  assert.strictEqual(r.remediation[0].faite, true);
  assert.strictEqual(r.remediation[0].boosterGagne, true);
  const g = r.gains.find((x) => x.type === "revision");
  assert.ok(g, JSON.stringify(r.gains)); assert.strictEqual(g.nom, "Booster de révision"); assert.strictEqual(g.competence, "SOMME");
  const ligne = gas.rows(C.ONGLETS.BOOSTERS).find((l) => l[7] === "revision");
  const contenu = JSON.parse(ligne[8]);
  const somme = C.indexRemediation().cartes.SOMME;
  assert.ok(contenu.filter((c) => somme.includes(c.id)).length >= Math.min(2, somme.length), ligne[8]);
});
t("refaire l'entraînement ne redonne pas de booster de révision", () => {
  const r = gas.post({ action: "entrainement.valider", code: cam, exId: "calc-01-e1", reponses: juste("calc-01-e1"), graine: 4, idEnvoi: "r4" });
  assert.ok(!r.gains.some((x) => x.type === "revision"));
  assert.strictEqual(gas.rows(C.ONGLETS.BOOSTERS).filter((l) => l[7] === "revision").length, 1);
});
t("nouveau formatif raté sur SOMME : la remédiation recommence", () => {
  const r = gas.post({ action: "formatif.soumettre", code: cam, exId: "calc-01-f1", reponses: { ...R("calc-01-f1"), B7: "=B2" } });
  const s = r.remediation.find((x) => x.competence === "SOMME");
  assert.ok(s && !s.faite && s.entrainements.every((e) => !e.fait), JSON.stringify(r.remediation));
});
t("formatif réussi : la compétence n'est plus à revoir", () => {
  const r = gas.post({ action: "formatif.soumettre", code: cam, exId: "calc-01-f1", reponses: R("calc-01-f1") });
  assert.deepStrictEqual(r.remediation, []);
});
t("panneau enseignant : remédiation par élève dans le suivi", () => {
  gas.post({ action: "formatif.soumettre", code: lea, exId: "calc-01-f2", reponses: { B8: R("calc-01-f2").B8 } });
  const r = gas.post({ action: "admin.suivi", code: prof, classe: "" });
  const l = r.eleves.find((e) => e.prenom === "Léa");
  assert.ok(l.remediation.some((x) => x.competence === "Fonction SI" && x.faits === 0 && x.total === 2 && !x.faite), JSON.stringify(l.remediation));
  assert.deepStrictEqual(r.eleves.find((e) => e.prenom === "Camille").remediation, []);
});
t("Entrainements.gs contient les règles de données variables", () => {
  Object.keys(C.ENTRAINEMENTS).forEach((id) => assert.ok(C.ENTRAINEMENTS[id].variables && C.ENTRAINEMENTS[id].variables.length, id));
});

if (!process.exitCode) console.log(n + " tests remédiation et données variables réussis");
