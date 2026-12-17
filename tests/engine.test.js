const assert = require("assert");
const E = require("../modules/tableur/js/moteur/calc-engine.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.message); process.exitCode = 1; } }
const g = E.gridFromRows([["Trimestre","Ventes"],["T1",1250],["T2",1480],["T3",1120],["T4",1850],["Total",""]]);
t("SOMME", () => assert.strictEqual(E.evaluate("=SOMME(B2:B5)", g), 5700));
t("SOMME ; ", () => assert.strictEqual(E.evaluate("=SOMME(B2;B3)", g), 2730));
t("décimale FR", () => assert.strictEqual(E.evaluate("=B2*0,9", g), 1125));
t("SI texte", () => assert.strictEqual(E.evaluate('=SI(B2>1200;"Haut";"Bas")', g), "Haut"));
t("& concat", () => assert.strictEqual(E.evaluate('=A2&" : "&B2', g), "T1 : 1250"));
t("$ refs", () => assert.strictEqual(E.evaluate("=$B$2+B$3", g), 2730));
t("RECHERCHEV", () => assert.strictEqual(E.evaluate('=RECHERCHEV("t3";A2:B5;2;0)', g), 1120));
t("RECHERCHEV #N/D", () => assert.strictEqual(E.evaluate('=RECHERCHEV("X";A2:B5;2;0)', g).code, "#N/D"));
t("DIV0", () => assert.strictEqual(E.evaluate("=B2/0", g).code, "#DIV/0!"));
t("NB.SI", () => assert.strictEqual(E.evaluate('=NB.SI(B2:B5;">1200")', g), 3));
t("SOMME.SI", () => assert.strictEqual(E.evaluate('=SOMME.SI(B2:B5;">1200")', g), 4580));
t("STXT", () => assert.strictEqual(E.evaluate('=STXT("Bonjour";2;3)', g), "onj"));
t("ET", () => assert.strictEqual(E.evaluate('=SI(ET(B2>1000;B3>1000);1;0)', g), 1));
t("AUJOURDHUI", () => assert.strictEqual(E.evaluate("=AUJOURDHUI()", g, {today: 46000}), 46000));
t("priorité", () => assert.strictEqual(E.evaluate("=2+3*4^2", {}), 50));
t("unaire", () => assert.strictEqual(E.evaluate("=-2^2", {}), 4)); // Calc : -2^2 = 4
t("pourcent", () => assert.strictEqual(E.evaluate("=200*10%", {}), 20));
t("cascade", () => assert.strictEqual(E.evaluate("=C1*2", {A1: 3, C1: "=A1+1"}), 8));
t("circulaire", () => assert.strictEqual(E.evaluate("=A1", {A1: "=A1"}).code, "Err:522"));
t("texte sans guillemets", () => assert.strictEqual(E.evaluate("=SI(B2>1;Admis;0)", g).code, "#NOM?"));
t("fr→en", () => assert.strictEqual(E.frToEn('=SI(B2>=0,5;SOMME(A1:A3);"a;b")'), '=IF(B2>=0.5,SUM(A1:A3),"a;b")'));
t("erreurs intactes", () => assert.strictEqual(E.frToEn("=SIERREUR(A1;#N/D)"), "=IFERROR(A1,#N/D)"));
t("en→fr", () => assert.strictEqual(E.enToFr('=IF(B2>=0.5,SUM(A1:A3),"a,b")'), '=SI(B2>=0,5;SOMME(A1:A3);"a,b")'));
t("fr→en NB.SI", () => assert.strictEqual(E.frToEn('=NB.SI(A1:A4;">2")'), '=COUNTIF(A1:A4,">2")'));
const codes = f => E.diagnose(f).map(d => d.code);
t("diag sans =", () => assert.deepStrictEqual(codes("SOMME(B2:B5)"), ["SANS_EGAL"]));
t("diag virgule", () => assert.ok(codes("=SOMME(B2,B5)").includes("VIRGULE")));
t("diag anglais", () => assert.ok(codes("=SUM(B2:B5)").includes("ANGLAIS")));
t("diag faute", () => assert.ok(E.diagnose("=SOMEM(B2:B5)")[0].conseil.includes("SOMME")));
t("diag parenthèse", () => assert.ok(codes("=SOMME(B2:B5").includes("PARENTHESE_MANQUANTE")));
t("diag guillemets", () => assert.ok(codes("=SI(B2>10;Admis;Refusé)").includes("TEXTE_SANS_GUILLEMETS")));
t("diag ; plage", () => assert.ok(codes("=SOMME(B2;B5)").includes("POINT_VIRGULE_PLAGE")));
t("diag accent", () => assert.ok(codes("=AUJOURD'HUI()").length > 0));
t("diag valeur", () => assert.deepStrictEqual(codes("5700"), ["VALEUR_TAPEE"]));
t("diag ok", () => assert.deepStrictEqual(codes("=SOMME(B2:B5)"), []));
const task = [{ id: "t1", cell: "B6", ref: "=SOMME(B2:B5)", mustUse: ["SOMME"], points: 2 }];
t("grade ok", () => assert.strictEqual(E.gradeTasks(task, {B6: "=SOMME(B2:B5)"}, g).total, 2));
t("grade ok variante écriture", () => assert.strictEqual(E.gradeTasks(task, {B6: "=SOMME(B2;B3;B4;B5)"}, g).total, 2));
// Fonction imposée « décorative » (audit P1-8) : le mot seul ne suffit pas.
["=SOMME(0)+B2+B3+B4+B5", "=SOMME(B2)+B3+B4+B5"].forEach((f) => t("fonction décorative refusée " + f, () => {
  const r = E.gradeTasks(task, { B6: f }, g).results[0];
  assert.strictEqual(r.ok, false); assert.ok(r.reasons.includes("FONCTION_DECORATIVE"));
}));
// Recopie notée (audit P1-13)
t("recopie : décalage des références, $ et textes gardés", () => assert.strictEqual(E.decalerFormule('=SI(B2>=$K$2;"B2";A2&B$1)', 2, 0), '=SI(B4>=$K$2;"B2";A4&B$1)'));
t("recopie : notée seulement si chaque cellule contient la formule recopiée", () => {
  const gr = E.gridFromRows([["n", "v", "r"], ["a", 12, ""], ["b", 8, ""], ["c", 10, ""]], "A1");
  const T = ["C2", "C3", "C4"].map((c) => ({ id: c, cell: c, ref: `=SI(B${c[1]}>=10;"R";"E")`, points: 1 })).concat([{ id: "rec", type: "recopie", plage: "C2:C4", points: 1 }]);
  const bon = { C2: '=SI(B2>=10;"R";"E")', C3: '=si(B3 >= 10;"R";"E")', C4: '=SI(B4>=10;"R";"E")' };
  assert.strictEqual(E.gradeAll(T, bon, gr, {}).total, 4);
  const r = E.gradeAll(T, { ...bon, C3: '=SI(B3>9,99;"R";"E")' }, gr, {});
  assert.strictEqual(r.results[3].ok, false); assert.strictEqual(r.results[3].type, "recopie"); assert.ok(r.results[3].conseils[0].includes("C3"));
  assert.strictEqual(E.competence(T[3]), "Recopie");
});
t("PRODUIT décoratif refusé", () => {
  const tp = [{ id: "p", cell: "B6", ref: "=PRODUIT(B2;B3)", mustUse: ["PRODUIT"], points: 2 }];
  assert.ok(E.gradeTasks(tp, { B6: "=PRODUIT(1)*B2*B3" }, g).results[0].reasons.includes("FONCTION_DECORATIVE"));
  assert.strictEqual(E.gradeTasks(tp, { B6: "=PRODUIT(B2;B3)" }, g).total, 2);
});
t("grade SOMME(5700) refusé", () => { const r = E.gradeTasks(task, {B6: "=SOMME(5700)"}, g); assert.strictEqual(r.total, 0); assert.deepStrictEqual(r.results[0].reasons, ["NON_GENERALE"]); });
t("grade addition sans SOMME", () => { const r = E.gradeTasks(task, {B6: "=B2+B3+B4+B5"}, g); assert.strictEqual(r.total, 0); assert.deepStrictEqual(r.results[0].reasons, ["FONCTION_IMPOSEE"]); });
t("grade plage incomplète", () => assert.deepStrictEqual(E.gradeTasks(task, {B6: "=SOMME(B2:B4)"}, g).results[0].reasons, ["VALEUR_FAUSSE"]));
const g2 = E.gridFromRows([["Prix", 10], ["Qté", 3], ["", ""], ["", ""]]);
const tasks2 = [{ id: "a", cell: "B3", ref: "=B1*B2" }, { id: "b", cell: "B4", ref: "=B3*1,21" }];
t("cascade sans double peine", () => { const r = E.gradeTasks(tasks2, {B3: "=B1+B2", B4: "=B3*1,21"}, g2); assert.strictEqual(r.results[0].ok, false); assert.strictEqual(r.results[1].ok, true); });
// SI : la condition est vérifiée de part et d'autre du seuil et pile dessus (grilles « frontière »)
{
  const gf = E.gridFromRows([["Total", ""], ["Seuil", 400], ["Taux", 0.05], ["Remise", ""], ["a", 120], ["b", 410]]);
  const T = [{ id: "tot", cell: "B1", ref: "=B5+B6", points: 1 }, { id: "rem", cell: "B4", ref: "=SI(B1>=B2;B1*B3;0)", mustUse: ["SI"], points: 1 }];
  const note = (f) => E.gradeAll(T, { B1: "=B5+B6", B4: f }, gf, { variants: 3, seed: 1 }).results[1].ok;
  t("SI : condition juste, écrite autrement", () => { assert.ok(note("=SI(B1>=B2;B1*B3;0)")); assert.ok(note("=SI(B2<=B1;B1*B3;0)")); assert.ok(note("=SI(B1<B2;0;B1*B3)")); assert.ok(note("=SI(B1>=$B$2;B1*$B$3;0)")); });
  t("SI : condition toujours vraie refusée", () => assert.ok(!note("=SI(VRAI;B1*B3;0)")));
  t("SI : mauvaise condition refusée", () => assert.ok(!note("=SI(B1>0;B1*B3;0)")));
  t("SI : seuil recopié refusé", () => assert.ok(!note("=SI(B1>=400;B1*B3;0)")));
  t("SI : > au lieu de >= refusé", () => assert.ok(!note("=SI(B1>B2;B1*B3;0)")));
}
console.log(n + " tests réussis");
// Chaque entraînement : la formule de référence obtient tous les points, une cellule vide aucun
const fs = require("fs"), path = require("path");
const parfait = require("./aide-format.js");
for (const f of fs.readdirSync(path.join(__dirname, "..", "modules", "tableur", "contenu")).filter(f => /-e\d+\.json$/.test(f))) {
  const ex = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "modules", "tableur", "contenu", f), "utf8"));
  const grille = E.gridFromRows(ex.grille, ex.origine || "A1");
  const ref = Object.fromEntries(ex.taches.filter(t => t.cell).map(t => [t.cell, t.type === "saisie" ? String(t.attendu).replace(".", ",") : t.ref]));
  t("contenu " + f, () => {
    const r = E.gradeAll(ex.taches, ref, grille, { format: parfait(ex.taches) });
    assert.strictEqual(r.total, r.max, r.results.filter(x => !x.ok).map(x => x.cell + " " + x.conseils.join(" ")).join(" | "));
    assert.strictEqual(E.gradeAll(ex.taches, {}, grille, { format: {} }).total, 0);
  });
}
// Mise en forme : cas élémentaires
const gF = E.gridFromRows([["Nom", "Note"], ["A", 12], ["B", 8]]);
t("format : bordure manquante détectée via la cellule voisine", () => {
  const snap = { cellules: { A1: { b: { t: 1, l: 1, b: 1 } }, B1: { b: { t: 1, r: 1, b: 1, l: 1 } }, A2: { b: { l: 1, b: 1, r: 1 } }, B2: { b: { r: 1, b: 1 } }, A3: { b: { l: 1, b: 1 } }, B3: { b: { r: 1, b: 1 } } } };
  const r = E.gradeAll([{ id: "b", type: "format", plage: "A1:B3", attendu: { bordures: "toutes" } }], {}, gF, { format: snap });
  assert.strictEqual(r.total, 0); assert.match(r.results[0].conseils[0], /A3 \(droite\)/);
});
t("format : MFC >= différente de >", () => {
  const snap = { mfc: [{ plages: ["B2:B3"], type: "nombre", op: "superieur", valeurs: [10], style: { bg: "#CCFFCC" } }] };
  const tache = { id: "m", type: "format", plage: "B2:B3", attendu: { mfc: { condition: { type: "nombre", op: "superieurEgal", valeurs: [10] }, couleur: "vert" } } };
  assert.strictEqual(E.gradeAll([tache], {}, gF, { format: snap }).total, 0);
  snap.mfc[0].op = "superieurEgal";
  assert.strictEqual(E.gradeAll([tache], {}, gF, { format: snap }).total, 1);
  snap.mfc[0].style.bg = "#FFCCCC";
  assert.strictEqual(E.gradeAll([tache], {}, gF, { format: snap }).total, 0, "mauvaise couleur");
});
t("format : classement des formats", () => {
  assert.strictEqual(E.classerFormat('#,##0.00 "€"'), "monetaire");
  assert.strictEqual(E.classerFormat("0.0%"), "pourcent");
  assert.strictEqual(E.classerFormat("#,##0.0"), "decimal");
  assert.strictEqual(E.decimalesFormat("#,##0.0"), 1);
  assert.strictEqual(E.classerFormat("[$-40C]General"), "standard");
  assert.strictEqual(E.famille("#CCFFCC"), "vert"); assert.strictEqual(E.famille("#FFCCCC"), "rouge");
});
t("concaténation recopiée à la main refusée", () => {
  const g = E.gridFromRows([["Léa", "Dubois", ""]]);
  const tache = [{ id: "c", cell: "C1", ref: "=A1&\" \"&B1" }];
  assert.strictEqual(E.gradeAll(tache, { C1: "=A1&\" \"&B1" }, g).total, 2);
  assert.strictEqual(E.gradeAll(tache, { C1: "=CONCATENER(A1;\" \";B1)" }, g).total, 2);
  assert.strictEqual(E.gradeAll(tache, { C1: "=\"Léa Dubois\"" }, g).total, 0);
});
t("mise en page cotée", () => {
  const tache = { id: "p", type: "format", plage: "A1:B2", attendu: { page: { orientation: "paysage", centrerH: true, enTete: true, piedPage: "Page", margesMax: 1.5 } } };
  assert.deepStrictEqual(E.checkFormat(tache, { page: { orientation: "paysage", centrerH: true, enTete: "Léa Dubois", piedPage: "Page 1", marges: { h: 1, b: 1, g: 1.5, d: 1 } } }), []);
  const pb = E.checkFormat(tache, { page: { orientation: "portrait", enTete: "", piedPage: "x", marges: { h: 2, b: 2, g: 2, d: 2 } } });
  assert.strictEqual(pb.length, 5, pb.join(" | "));
  assert.ok(pb[0].includes("paysage") && pb[0].includes("Format › Page"));
  assert.strictEqual(E.checkFormat(tache, {}).length, 5, "sans mise en page : tout manque");
});
t("compétences déduites des tâches", () => {
  assert.strictEqual(E.competence({ ref: "=NB.SI(A1:A3;\">0\")" }), "MIN, MAX, NB");
  assert.strictEqual(E.competence({ ref: "=SI(A1>2;1;0)" }), "Fonction SI");
  assert.strictEqual(E.competence({ ref: "=A1&B1" }), "Concaténation");
  assert.strictEqual(E.competence({ type: "format", attendu: { page: { orientation: "paysage" } } }), "Mise en page");
  assert.strictEqual(E.competence({ type: "format", attendu: { mfc: {} } }), "Mise en forme conditionnelle");
  assert.strictEqual(E.competence({ competence: "Perso", ref: "=SOMME(A1)" }), "Perso");
});
t("saisie d'une donnée (texte, nombre à virgule, pas de formule)", () => {
  const g = E.gridFromRows([["", ""]]);
  const taches = [{ id: "a", type: "saisie", cell: "A1", attendu: "Trépied" }, { id: "b", type: "saisie", cell: "B1", attendu: 24.9 }];
  assert.strictEqual(E.gradeAll(taches, { A1: " trépied ", B1: "24,9" }, g).total, 2);
  const r = E.gradeAll(taches, { A1: "Trepied", B1: "=24,9" }, g);
  assert.strictEqual(r.total, 0); assert.match(r.results[0].conseils[0], /accents/); assert.match(r.results[1].conseils[0], /pas une formule/);
  assert.strictEqual(E.gradeAll(taches, { A1: "Trépied", B1: "24,9 €" }, g).total, 1, "unité refusée");
  assert.strictEqual(E.gradeAll(taches, { A1: "Trépied", B1: "24.9" }, g).total, 1, "point décimal refusé");
  assert.strictEqual(E.competence(taches[0]), "Saisie des données");
});
t("Maj+F4 : références absolues et mixtes", () => {
  const b = (x, p) => E.basculerAbsolu(x, p);
  assert.deepStrictEqual(b("=B2*F1"), { texte: "=B2*$F$1", pos: 8 });
  assert.strictEqual(b("=B2*$F$1").texte, "=B2*F$1");
  assert.strictEqual(b("=B2*F$1").texte, "=B2*$F1");
  assert.strictEqual(b("=B2*$F1").texte, "=B2*F1");
  assert.strictEqual(b("=B2*F1", 2).texte, "=$B$2*F1", "référence sous le curseur");
  assert.strictEqual(b("=SOMME(B2:B5)", 9).texte, "=SOMME($B$2:$B$5)");
  assert.strictEqual(b('=A1&"B2"').texte, '=$A$1&"B2"', "texte entre guillemets ignoré");
  assert.strictEqual(b("=SOMME("), null);
  assert.strictEqual(b("=log10(A1)", 4), null, "nom de fonction ignoré");
});
console.log(n + " tests (avec contenus) réussis");
