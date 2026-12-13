// Tests de l'Académie (Academie.gs) : cristaux, crédits, boutique, réglages, gains du CMD.
const assert = require("assert");
const H = require("../tools/gas-harness.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }

const gas = H();
gas.run("initialiserClasseur");
const cfg = () => Object.fromEntries(gas.rows("Configuration").map((r) => [r[0], r[1]]));
const prof = cfg().CodeProfesseur;
const imp = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Dupont;Camille;3TID\nMartin;Léa;3TID" });
const [cam, lea] = imp.messages.map((m) => m.code);
const C = gas.context;
const U = (code) => C.trouverUtilisateur(code);
const etat = (code) => gas.post({ action: "academie.etat", code });

t("profil vide au départ, articles gratuits possédés", () => {
  const e = etat(cam);
  assert.ok(e.ok, JSON.stringify(e));
  assert.strictEqual(e.cristaux, 0); assert.strictEqual(e.credits, 0); assert.strictEqual(e.grade, "Cadet");
  assert.ok(e.boutique.find((a) => a.id === "theme:auralis").possede);
  assert.ok(!e.boutique.find((a) => a.id === "theme:nebuleuse").visible);
});

t("une réussite rapporte une seule fois (cristal + crédits, bonus parfait)", () => {
  C.gainsReussite(U(cam), "calc-01-e1", "parfait");
  C.gainsReussite(U(cam), "calc-01-e1", "parfait");
  C.gainsReussite(U(cam), "calc-01-e2", "entrainement");
  const e = etat(cam);
  assert.strictEqual(e.cristaux, 2);
  assert.strictEqual(e.credits, 15 + 10 + 15);
  assert.strictEqual(gas.rows("Académie - Profils").length, 1);
});

t("boutique : verrouillé sans cristaux, refusé sans crédits, puis achat et équipement", () => {
  assert.ok(!gas.post({ action: "academie.acheter", code: cam, article: "theme:nebuleuse" }).ok); // 3 cristaux requis
  C.academieGagner(U(cam), [{ source: "shiny:x", bareme: "shiny" }]);
  let e = etat(cam);
  assert.strictEqual(e.cristaux, 3);
  assert.ok(e.boutique.find((a) => a.id === "theme:nebuleuse").visible);
  const r = gas.post({ action: "academie.acheter", code: cam, article: "theme:nebuleuse" });
  assert.ok(r.ok && r.achete === "theme:nebuleuse", JSON.stringify(r));
  assert.strictEqual(r.credits, 60 - 60);
  assert.strictEqual(r.reglages.theme, "nebuleuse");
  assert.ok(r.boutique.find((a) => a.id === "theme:nebuleuse").possede);
  const r2 = gas.post({ action: "academie.acheter", code: cam, article: "musique:lofi-lunaire" });
  assert.ok(!r2.ok && /cristaux/.test(r2.erreur));
});

t("réglages : seulement les articles possédés, valeurs contrôlées", () => {
  assert.ok(!gas.post({ action: "academie.reglages", code: lea, reglages: { theme: "nebuleuse" } }).ok);
  const r = gas.post({ action: "academie.reglages", code: lea, reglages: { theme: "classique", volume: "coupee", grille: "claire" } });
  assert.ok(r.ok, JSON.stringify(r));
  assert.deepStrictEqual(r.reglages, { theme: "classique", volume: "coupee", grille: "claire" });
  assert.ok(!gas.post({ action: "academie.reglages", code: lea, reglages: { volume: "fort" } }).ok);
  assert.ok(!gas.post({ action: "academie.reglages", code: lea, reglages: { theme: "inconnu" } }).ok);
});

t("CMD : cristaux ★ et étapes rapportent une fois, plafonnés", () => {
  const partie = (crystals, flags) => JSON.stringify({ fname: "Léa", lname: "Martin", passHash: "p", path: [], fs: { type: "dir", children: {} }, crystals, flags });
  let r = gas.post({ action: "cmd.sauver", code: lea, partie: partie(["c1", "c2"], { s3: true, s4: false }), le: 1 });
  assert.deepStrictEqual({ cristaux: r.academie.cristaux, credits: r.academie.credits }, { cristaux: 2, credits: 10 + 10 + 25 });
  r = gas.post({ action: "cmd.sauver", code: lea, partie: partie(["c1", "c2", "c3"], { s3: true }), le: 2 });
  assert.deepStrictEqual({ cristaux: r.academie.cristaux, credits: r.academie.credits }, { cristaux: 1, credits: 10 });
  r = gas.post({ action: "cmd.sauver", code: lea, partie: partie(Array.from({ length: 200 }, (_, i) => "z" + i), {}), le: 3 });
  assert.ok(etat(lea).cristaux <= 3 + 30);
});

t("série de cartes complète et défi shiny passent par l'Académie", () => {
  const avant = etat(lea).cristaux;
  C.academieGagner(U(lea), [{ source: "serie:calc-formules", bareme: "serie" }, { source: "serie:calc-formules", bareme: "serie" }]);
  assert.strictEqual(etat(lea).cristaux, avant + 3);
});

t("professeur : tout visible et possédé, aucun gain, réglages gardés", () => {
  const e = etat(prof);
  assert.ok(e.ok && e.prof);
  assert.ok(e.boutique.every((a) => a.visible && a.possede));
  C.academieGagner(U(prof), [{ source: "reussite:x", bareme: "reussite" }]);
  assert.ok(!gas.rows("Académie - Profils").some((l) => String(l[0]).replace("-", "") === String(prof).replace(/-/g, "")));
  const r = gas.post({ action: "academie.reglages", code: prof, reglages: { theme: "hologramme" } });
  assert.strictEqual(r.reglages.theme, "hologramme");
});

if (!process.exitCode) console.log(n + " tests Académie réussis");
