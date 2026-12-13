// Tests des contenus du module HTML et CSS : chaque entraînement échoue au départ, et une solution de référence
// (écrite ici, comme le ferait un élève) obtient tous les points. Chaque leçon a une démonstration valide.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const W = require("../modules/html-css/js/moteur/web-engine.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.message); process.exitCode = 1; } }
const dir = path.join(__dirname, "..", "modules", "html-css", "contenu");
const lire = (id) => JSON.parse(fs.readFileSync(path.join(dir, id + ".json"), "utf8"));
const cat = JSON.parse(fs.readFileSync(path.join(dir, "catalogue.json"), "utf8"));
const etapes = cat.modules.flatMap((m) => m.etapes);

const PAGE = (titre, corps, css = "style.css") => `<!DOCTYPE html>\n<html lang="fr">\n<head>\n  <meta charset="UTF-8">\n  <title>${titre}</title>\n${css ? `  <link rel="stylesheet" href="${css}">\n` : ""}</head>\n<body>\n${corps}\n</body>\n</html>\n`;
const CLUB = (ex) => ex.projet["index.html"];
// Solutions : fonction (projet de départ) → projet complet
const SOLUTIONS = {
  "web-01-e1": (p) => ({ ...p, "css/style.css": "", "pages/agenda.html": "", "pages/membres.html": "" }),
  "web-01-e2": (p) => ({ ...p,
    "index.html": p["index.html"].replace('src="Images/', 'src="images/').replace('href="agenda.html"', 'href="pages/agenda.html"').replace('href="style.css"', 'href="css/style.css"'),
    "pages/agenda.html": p["pages/agenda.html"].replace('href="css/style.css"', 'href="../css/style.css"').replace('src="images/', 'src="../images/').replace('href="index.html"', 'href="../index.html"') }),
  "web-02-e1": () => ({ "index.html": PAGE("Club de lecture", "  <h1>Bienvenue au club de lecture</h1>\n  <p>On lit <strong>chaque mardi</strong>.</p>\n  <p>Viens nous rejoindre.</p>", null) }),
  "web-02-e2": () => ({ "index.html": PAGE("Recette des crêpes", "  <h1>Recette des crêpes</h1>\n  <p>Pour <strong>4 personnes</strong></p>\n  <h2>Ingrédients</h2>\n  <p>250 g de farine, 4 œufs, un demi-litre de lait.</p>\n  <p>Bon <em>appétit</em> !</p>", null) }),
  "web-03-e1": (p) => ({ ...p, "index.html": p["index.html"].replace("</h1>\n", '</h1>\n  <ul>\n    <li><a href="index.html">Accueil</a></li>\n    <li><a href="pages/agenda.html">Agenda</a></li>\n    <li><a href="pages/membres.html">Membres</a></li>\n  </ul>\n') }),
  "web-03-e2": (p) => ({ ...p, "index.html": p["index.html"].replace("</h1>\n", '</h1>\n  <img src="images/chat.svg" alt="Un chat roux" width="200">\n  <ol>\n    <li>Curieux</li>\n    <li>Calme</li>\n    <li>Gourmand</li>\n  </ol>\n  <p><a href="https://www.exemple.org">En savoir plus</a></p>\n') }),
  "web-04-e1": (p) => ({ ...p, "index.html": p["index.html"].replace("</h1>\n", "</h1>\n  <table>\n    <caption>Palmarès 2026</caption>\n    <tr><th>Place</th><th>Élève</th><th>Livres lus</th></tr>\n    <tr><td>1</td><td>Alex</td><td>12</td></tr>\n    <tr><td>2</td><td>Sam</td><td>10</td></tr>\n    <tr><td>3</td><td>Noa</td><td>9</td></tr>\n  </table>\n") }),
  "web-05-e1": (p) => ({ ...p, "index.html": PAGE("Club de lecture", '  <header>\n    <h1>Club de lecture</h1>\n  </header>\n  <main>\n    <div class="carte">\n      <h2>Le livre du mois</h2>\n      <p>Un roman d\'aventure.</p>\n    </div>\n    <div class="carte">\n      <h2>Prochaine séance</h2>\n      <p>Mardi à 12 h 30.</p>\n    </div>\n  </main>\n  <footer id="contact">Bibliothèque de l\'école</footer>') }),
  "web-06-e1": (p) => ({ ...p, "style.css": "body {\n  background-color: #fff8ec;\n  font-family: Arial, sans-serif;\n}\nh1 {\n  color: navy;\n  text-align: center;\n}\nh2 {\n  font-size: 22px;\n}\n#menu a {\n  text-decoration: none;\n}\n" }),
  "web-06-e2": (p) => ({ ...p, "style.css": p["style.css"] + ".carte {\n  background-color: white;\n}\n.important {\n  background-color: lightyellow;\n}\n#menu {\n  background-color: #1f6f3f;\n}\n.note {\n  font-weight: bold;\n}\nfooter {\n  color: gray;\n}\n" }),
  "web-07-e1": (p) => ({ ...p, "style.css": p["style.css"] + "table, th, td {\n  border: 1px solid gray;\n}\ntable {\n  border-collapse: collapse;\n}\nth, td {\n  padding: 6px;\n}\nth {\n  background-color: lightgray;\n}\n" }),
  "web-07-e2": (p) => ({ ...p, "style.css": p["style.css"] + ".carte {\n  width: 300px;\n  border: 2px solid orange;\n  border-radius: 8px;\n  padding: 10px;\n  margin: 0 0 20px 0;\n}\n#menu {\n  border-bottom: 2px solid navy;\n}\n" }),
};

etapes.forEach((e) => {
  if (e.type === "sommatif") return; // énoncé privé, envoyé à l'ouverture : tests/web-serveur.test.js
  const ex = lire(e.id);
  if (e.type === "lecon") {
    t(`${e.id} : leçon complète`, () => {
      assert.ok(ex.titre && ex.sections.length >= 2 && ex.demo && ex.demo.etapes.length >= 3);
      ex.demo.etapes.forEach((p) => assert.ok(p.texte, "chaque étape de démo a une légende"));
    });
    if (ex.demo.type === "editeur") t(`${e.id} : la démo se termine sans erreur`, () => {
      // Rejoue la démo sur le projet (insertion des morceaux tapés), puis aucun problème de gravité « erreur »
      const projet = { ...ex.demo.projet };
      ex.demo.etapes.forEach((p) => {
        if (p.action === "creer") { projet[p.chemin] = ""; return; }
        if (p.action !== "taper") return;
        const doc = projet[p.fichier] || "";
        let pos = doc.length;
        if (p.apres != null) { const k = doc.indexOf(p.apres); assert.ok(k >= 0, `repère « ${p.apres} » introuvable`); pos = k + p.apres.length; }
        else if (p.avant != null) { const k = doc.indexOf(p.avant); assert.ok(k >= 0, `repère « ${p.avant} » introuvable`); pos = k; }
        projet[p.fichier] = doc.slice(0, pos) + p.code + doc.slice(pos);
      });
      Object.keys(projet).filter((c) => c.endsWith("/")).forEach((c) => delete projet[c]);
      const err = W.diagnose({ projet }).filter((x) => x.gravite === "erreur");
      assert.deepStrictEqual(err, []);
    });
    return;
  }
  t(`${e.id} : énoncé et tâches`, () => {
    assert.ok(ex.titre && ex.projet && ex.taches.length >= 3);
    const ids = new Set(); ex.taches.forEach((x) => { assert.ok(x.consigne, x.id + " sans consigne"); assert.ok(!ids.has(x.id)); ids.add(x.id); });
  });
  // Formatifs : critères privés (jamais dans le dépôt), corrigés par le serveur → tests/web-serveur.test.js
  if (e.type === "formatif") { t(`${e.id} : énoncé public sans critères`, () => ex.taches.forEach((x) => assert.ok(!x.type && !x.selecteur, x.id))); return; }
  t(`${e.id} : le projet de départ n'a pas tous les points`, () => { const r = W.gradeAll(ex.taches, { projet: ex.projet }); assert.ok(r.score < r.max); });
  t(`${e.id} : la solution de référence a tous les points`, () => {
    assert.ok(SOLUTIONS[e.id], "solution de référence manquante");
    const r = W.gradeAll(ex.taches, { projet: SOLUTIONS[e.id](ex.projet) });
    assert.deepStrictEqual(r.details.filter((d) => !d.ok).map((d) => d.id + " : " + d.message), []);
  });
  t(`${e.id} : les médias existent`, () => Object.values(ex.medias || {}).forEach((m) => assert.ok(fs.existsSync(path.join(__dirname, "..", m)), m)));
});
console.log(n + " tests contenus HTML/CSS réussis");
