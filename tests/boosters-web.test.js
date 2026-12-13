// Album du module HTML/CSS : cartes « web », défis corrigés par WebEngine, boosters propres à chaque module.
const assert = require("assert");
const H = require("../tools/gas-harness.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }

const gas = H();
gas.run("initialiserClasseur");
const cfg = () => Object.fromEntries(gas.rows("Configuration").map((r) => [r[0], r[1]]));
const prof = cfg().CodeProfesseur;
const imp = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Dupont;Camille;3TID\nMartin;Léa;3TID" });
const C = gas.context;
const [cam, lea] = imp.messages.map((m) => C.trouverUtilisateur(m.code).code);
const W = C.WebEngine;
const WEB = C.CARTES.filter((c) => c.app === "web");

// Une solution de référence par défi : on part du projet de départ et on le modifie.
const page = (titre, corps, css) => C.pageWeb_(titre, corps, css);
const SOLUTIONS = {
  "web-requete": (p) => ({ ...p, "contact.html": page("Contact", "  <h1>Contact</h1>") }),
  "web-url": (p) => ({ ...p, "index.html": p["index.html"].replace('href=""', 'href="agenda.html"') }),
  "web-dossiers": (p) => ({ ...p, "pages/infos.html": page("Infos", "  <h1>Infos</h1>") }),
  "web-index": (p) => ({ ...p, "index.html": p["accueil.html"] }),
  "web-extensions": (p) => ({ ...p, "style.css": "" }),
  "web-relatif": (p) => ({ ...p, "pages/agenda.html": p["pages/agenda.html"].replace('href="index.html"', 'href="../index.html"') }),
  "web-premier-site": () => ({ "index.html": page("1991", "  <h1>Bienvenue sur le Web</h1>") }),
  "web-balise": (p) => ({ "index.html": p["index.html"].replace("  Rendez-vous mardi", "  <p>Rendez-vous mardi</p>") }),
  "web-squelette": (p) => ({ "index.html": "<!DOCTYPE html>\n" + p["index.html"] }),
  "web-titres": () => ({ "index.html": page("Club", "  <h1>Club photo</h1>\n  <h2>Sorties</h2>\n  <h2>Matériel</h2>") }),
  "web-listes": () => ({ "index.html": page("Matériel", "  <h1>Matériel</h1>\n  <ul>\n    <li>Appareil</li>\n    <li>Trépied</li>\n    <li>Carte mémoire</li>\n  </ul>") }),
  "web-lien": () => ({ "index.html": page("Liens", "  <h1>Liens utiles</h1>\n  <a href=\"https://www.ecole.be\">École</a>") }),
  "web-image": (p) => ({ ...p, "index.html": page("Lecture", "  <h1>Lecture</h1>\n  <img src=\"images/livre.svg\" alt=\"Un livre\">") }),
  "web-imbrication": () => ({ "index.html": page("Club", "  <h1>Club photo</h1>\n  <p>L'inscription est <strong>gratuit</strong> pour tous.</p>") }),
  "web-18-balises": () => ({ "index.html": page("1991", "  <h1>Les premières balises</h1>\n  <p>Il y en avait 18.</p>") }),
  "web-tableau": (p) => ({ "index.html": p["index.html"].replace("  </table>", "    <tr><td>Mercredi</td><td>Théâtre</td></tr>\n  </table>") }),
  "web-th": (p) => ({ "index.html": p["index.html"].replace("<tr><td>Jour</td><td>Atelier</td></tr>", "<tr><th>Jour</th><th>Atelier</th></tr>") }),
  "web-div": () => ({ "index.html": page("Club", "  <div class=\"carte\">\n    <h2>Sortie</h2>\n    <p>Samedi au parc.</p>\n  </div>") }),
  "web-span": () => ({ "index.html": page("Club", "  <p>Rendez-vous à <span class=\"heure\">12 h 30</span> au local.</p>") }),
  "web-classe": (p) => ({ "index.html": p["index.html"].replace('<div class="carte"><h2>Annulation', '<div class="carte important"><h2>Annulation') }),
  "web-id": (p) => ({ "index.html": p["index.html"].replace("<nav>", "<nav id=\"menu\">") }),
  "web-sites-tableaux": (p) => ({ "index.html": p["index.html"].replace("<table>", "<table>\n    <caption>Horaire du club</caption>") }),
  "web-link": (p) => ({ ...p, "index.html": page("Club", "  <h1>Club photo</h1>", true) }),
  "web-regle": (p) => ({ ...p, "style.css": "h1 { color: red; }\n" }),
  "web-couleurs": (p) => ({ ...p, "style.css": "body { background-color: #fff8ec; }\n" }),
  "web-texte": (p) => ({ ...p, "style.css": "h1 { text-align: center; }\np { font-size: 18px; }\n" }),
  "web-bordure": (p) => ({ ...p, "style.css": ".carte { border: 2px solid gray; }\n" }),
  "web-marges": (p) => ({ ...p, "style.css": ".carte { border: 1px solid gray; padding: 10px; margin-bottom: 20px; }\n" }),
  "web-largeur": (p) => ({ ...p, "style.css": ".carte { border: 1px solid gray; width: 300px; }\n" }),
  "web-cascade": (p) => ({ ...p, "style.css": "p { color: gray; }\n.alerte { color: red; }\n" }),
  "web-css-1996": (p) => ({ "index.html": p["index.html"].replace(' style="color: navy"', ""), "style.css": "h1 { color: navy; }\n" }),
};

t("catalogue web : 4 séries, une légendaire chacune, aucun nom de marque", () => {
  const series = C.SERIES_CARTES.filter((s) => s.app === "web");
  assert.strictEqual(series.length, 4);
  series.forEach((s) => assert.strictEqual(C.carteParId(s.legendaire).rarete, "legendaire"));
  const MARQUES = /chrome|firefox|edge|safari|opera|google|microsoft|apple|mozilla|netscape|vs ?code|visual studio|notepad|dreamweaver|cern/i;
  WEB.forEach((c) => {
    assert.ok(!MARQUES.test(JSON.stringify([c.nom, c.theorie, c.defi.consigne, c.exemple])), "nom de marque : " + c.id);
    assert.ok(c.theorie.length < 260 && c.nom.length <= 32, "texte trop long : " + c.id);
    c.defi.taches.forEach((x) => assert.ok(x.consigne, "consigne manquante " + c.id));
  });
});

t("chaque défi web : raté au départ, réussi par sa solution de référence", () => {
  WEB.forEach((c) => {
    const sol = SOLUTIONS[c.id];
    assert.ok(sol, "solution manquante " + c.id);
    const depart = W.gradeAll(c.defi.taches, { projet: c.defi.projet });
    assert.ok(depart.score < depart.max, "défi " + c.id + " déjà réussi au départ");
    const fin = W.gradeAll(c.defi.taches, { projet: sol(JSON.parse(JSON.stringify(c.defi.projet))) });
    assert.strictEqual(fin.score, fin.max, "défi " + c.id + " : " + JSON.stringify(fin.details.filter((d) => !d.ok)));
  });
});

t("le navigateur reçoit le défi web sans les valeurs attendues", () => {
  const e = gas.post({ action: "boosters.etat", code: prof });
  const c = e.cartes.find((x) => x.id === "web-regle");
  assert.ok(c.defi.projet["index.html"]);
  assert.deepStrictEqual(Object.keys(c.defi.taches[0]).sort(), ["consigne", "id", "points"]);
  assert.strictEqual(JSON.stringify(c.defi).includes("\"red\""), false);
});

t("entraînement web réussi : booster qui ne contient QUE des cartes web", () => {
  const ex = C.WEB_ENTRAINEMENTS["web-06-e1"] ? "web-06-e1" : Object.keys(C.WEB_ENTRAINEMENTS)[0];
  const E = C.WEB_ENTRAINEMENTS[ex];
  // Projet de départ, puis réussi : on force la correction en remplaçant corrigerWeb pour ce test
  const vrai = C.corrigerWeb;
  C.corrigerWeb = () => ({ total: 1, max: 1, results: [] });
  const r = gas.post({ action: "entrainement.valider", code: cam, exId: ex, projet: E.projet || {}, idEnvoi: "w1" });
  C.corrigerWeb = vrai;
  assert.ok(r.reussi && r.gains.length >= 1, JSON.stringify(r));
  const e = gas.post({ action: "boosters.etat", code: cam });
  const b = e.boosters.find((x) => x.app === "web");
  assert.ok(b, JSON.stringify(e.boosters));
  const o = gas.post({ action: "boosters.ouvrir", code: cam, idBooster: b.id });
  assert.ok(o.ouvert.cartes.length >= 5);
  o.ouvert.cartes.forEach((c) => assert.strictEqual(c.app, "web", c.id));
});

t("booster du tableur : jamais de carte web", () => {
  for (let i = 0; i < 30; i++) {
    C.tirerBooster(lea, "entrainement", C.cfgBoosters(), null, "calc").forEach((c) => assert.strictEqual(C.carteParId(c.id).app, "calc"));
    C.tirerBooster(lea, "entrainement", C.cfgBoosters(), null, "web").forEach((c) => assert.strictEqual(C.carteParId(c.id).app, "web"));
  }
  assert.strictEqual(C.appDuBooster("calc-01-e1"), "calc");
  assert.strictEqual(C.appDuBooster("web-03-e2"), "web");
  assert.strictEqual(C.appDuBooster("serie:web-css"), "web");
  assert.strictEqual(C.appDuBooster("bonus3j:web:2026-12-13"), "web");
});

t("défi de carte web réussi : la carte devient shiny ; raté : rien", () => {
  const col = gas.post({ action: "boosters.etat", code: cam }).collection;
  const id = Object.keys(col).find((k) => C.carteParId(k).app === "web" && !col[k].shiny);
  const c = C.carteParId(id);
  const rate = gas.post({ action: "carte.defi", code: cam, carteId: id, projet: c.defi.projet });
  assert.strictEqual(rate.valide, false);
  assert.ok(rate.resultats.some((x) => !x.ok && x.message));
  const ok = gas.post({ action: "carte.defi", code: cam, carteId: id, projet: SOLUTIONS[id](JSON.parse(JSON.stringify(c.defi.projet))) });
  assert.strictEqual(ok.valide, true, JSON.stringify(ok));
  assert.strictEqual(ok.shiny, true);
  assert.strictEqual(ok.album.collection[id].shiny, true);
});

t("le parchemin compte aussi l'album HTML/CSS", () => {
  const albums = C.albumsParchemin(cam);
  const web = albums.find((a) => a.id === "web");
  assert.ok(web && web.total === WEB.length, JSON.stringify(albums));
});

console.log(n + " tests boosters web réussis");
