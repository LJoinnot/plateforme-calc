// theorie-contenus.test.js — Contenus publics des modules théoriques (Matériel, Logiciels, Clavier, Traitement de texte).
// Chaque entraînement et chaque défi de carte est réussi par sa réponse parfaite (déduite des critères) et raté à vide ;
// les schémas et démonstrations visent des éléments qui existent ; aucun nom de marque dans les cartes et simulateurs ;
// aucune solution dans les énoncés publics des formatifs.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const E = require("../modules/theorie/js/moteur/theorie-engine.js");
const { reponsesParfaites } = require("./aide-theorie.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }
const racine = path.join(__dirname, "..");
const MODULES = { materiel: "mat", logiciels: "log", clavier: "cla", "traitement-texte": "txt" };
const lire = (d, id) => JSON.parse(fs.readFileSync(path.join(racine, "modules", d, "contenu", id + ".json"), "utf8"));
const media = (d, f) => fs.readFileSync(path.join(racine, "modules", d, "contenu", f), "utf8");
const idsDe = (texte) => new Set([...texte.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
const selecteurExiste = (sel, texte) => sel.split(",").map((s) => s.trim()).every((s) => s.startsWith("#") ? idsDe(texte).has(s.slice(1)) : s.startsWith(".") ? texte.includes(s.slice(1)) : true);
// Marques et noms réels interdits (règle du professeur) ; les leçons du chapitre « familles de systèmes » sont l'exception.
const MARQUES = /\b(windows|macos|mac os|linux|android|ios|ipados|chromeos|apple|microsoft|google|intel|amd|nvidia|samsung|word|excel|powerpoint|chrome|firefox|edge|safari|photoshop|vlc|whatsapp|discord|youtube|steam|playstation|xbox|nintendo|usb\s*key)\b/i;
// Théorie seulement (décision du professeur) : vrais noms des systèmes, la touche du logo du système et les logiciels de traitement de texte connus.
const EXCEPTIONS_NOMS = new Set(["log-02-l1", "log-02-l2", "log-02-e1", "log-02-e3", "log-02-f1", "cla-04-l1", "txt-01-l1"]);

for (const [d, pre] of Object.entries(MODULES)) {
  const cat = lire(d, "catalogue");
  const etapes = cat.modules.flatMap((m) => m.etapes);
  t(`${d} : catalogue cohérent`, () => {
    assert.ok(etapes.length > 10);
    etapes.forEach((e) => assert.ok(e.id.startsWith(pre + "-"), e.id));
    assert.strictEqual(new Set(etapes.map((e) => e.id)).size, etapes.length, "identifiants uniques");
  });
  for (const e of etapes) {
    const fichier = path.join(racine, "modules", d, "contenu", e.id + ".json");
    if (e.type === "sommatif") { t(`${e.id} : sommatif absent du dépôt`, () => assert.ok(!fs.existsSync(fichier))); continue; }
    t(`${e.id} : fichier présent`, () => assert.ok(fs.existsSync(fichier), fichier));
    if (!fs.existsSync(fichier)) continue;
    const ex = lire(d, e.id);
    const texte = JSON.stringify(ex);
    if (!EXCEPTIONS_NOMS.has(e.id)) t(`${e.id} : aucun nom de marque`, () => { const m = MARQUES.exec(texte.replace(/<[^>]+>/g, " ")); assert.ok(!m, m && m[0]); });
    if (e.type === "lecon") {
      t(`${e.id} : leçon et démonstration`, () => {
        assert.ok(ex.titre && ex.sections.length >= 3);
        if (!ex.demo) return;
        if (ex.demo.type === "schema") {
          let svg = media(d, ex.demo.fichier); // une étape peut changer de schéma (« fichier »)
          ex.demo.etapes.forEach((p) => {
            if (p.fichier) svg = media(d, p.fichier);
            [...(p.allumer || []), ...(p.montrer || []), ...(p.cacher || [])].forEach((s) => assert.ok(selecteurExiste(s, svg), e.id + " " + s));
          });
        }
        if (ex.demo.type === "processus") ex.demo.etapes.forEach((p) => p.id && assert.ok(ex.demo.processus.some((x) => x.id === p.id), p.id));
        if (ex.demo.type === "explorateur") assert.ok(Object.keys(ex.demo.depart).length);
      });
    }
    if (e.type === "entrainement") {
      t(`${e.id} : réponse parfaite = tous les points, vide = aucun`, () => {
        const r = E.gradeAll(ex.taches, reponsesParfaites(ex.taches, E), { detail: true });
        assert.strictEqual(r.score, r.max, JSON.stringify(r.details.filter((x) => !x.ok)));
        const v = E.gradeAll(ex.taches, {}, { detail: true });
        assert.ok(v.details.every((x) => !x.ok), "réussi à vide : " + JSON.stringify(v.details.filter((x) => x.ok)));
        assert.strictEqual(v.score, 0, "points à vide : " + JSON.stringify(v.details.filter((x) => x.score)));
        ex.taches.forEach((x) => { assert.ok(x.consigne, x.id); if (x.astuce) assert.ok(x.astuce.length < 400); });
      });
      t(`${e.id} : schémas et repères`, () => ex.taches.filter((x) => x.type === "etiqueter").forEach((x) => {
        assert.ok(fs.existsSync(path.join(racine, "modules", d, "contenu", x.schema)), x.schema);
        assert.strictEqual(x.solution.length, x.zones.length);
        x.zones.forEach((z) => assert.ok(z.x >= 0 && z.x <= 100 && z.y >= 0 && z.y <= 100));
        assert.strictEqual(new Set(x.solution).size, x.solution.length, "une étiquette par repère");
      }));
    }
    if (e.type === "formatif") {
      t(`${e.id} : énoncé public sans solution`, () => {
        assert.strictEqual(ex.type, "formatif");
        for (const champ of E.champsSolution()) assert.ok(!texte.includes(`"${champ}":`), champ);
      });
    }
  }
}

// ---------------------------------------------------------------------------- Cartes
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(racine, "apps-script/noyau/Cartes.gs"), "utf8") + "\n" + fs.readFileSync(path.join(racine, "apps-script/theorie/CartesTheorie.gs"), "utf8") + "\n" + fs.readFileSync(path.join(racine, "apps-script/theorie/CartesClavierTexte.gs"), "utf8") + "\nthis.CARTES = CARTES; this.SERIES_CARTES = SERIES_CARTES; this.MODULES_TOUJOURS_OUVERTS = MODULES_TOUJOURS_OUVERTS;", ctx);
const APPS = Object.values(MODULES);
const cartes = ctx.CARTES.filter((c) => APPS.includes(c.app));
t("cartes : 24 par module, une légendaire par série", () => {
  for (const a of APPS) assert.strictEqual(cartes.filter((c) => c.app === a).length, 24, a);
  ctx.SERIES_CARTES.filter((s) => APPS.includes(s.app)).forEach((s) => {
    const l = cartes.find((c) => c.id === s.legendaire);
    assert.ok(l && l.rarete === "legendaire" && l.serie === s.id, s.id);
  });
  for (const a of APPS) assert.ok(ctx.MODULES_TOUJOURS_OUVERTS.includes(a + "-01"), a);
});
for (const c of cartes) {
  t(`carte ${c.id} : défi réussi par sa réponse parfaite, raté à vide`, () => {
    const r = E.gradeAll(c.defi.taches, reponsesParfaites(c.defi.taches, E));
    assert.strictEqual(r.score, r.max, JSON.stringify(r.details));
    assert.ok(E.gradeAll(c.defi.taches, {}).details.every((x) => !x.ok));
  });
  t(`carte ${c.id} : sans marque, texte court, exemple valide`, () => {
    const m = MARQUES.exec(JSON.stringify(c)); assert.ok(!m, m && m[0]);
    assert.ok(c.theorie.length <= 320, c.theorie.length + " caractères");
    if (c.exemple && c.exemple.schema) {
      const f = path.join(racine, c.exemple.schema); assert.ok(fs.existsSync(f), f);
      if (c.exemple.allumer) assert.ok(selecteurExiste(c.exemple.allumer, fs.readFileSync(f, "utf8")), c.exemple.allumer);
    }
  });
}
// Simulateurs : aucun nom réel
t("simulateurs sans marque", () => {
  for (const f of ["theorie/js/explorateur.js", "theorie/js/processus.js", "theorie/js/activites.js", "theorie/js/demo.js", "clavier/js/clavier-virtuel.js", "clavier/js/activites-clavier.js", "traitement-texte/js/astrotexte.js"]) {
    const m = MARQUES.exec(fs.readFileSync(path.join(racine, "modules", f), "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, ""));
    assert.ok(!m, f + " : " + (m && m[0]));
  }
});

// Simulateurs : crédit partiel seulement pour les actions faites ; enfreindre une consigne « ne pas… » coûte la moitié
t("crédit partiel des simulateurs", () => {
  const p = { id: "p", type: "processus", points: 4, processus: [], verifs: [{ type: "ferme", id: "a" }, { type: "ferme", id: "b" }, { type: "garde", id: "c" }, { type: "garde", id: "d" }] };
  assert.strictEqual(E.gradeTask(p, { fermes: [] }).score, 0);
  assert.strictEqual(E.gradeTask(p, { fermes: ["a"] }).score, 2);
  assert.strictEqual(E.gradeTask(p, { fermes: ["a", "c"] }).score, 1);
  assert.strictEqual(E.gradeTask(p, { fermes: ["a", "b", "c", "d"] }).score, 2);
  assert.strictEqual(E.gradeTask(p, { fermes: ["a", "b"] }).score, 4);
  const k = { id: "k", type: "configurateur", points: 2, categories: [{ id: "x", options: [{ id: "x1", prix: 10, go: 8 }, { id: "x2", prix: 50, go: 16 }] }],
    verifs: [{ type: "complet" }, { type: "min", categorie: "x", attr: "go", valeur: 16 }, { type: "max", attr: "prix", valeur: 20 }] };
  assert.strictEqual(E.gradeTask(k, {}).score, 0);
  assert.strictEqual(E.gradeTask(k, { x: "x1" }).score, 1);
});
console.log(n + " tests contenus Matériel / Logiciels / Clavier / Texte réussis");
