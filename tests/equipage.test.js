// Tests de l'équipage de classe (Equipage.gs) : énergie, plafond du jour, étapes, mission, 80 %, météores.
const assert = require("assert");
const H = require("../tools/gas-harness.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }

const gas = H();
gas.run("initialiserClasseur");
const cfg = () => Object.fromEntries(gas.rows("Configuration").map((r) => [r[0], r[1]]));
const prof = cfg().CodeProfesseur;
const imp = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Dupont;Camille;3TID\nMartin;Léa;3TID\nNoël;Sam;3TID\nPetit;Zoé;3TID\nRoux;Max;3TID\nAdam;Inès;4INF" });
const codes = imp.messages.map((m) => m.code);
const [cam, lea, sam, zoe, max, ines] = codes;
const C = gas.context;
const U = (code) => C.trouverUtilisateur(code);
const etat = (code, extra) => gas.post(Object.assign({ action: "equipage.etat", code }, extra || {}));
const academie = (code) => gas.post({ action: "academie.etat", code });

t("vaisseau vide au départ, effectif de la classe", () => {
  const e = etat(cam);
  assert.ok(e.ok, JSON.stringify(e));
  assert.strictEqual(e.vaisseau.classe, "3TID");
  assert.strictEqual(e.vaisseau.effectif, 5);
  assert.strictEqual(e.vaisseau.energie, 0);
  assert.strictEqual(e.vaisseau.etape, 0);
  assert.strictEqual(e.vaisseau.equipage.objectif, 4); // 80 % de 5
});

t("une réussite apporte de l'énergie au vaisseau de la classe (une seule fois)", () => {
  C.gainsReussite(U(cam), "calc-01-e1", "entrainement");
  C.gainsReussite(U(cam), "calc-01-e1", "entrainement");
  const v = etat(cam).vaisseau;
  assert.strictEqual(v.energie, 10);
  assert.strictEqual(v.energieJour, 10);
  assert.strictEqual(etat(ines).vaisseau.energie, 0, "l'autre classe n'est pas touchée");
  assert.ok(v.journal[0].texte.includes("Camille D."), JSON.stringify(v.journal));
});

t("plafond d'énergie par élève et par jour", () => {
  ["calc-01-e2", "calc-01-e3", "calc-01-e4", "calc-01-e5"].forEach((x) => C.gainsReussite(U(cam), x, "entrainement"));
  const v = etat(cam).vaisseau;
  assert.strictEqual(v.energieJour, 30);
  assert.strictEqual(v.energie, 30);
  // Les crédits de l'Académie, eux, ne sont pas plafonnés
  assert.strictEqual(academie(cam).credits, 5 * 15);
});

t("étape franchie : notée au journal de bord", () => {
  // seuil de la coque = 15 × 5 élèves = 75
  [lea, sam, zoe].forEach((c, i) => ["a", "b", "c"].forEach((x) => C.gainsReussite(U(c), "calc-0" + (i + 1) + "-" + x, "entrainement")));
  const v = etat(cam).vaisseau;
  assert.strictEqual(v.energie, 120);
  assert.strictEqual(v.etape, 1);
  assert.ok(v.journal.some((j) => j.texte.includes("Coque réparée")));
  assert.strictEqual(gas.rows("Équipage - Vaisseaux")[0][2], "Coque réparée");
});

t("équipage au complet (80 %) : un cristal pour ceux qui ont aidé, une seule fois", () => {
  const avant = academie(lea).cristaux;
  let v = etat(lea).vaisseau;
  assert.strictEqual(v.equipage.aides, 4);
  assert.strictEqual(v.equipage.moi, true);
  assert.strictEqual(academie(lea).cristaux, avant + 1);
  etat(lea);
  assert.strictEqual(academie(lea).cristaux, avant + 1);
  // Max n'a pas aidé : rien pour lui
  v = etat(max).vaisseau;
  assert.strictEqual(v.equipage.moi, false);
  assert.strictEqual(academie(max).cristaux, 0);
});

t("mission de la semaine : objectif proportionnel et progression", () => {
  const m = etat(cam).vaisseau.mission;
  assert.ok(m.objectif >= 1 && m.texte.includes(String(m.objectif)), JSON.stringify(m));
  assert.ok(m.valeur <= m.objectif);
});

t("pluie de météores : réservée au prof, énergie et plafond doublés", () => {
  assert.ok(!gas.post({ action: "admin.equipage.meteores", code: cam, classe: "3TID", minutes: 15 }).ok);
  assert.ok(!gas.post({ action: "admin.equipage.meteores", code: prof, classe: "3TID", minutes: 200 }).ok);
  const r = gas.post({ action: "admin.equipage.meteores", code: prof, classe: "3TID", minutes: 15 });
  assert.ok(r.ok, JSON.stringify(r));
  const avant = etat(max).vaisseau.energie;
  C.gainsReussite(U(max), "calc-02-e1", "entrainement");
  const v = etat(max).vaisseau;
  assert.ok(v.meteores);
  assert.strictEqual(v.energie, avant + 20);
  assert.strictEqual(v.energieJourMax, 60);
  assert.ok(!etat(ines).vaisseau.meteores, "seulement la classe choisie");
});

t("le prof choisit la classe, sans gain ni énergie", () => {
  const e = etat(prof, { classe: "4INF" });
  assert.ok(e.prof);
  assert.deepStrictEqual(e.classes, ["3TID", "4INF"]);
  assert.strictEqual(e.vaisseau.classe, "4INF");
  assert.strictEqual(C.academieGagner(U(prof), [{ source: "x", bareme: "reussite" }]).cristaux, 0);
});

t("gains du CMD : énergie aussi (cristaux ★)", () => {
  const avant = etat(ines).vaisseau.energie;
  C.academieGainsCmd(U(ines), { crystals: ["c1", "c2"], flags: {} });
  assert.strictEqual(etat(ines).vaisseau.energie, avant + 6);
});

console.log(n + " tests équipage réussis");
