// Tests du jeton de session : le code personnel ne sert qu'à se connecter, une seule session par élève.
const assert = require("assert");
const H = require("../tools/gas-harness.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }
const gas = H();
gas.run("initialiserClasseur");
const prof = Object.fromEntries(gas.rows("Configuration").map(r => [r[0], r[1]])).CodeProfesseur;
const imp = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Dupont;Camille;3TID\nMartin;Léa;3TID" });
const cam = imp.messages[0].code;
let j1, id1;
t("connexion : jeton aléatoire et identifiant local sans le code", () => {
  const r = gas.brut({ action: "connexion", code: cam, poste: "pc-a" });
  assert.strictEqual(r.ok, true); assert.match(r.jeton, /^[A-Za-z0-9]{32,}$/);
  assert.match(r.idLocal, /^s-[a-z0-9]+$/); assert.ok(!r.idLocal.toUpperCase().includes(cam.replace("-", "")));
  j1 = r.jeton; id1 = r.idLocal;
  const r2 = gas.brut({ action: "connexion", code: cam, poste: "pc-b" });
  assert.notStrictEqual(r2.jeton, j1); assert.strictEqual(r2.idLocal, id1, "même élève, même identifiant local");
});
t("le code seul ne suffit plus pour agir", () => {
  const r = gas.brut({ action: "resultats", code: cam, poste: "pc-a" });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.session, "expiree");
});
t("une seule session : la connexion sur pc-b a coupé pc-a", () => {
  const r = gas.brut({ action: "resultats", jeton: j1, poste: "pc-a" });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.session, "remplacee"); assert.match(r.erreur, /autre ordinateur/);
});
t("jeton recopié sur un autre PC : refusé", () => {
  const j = gas.brut({ action: "connexion", code: cam, poste: "pc-a" }).jeton;
  assert.strictEqual(gas.brut({ action: "resultats", jeton: j, poste: "pc-a" }).ok, true);
  assert.strictEqual(gas.brut({ action: "resultats", jeton: j, poste: "pc-pirate" }).session, "expiree");
});
t("rafraîchir avec le jeton garde la même session", () => {
  const j = gas.brut({ action: "connexion", code: cam, poste: "pc-a" }).jeton;
  const r = gas.brut({ action: "connexion", jeton: j, poste: "pc-a" });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.prenom, "Camille"); assert.strictEqual(r.jeton, undefined);
  assert.strictEqual(gas.brut({ action: "resultats", jeton: j, poste: "pc-a" }).ok, true);
});
t("déconnexion : le jeton ne vaut plus rien", () => {
  const j = gas.brut({ action: "connexion", code: cam, poste: "pc-a" }).jeton;
  assert.strictEqual(gas.brut({ action: "deconnexion", jeton: j, poste: "pc-a" }).ok, true);
  assert.strictEqual(gas.brut({ action: "resultats", jeton: j, poste: "pc-a" }).session, "expiree");
});
t("cache de Google vidé avant 2 h : la session est retrouvée (audit P1-3)", () => {
  const j = gas.brut({ action: "connexion", code: cam, poste: "pc-a" }).jeton;
  Object.keys(gas.cache).forEach((k) => delete gas.cache[k]);
  assert.strictEqual(gas.brut({ action: "resultats", jeton: j, poste: "pc-a" }).ok, true);
  assert.ok(gas.cache["jt_" + j], "remise dans le cache");
  assert.strictEqual(gas.brut({ action: "resultats", jeton: j, poste: "pc-autre" }).session, "expiree", "toujours liée au PC");
});
t("cache vidé : une connexion ailleurs coupe quand même l'ancienne session", () => {
  const j1 = gas.brut({ action: "connexion", code: cam, poste: "pc-a" }).jeton;
  gas.brut({ action: "connexion", code: cam, poste: "pc-b" });
  Object.keys(gas.cache).forEach((k) => delete gas.cache[k]);
  assert.strictEqual(gas.brut({ action: "resultats", jeton: j1, poste: "pc-a" }).session, "remplacee");
});
t("session expirée (2 h sans activité) : reconnexion demandée", () => {
  const j = gas.brut({ action: "connexion", code: cam, poste: "pc-a" }).jeton;
  delete gas.cache["jt_" + j];
  const d = JSON.parse(gas.props["jt_" + j]); d.t = Date.now() - 2 * 3600e3 - 1000; gas.props["jt_" + j] = JSON.stringify(d);
  assert.strictEqual(gas.brut({ action: "resultats", jeton: j, poste: "pc-a" }).session, "expiree");
});
t("élève désactivé : sa session tombe", () => {
  const lea = imp.messages[1].code;
  const j = gas.brut({ action: "connexion", code: lea, poste: "pc-c" }).jeton;
  const l = gas.sheets["Élèves"].data.find(x => x[0] === lea); l[4] = "NON"; gas.run("oublierPartage", "Élèves");
  assert.strictEqual(gas.brut({ action: "resultats", jeton: j, poste: "pc-c" }).ok, false);
  l[4] = "OUI"; gas.run("oublierPartage", "Élèves");
});
t("enseignant : plusieurs sessions possibles (deux onglets, deux PC)", () => {
  const a = gas.brut({ action: "connexion", code: prof, poste: "pc-prof" }).jeton;
  const b = gas.brut({ action: "connexion", code: prof, poste: "pc-tableau" }).jeton;
  assert.strictEqual(gas.brut({ action: "admin.etat", jeton: a, poste: "pc-prof" }).ok, true);
  assert.strictEqual(gas.brut({ action: "admin.etat", jeton: b, poste: "pc-tableau" }).ok, true);
  const e = gas.brut({ action: "connexion", code: cam, poste: "pc-a" }).jeton;
  assert.strictEqual(gas.brut({ action: "admin.etat", jeton: e, poste: "pc-a" }).ok, false, "un élève n'accède pas au panneau");
});
t("signature ECDSA : vérification indépendante", () => {
  const cle = gas.clePour("X", "Y", "Z");
  const sig = gas.signer(cle, "abc é 😀");
  assert.strictEqual(gas.context.CryptoEpreuve.verifier(cle.x, cle.y, "abc é 😀", sig), true);
  assert.strictEqual(gas.context.CryptoEpreuve.verifier(cle.x, cle.y, "abc é 😀 ", sig), false);
  const autre = gas.clePour("X2", "Y", "Z");
  assert.strictEqual(gas.context.CryptoEpreuve.verifier(autre.x, autre.y, "abc é 😀", sig), false);
});
t("vérification de session toutes les minutes", () => {
  const j = gas.brut({ action: "connexion", code: cam, poste: "pc-v" }).jeton;
  assert.strictEqual(gas.brut({ action: "session", jeton: j, poste: "pc-v" }).ok, true);
  gas.brut({ action: "connexion", code: cam, poste: "pc-w" });
  assert.strictEqual(gas.brut({ action: "session", jeton: j, poste: "pc-v" }).session, "remplacee");
});
console.log(n + " tests session réussis");
