// theorie-contenus.test.js — Contenus publics des modules théoriques (Matériel, Logiciels, Clavier, Traitement de texte).
// Chaque entraînement et chaque défi de carte est réussi par sa réponse parfaite (déduite des critères) et raté à vide ;
// les schémas et démonstrations visent des éléments qui existent ; aucun nom de marque dans les cartes et simulateurs ;
// aucune solution dans les énoncés publics des formatifs.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const E = require("../modules/theorie/js/moteur/theorie-engine.js");
const { reponsesParfaites, SOLUTIONS_PROGRAMMES, SOLUTIONS_RESEAUX } = require("./aide-theorie.js");
global.AstroPython = require("../modules/programmation/js/moteur/astro-python.js");
global.AstroReseau = require("../modules/reseau/js/moteur/astro-reseau.js");
if (!SOLUTIONS_RESEAUX) console.warn("(tests/.solutions-reseaux.json absent : activités « reseau » non vérifiées — lancer le générateur privé galaxie6)");
if (!SOLUTIONS_PROGRAMMES) console.warn("(tests/.solutions-programmes.json absent : activités « programme » non vérifiées — lancer le générateur privé galaxie4)");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }
const racine = path.join(__dirname, "..");
const MODULES = { materiel: "mat", logiciels: "log", clavier: "cla", "traitement-texte": "txt", presentations: "dia",
  "programmation/contenu/blocs": "blo", "programmation/contenu/python-editeur": "mpy", "programmation/contenu/python": "pyt", securite: "sec", reseau: "res" };
const dossier = (d) => d.includes("/") ? path.join(racine, "modules", d) : path.join(racine, "modules", d, "contenu");
const lire = (d, id) => JSON.parse(fs.readFileSync(path.join(dossier(d), id + ".json"), "utf8"));
const media = (d, f) => fs.readFileSync(path.join(dossier(d), f), "utf8");
const idsDe = (texte) => new Set([...texte.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
const selecteurExiste = (sel, texte) => sel.split(",").map((s) => s.trim()).every((s) => s.startsWith("#") ? idsDe(texte).has(s.slice(1)) : s.startsWith(".") ? texte.includes(s.slice(1)) : true);
// Marques et noms réels interdits (règle du professeur) ; les leçons du chapitre « familles de systèmes » sont l'exception.
const MARQUES = /\b(windows|macos|mac os|linux|android|ios|ipados|chromeos|apple|microsoft|google|intel|amd|nvidia|samsung|word|excel|powerpoint|chrome|firefox|edge|safari|photoshop|vlc|whatsapp|discord|youtube|steam|playstation|xbox|nintendo|usb\s*key)\b/i;
// Théorie seulement (décision du professeur) : vrais noms des systèmes, la touche du logo du système et les logiciels de traitement de texte connus.
const EXCEPTIONS_NOMS = new Set(["log-02-l1", "log-02-l2", "log-02-e1", "log-02-e3", "log-02-f1", "cla-04-l1", "txt-01-l1", "dia-01-l1", "blo-01-l1", "mpy-01-l1"]);

for (const [d, pre] of Object.entries(MODULES)) {
  const cat = lire(d, "catalogue");
  const etapes = cat.modules.flatMap((m) => m.etapes);
  t(`${d} : catalogue cohérent`, () => {
    assert.ok(etapes.length > 10);
    etapes.forEach((e) => assert.ok(e.id.startsWith(pre + "-"), e.id));
    assert.strictEqual(new Set(etapes.map((e) => e.id)).size, etapes.length, "identifiants uniques");
  });
  for (const e of etapes) {
    const fichier = path.join(dossier(d), e.id + ".json");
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
        if (ex.demo.type === "diaporama") { // boutons et méthodes visés par la démonstration : ils existent dans AstroDiapo
          const src = fs.readFileSync(path.join(racine, "modules/presentations/js/astrodiapo.js"), "utf8");
          const actions = new Set(["diapo", "onglet", "objet", "selectionner", "editer", "taper", "entree", "tab", "bouton"]);
          ex.demo.etapes.forEach((p) => {
            assert.ok(actions.has(p.action), e.id + " action " + p.action);
            const prefixe = /^(theme|trans|anim)-/.exec(p.valeur || "") && !src.includes(`cmd: "${p.valeur}"`); // boutons des galeries : « theme-<id> », « trans-<id> », « anim-<id> »
            if (p.action === "bouton" && prefixe) { const k = p.valeur.replace(/^[a-z]+-/, ""); assert.ok(src.includes(`${k}: {`) || src.includes(`["${k}"`), e.id + " bouton " + p.valeur); }
            else if (p.action === "bouton") assert.ok(src.includes(`"${p.valeur}"`) || src.includes(`cmd: "${p.valeur}"`) || src.includes(`"${p.valeur} `), e.id + " bouton " + p.valeur);
            if (p.methode) assert.ok(new RegExp("\\n  (async )?" + p.methode + "\\(").test(src), e.id + " méthode " + p.methode);
            if (p.action === "onglet") assert.ok(src.includes(`onglet("${p.valeur}"`), e.id + " onglet " + p.valeur);
          });
        }
      });
    }
    if (e.type === "entrainement") {
      t(`${e.id} : réponse parfaite = tous les points, vide = aucun`, () => {
        const verifiables = ex.taches.filter((x) => (x.type !== "programme" || SOLUTIONS_PROGRAMMES) && (x.type !== "reseau" || SOLUTIONS_RESEAUX));
        const r = E.gradeAll(verifiables, reponsesParfaites(verifiables, E, e.id), { detail: true });
        assert.strictEqual(r.score, r.max, JSON.stringify(r.details.filter((x) => !x.ok)));
        const v = E.gradeAll(ex.taches, {}, { detail: true });
        assert.ok(v.details.every((x) => !x.ok), "réussi à vide : " + JSON.stringify(v.details.filter((x) => x.ok)));
        assert.strictEqual(v.score, 0, "points à vide : " + JSON.stringify(v.details.filter((x) => x.score)));
        ex.taches.forEach((x) => { assert.ok(x.consigne, x.id); if (x.astuce) assert.ok(x.astuce.length < 400); });
      });
      t(`${e.id} : schémas et repères`, () => ex.taches.filter((x) => x.type === "etiqueter").forEach((x) => {
        assert.ok(fs.existsSync(path.join(dossier(d), x.schema)), x.schema);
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
vm.runInContext(fs.readFileSync(path.join(racine, "apps-script/noyau/Cartes.gs"), "utf8") + "\n" + fs.readFileSync(path.join(racine, "apps-script/theorie/CartesTheorie.gs"), "utf8") + "\n" + fs.readFileSync(path.join(racine, "apps-script/theorie/CartesClavierTexte.gs"), "utf8") + "\n" + fs.readFileSync(path.join(racine, "apps-script/theorie/CartesPresentations.gs"), "utf8") + "\n" + fs.readFileSync(path.join(racine, "apps-script/theorie/CartesGalaxie4.gs"), "utf8") + "\n" + fs.readFileSync(path.join(racine, "apps-script/theorie/CartesReseau.gs"), "utf8") + "\nthis.CARTES = CARTES; this.SERIES_CARTES = SERIES_CARTES; this.MODULES_TOUJOURS_OUVERTS = MODULES_TOUJOURS_OUVERTS;", ctx);
const APPS = Object.values(MODULES);
const cartes = ctx.CARTES.filter((c) => APPS.includes(c.app));
t("cartes : des séries de 6 (au moins 4 par module), une légendaire par série", () => {
  const RARETES_SERIE = ["commune", "commune", "peu-commune", "rare", "epique", "legendaire"], GALAXIE_4 = ["blo", "mpy", "pyt", "sec"];
  for (const a of APPS) {
    const n = cartes.filter((c) => c.app === a).length;
    assert.ok(n >= 24 && n % 6 === 0, `${a} : ${n} cartes`);
  }
  assert.strictEqual(new Set(cartes.map((c) => c.id)).size, cartes.length, "identifiants de cartes en double");
  ctx.SERIES_CARTES.filter((s) => APPS.includes(s.app)).forEach((s) => {
    const l = cartes.find((c) => c.id === s.legendaire);
    assert.ok(l && l.rarete === "legendaire" && l.serie === s.id, s.id);
    const raretes = cartes.filter((c) => c.serie === s.id).map((c) => c.rarete);
    assert.strictEqual(raretes.length, 6, s.id + " : 6 cartes par série");
    assert.strictEqual(raretes.filter((r) => r === "legendaire").length, 1, s.id + " : une seule légendaire");
    if (GALAXIE_4.includes(s.app)) assert.strictEqual(raretes.join(" "), RARETES_SERIE.join(" "), s.id);
    // La série s'ouvre quand l'élève entre dans son chapitre : ce chapitre doit exister dans le catalogue du module.
    const cat = lire(Object.keys(MODULES).find((d) => MODULES[d] === s.app), "catalogue");
    assert.ok(cat.modules.some((m) => m.id === s.module), `${s.id} → ${s.module} absent du catalogue`);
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
  for (const f of ["theorie/js/explorateur.js", "theorie/js/processus.js", "theorie/js/activites.js", "theorie/js/demo.js", "clavier/js/clavier-virtuel.js", "clavier/js/activites-clavier.js", "traitement-texte/js/astrotexte.js", "presentations/js/astrodiapo.js", "programmation/js/blocs.js", "programmation/js/atelier.js", "programmation/js/simulateur.js", "programmation/js/moteur/astro-python.js", "reseau/js/astroreseau.js", "reseau/js/moteur/astro-reseau.js"]) {
    const m = MARQUES.exec(fs.readFileSync(path.join(racine, "modules", f), "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, ""));
    assert.ok(!m, f + " : " + (m && m[0]));
  }
});

// Présentations : vérifications du modèle de diaporama
t("diaporama : contraste, puces, animations, garde", () => {
  assert.ok(E.contraste("#ffffff", "#000000") > 20 && E.contraste("#ffff00", "#ffffff") < 1.2);
  const run = (x, extra) => ({ x, p: "Helvète", z: 28, c: "#000000", ...(extra || {}) });
  const doc = { theme: "neutre", diapos: [{ disp: "titre-contenu", fond: "#ffffff", trans: "fondu", objets: [
    { t: "texte", role: "titre", x: 5, y: 5, l: 90, h: 16, paras: [{ runs: [run("Les volcans")] }] },
    { t: "texte", role: "contenu", x: 5, y: 24, l: 90, h: 68, paras: [{ puce: 1, niv: 0, runs: [run("Lave")] }, { puce: 1, niv: 1, runs: [run("Très chaude", { z: 24 })] }], anim: { e: "fondu", ordre: 1, decl: "clic" } },
    { t: "image", role: "libre", x: 70, y: 60, l: 20, h: 30, src: "soleil", anim: { e: "zoom", ordre: 0, decl: "clic" } }] }] };
  const v = (x) => E.verifierDiaporama(x, E.nettoyerDiaporama(doc));
  assert.ok(v({ type: "puce", titre: "volcans", texte: "Très chaude", niv: 1 }) && !v({ type: "puce", texte: "Lave", niv: 1 }));
  assert.ok(v({ type: "nbPuces", titre: "volcans", n: 2 }) && v({ type: "tailleMin", titre: "volcans", valeur: 24 }) && !v({ type: "tailleMin", titre: "volcans", valeur: 26 }));
  assert.ok(v({ type: "animation", src: "soleil", effet: "zoom" }) && v({ type: "animation", texte: "Lave", effet: "fondu" }) && !v({ type: "ordreAnim", premier: "Lave", second: "chaude" }));
  assert.ok(v({ type: "contraste", tous: true, min: 4.5 }) && v({ type: "transition", tous: true, valeur: "fondu" }) && v({ type: "dansDiapo", tous: true }));
  doc.diapos[0].fond = "#000000";
  assert.ok(!v({ type: "contraste", tous: true, min: 4.5 }));
  const t2 = { id: "d", type: "diaporama", points: 2, verifs: [{ type: "transition", tous: true, valeur: "zoom" }, { type: "titreDiapo", diapo: 0, texte: "Les volcans", garde: true }] };
  assert.strictEqual(E.gradeTask(t2, doc).score, 0);
  doc.diapos[0].trans = "zoom"; assert.strictEqual(E.gradeTask(t2, doc).score, 2);
  doc.diapos[0].objets[0].paras = [{ runs: [run("Autre")] }]; assert.strictEqual(E.gradeTask(t2, doc).ok, false);
  assert.strictEqual(E.gradeTask(t2, {}).message, "La présentation est vide.");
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
t("explorateur : corbeille de départ (restaurer, puis vider)", () => {
  const x = { id: "x", type: "explorateur", points: 4, depart: { "Documents/": "", "Téléchargements/": "" },
    corbeille: [{ nom: "rapport.odt", origine: "Documents/", contenu: "Rapport" }, { nom: "piege.exe", origine: "Téléchargements/", contenu: "@programme" }],
    verifs: [{ type: "existe", chemin: "Documents/rapport.odt" }, { type: "pasCorbeille", nom: "piege.exe" }, { type: "absent", chemin: "Téléchargements/piege.exe" }] };
  const jete = (nom, origine) => ({ nom, origine });
  const depart = { fichiers: x.depart, corbeille: [jete("rapport.odt", "Documents/"), jete("piege.exe", "Téléchargements/")] };
  assert.strictEqual(E.gradeTask(x, depart).score, 0, "rien fait : 0");
  assert.strictEqual(E.gradeTask(x, undefined).score, 0, "rien envoyé = état de départ, corbeille comprise");
  assert.strictEqual(E.gradeTask(x, { fichiers: x.depart, corbeille: [] }).score, 2, "vidée trop tôt : le rapport est perdu");
  assert.strictEqual(E.gradeTask(x, { fichiers: Object.assign({ "Documents/rapport.odt": "" }, x.depart), corbeille: [jete("piege.exe", "Téléchargements/")] }).score, 2, "restauré, corbeille pas vidée");
  assert.strictEqual(E.gradeTask(x, { fichiers: Object.assign({ "Documents/rapport.odt": "", "Téléchargements/piege.exe": "" }, x.depart), corbeille: [] }).score, 2, "le piège restauré aussi : pénalisé");
  const parfait = E.gradeTask(x, { fichiers: Object.assign({ "Documents/rapport.odt": "" }, x.depart), corbeille: [] });
  assert.ok(parfait.ok && parfait.score === 4, "restauré puis vidé : tout juste");
  assert.ok(E.gradeTask(x, reponsesParfaites([x], E, "x").x).ok, "la réponse parfaite des tests tient compte de la corbeille de départ");
  // Sans le champ « corbeille », rien ne change : la corbeille de départ est vide
  const y = { id: "y", type: "explorateur", points: 2, depart: { "Documents/": "", "Documents/a.txt": "a" }, verifs: [{ type: "corbeille", nom: "a.txt" }] };
  assert.strictEqual(E.gradeTask(y, undefined).score, 0);
  assert.ok(E.gradeTask(y, { fichiers: { "Documents/": "" }, corbeille: [jete("a.txt", "Documents/")] }).ok);
});
console.log(n + " tests contenus Matériel / Logiciels / Clavier / Texte / Présentations / galaxies des 4e et des 6e réussis");
