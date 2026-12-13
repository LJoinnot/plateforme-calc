// Tests du module CMD (Cmd.gs) : sauvegarde automatique de la partie AstroCMD dans le classeur.
const assert = require("assert");
const H = require("../tools/gas-harness.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }

const gas = H();
gas.run("initialiserClasseur");
const cfg = () => Object.fromEntries(gas.rows("Configuration").map((r) => [r[0], r[1]]));
const prof = cfg().CodeProfesseur;
const imp = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Dupont;Camille;3TID\nMartin;Léa;3TID" });
const [cam, lea] = imp.messages.map((m) => m.code);
const partie = (extra) => JSON.stringify(Object.assign({ fname: "Camille", lname: "Dupont", passHash: "plateforme", path: [], fs: { type: "dir", children: {} } }, extra || {}));

t("rien à charger au départ", () => {
  const r = gas.post({ action: "cmd.charger", code: cam });
  assert.ok(r.ok, JSON.stringify(r));
  assert.strictEqual(r.partie, null);
});

t("sauver puis charger (même élève, autre PC)", () => {
  const r = gas.post({ action: "cmd.sauver", code: cam, partie: partie({ coins: 42 }), le: 1000 });
  assert.ok(r.ok && r.enregistre, JSON.stringify(r));
  const c = gas.post({ action: "cmd.charger", code: cam });
  assert.strictEqual(JSON.parse(c.partie).coins, 42);
  assert.strictEqual(c.le, 1000);
  assert.strictEqual(gas.rows("CMD - Sauvegardes").length, 1);
});

t("une ligne par élève, mise à jour sur place", () => {
  gas.post({ action: "cmd.sauver", code: cam, partie: partie({ coins: 50 }), le: 2000 });
  gas.post({ action: "cmd.sauver", code: lea, partie: partie({ fname: "Léa", coins: 7 }), le: 1500 });
  assert.strictEqual(gas.rows("CMD - Sauvegardes").length, 2);
  assert.strictEqual(JSON.parse(gas.post({ action: "cmd.charger", code: cam }).partie).coins, 50);
  assert.strictEqual(JSON.parse(gas.post({ action: "cmd.charger", code: lea }).partie).coins, 7);
});

t("une sauvegarde plus ancienne n'écrase pas la plus récente", () => {
  const r = gas.post({ action: "cmd.sauver", code: cam, partie: partie({ coins: 1 }), le: 1500 });
  assert.ok(r.ok && !r.enregistre && r.plusRecente);
  assert.strictEqual(JSON.parse(gas.post({ action: "cmd.charger", code: cam }).partie).coins, 50);
});

t("grosse partie découpée en morceaux, morceaux qui ressemblent à des formules", () => {
  const notes = "=SOMME(A1)".padEnd(44995, "x") + "=1+1+" + "-".repeat(60000);
  const r = gas.post({ action: "cmd.sauver", code: cam, partie: partie({ notes }), le: 3000 });
  assert.ok(r.enregistre, JSON.stringify(r));
  const ligne = gas.rows("CMD - Sauvegardes").find((l) => l[0] === cam || String(l[0]).replace("-", "") === cam.replace("-", ""));
  ligne.slice(7).filter(Boolean).forEach((m) => assert.strictEqual(String(m)[0], "§"));
  assert.strictEqual(JSON.parse(gas.post({ action: "cmd.charger", code: cam }).partie).notes, notes);
});

t("refus : partie illisible ou trop grosse, sans session", () => {
  assert.ok(!gas.post({ action: "cmd.sauver", code: cam, partie: "{pas du json", le: 4000 }).ok);
  assert.ok(!gas.post({ action: "cmd.sauver", code: cam, partie: JSON.stringify({ a: 1 }), le: 4000 }).ok);
  assert.ok(!gas.post({ action: "cmd.sauver", code: cam, partie: partie({ notes: "x".repeat(400000) }), le: 4000 }).ok);
  assert.ok(!gas.post({ action: "cmd.charger", brut: true }).ok);
});

t("le professeur peut aussi sauvegarder sa partie", () => {
  const r = gas.post({ action: "cmd.sauver", code: prof, partie: partie({ fname: "Professeur" }), le: 10 });
  assert.ok(r.ok, JSON.stringify(r));
  assert.strictEqual(JSON.parse(gas.post({ action: "cmd.charger", code: prof }).partie).fname, "Professeur");
});

if (!process.exitCode) console.log(n + " tests CMD réussis");
