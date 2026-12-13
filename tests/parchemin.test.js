// Tests de l'easter egg final (Parchemin.gs) : scellé tant qu'il manque une seule carte shiny, texte jamais envoyé avant.
const assert = require("assert");
const H = require("../tools/gas-harness.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }

const gas = H();
gas.run("initialiserClasseur");
const cfg = () => Object.fromEntries(gas.rows("Configuration").map((r) => [r[0], r[1]]));
const prof = cfg().CodeProfesseur;
const C_norm = (code) => gas.context.trouverUtilisateur(code).code;
const imp = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Dupont;Camille;3TID\nMartin;Léa;3TID" });
const [cam, lea] = imp.messages.map((m) => C_norm(m.code));
const C = gas.context;
const U = (code) => C.trouverUtilisateur(code);
const etat = (code) => gas.post({ action: "parchemin.etat", code });

// Texte privé (comme importerParchemin le fait dans Apps Script)
C.PropertiesService.getScriptProperties().setProperty("parchemin_texte", JSON.stringify({ soliloque: ["Vers secret 1", "Vers secret 2"], adieu: ["Adieu secret"], magicien: { nom: "Shadowheart", titre: "Archmage" } }));

// Collection simulée : toutes les cartes du tableur, shiny ou non
const vraieCollection = C.collectionDe;
let toutShiny = {};
C.collectionDe = (code) => {
  if (!toutShiny[code]) return vraieCollection(code);
  const cartes = {};
  C.CARTES.forEach((c) => { cartes[c.id] = { n: 1, shiny: !(toutShiny[code] === "presque" && c.id === C.CARTES[0].id), le: new Date() }; });
  return { cartes, eclats: 0, depenses: 0 };
};
const partieCmd = (shiny) => JSON.stringify({ fs: { type: "dir", children: {} }, cards: Object.fromEntries(C.CMD_CARTES.map((id, i) => [id, { shiny: shiny || i > 0 }])), crystals: [], flags: {} });

t("scellé au départ : ni texte, ni règle révélée", () => {
  const r = etat(cam);
  assert.ok(r.ok, JSON.stringify(r));
  assert.strictEqual(r.debloque, false);
  assert.strictEqual(r.texte, undefined);
  assert.strictEqual(JSON.stringify(r).includes("secret"), false);
  assert.strictEqual(gas.post({ action: "academie.etat", code: cam }).parchemin, false);
});

t("tableur tout shiny mais une carte du CMD manquante : toujours scellé", () => {
  toutShiny[cam] = "oui";
  const s = gas.post({ action: "cmd.sauver", code: cam, partie: partieCmd(false), le: Date.now() });
  assert.ok(s.ok && s.enregistre, JSON.stringify(s));
  assert.strictEqual(etat(cam).debloque, false);
});

t("une carte du tableur pas shiny : toujours scellé", () => {
  toutShiny[lea] = "presque";
  gas.post({ action: "cmd.sauver", code: lea, partie: partieCmd(true), le: Date.now() });
  assert.strictEqual(etat(lea).debloque, false);
});

t("tout shiny partout : débloqué à la sauvegarde du CMD, texte envoyé", () => {
  const s = gas.post({ action: "cmd.sauver", code: cam, partie: partieCmd(true), le: Date.now() + 1000 });
  assert.ok(s.ok, JSON.stringify(s));
  assert.ok(C.parcheminDebloque(U(cam)));
  const r = etat(cam);
  assert.strictEqual(r.debloque, true);
  assert.deepStrictEqual(r.texte.soliloque, ["Vers secret 1", "Vers secret 2"]);
  assert.strictEqual(gas.post({ action: "academie.etat", code: cam }).parchemin, true);
});

t("une fois débloqué, il le reste", () => {
  toutShiny[cam] = null;
  assert.strictEqual(etat(cam).debloque, true);
});

t("Léa complète sa dernière carte : débloqué à la lecture de l'état", () => {
  toutShiny[lea] = "oui";
  assert.strictEqual(etat(lea).debloque, true);
});

t("le professeur voit toujours le parchemin (aperçu)", () => {
  const r = etat(prof);
  assert.ok(r.prof && r.debloque && r.texte.adieu.length === 1);
});

t("sans import, le serveur n'envoie qu'un texte d'exemple", () => {
  C.PropertiesService.getScriptProperties().deleteProperty("parchemin_texte");
  assert.ok(etat(prof).texte.soliloque[0].includes("pas encore importé"));
});

console.log(n + " tests parchemin réussis");
