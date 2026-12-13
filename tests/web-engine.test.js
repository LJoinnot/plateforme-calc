// Tests du moteur HTML/CSS (module HTML et CSS) : analyse, erreurs en français, sélecteurs, cascade, correction.
const assert = require("assert");
const W = require("../modules/html-css/js/moteur/web-engine.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }

const PAGE = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Ma page</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header><h1 class="titre">Bienvenue</h1></header>
  <nav><ul><li><a href="#a">Accueil</a></li><li><a href="contact.html">Contact</a></li></ul></nav>
  <main>
    <p id="intro">Bonjour <strong>tout le monde</strong></p>
    <img src="chat.jpg" alt="Un chat">
    <p class="note important" style="color: green">Note</p>
  </main>
</body>
</html>`;
const CSS = `body { font-family: Arial, sans-serif; color: #333; }
h1 { color: navy; text-align: center; }
.titre { font-size: 32px; }
#intro { margin: 10px 20px; }
nav a { color: red; text-decoration: none; }
nav a:hover { color: orange; }
.note { color: blue; border: 2px solid black; }
p.important { font-weight: bold; }`;
const F = { html: PAGE, css: CSS };

t("HTML correct : aucune erreur", () => { const r = W.parseHTML(PAGE); assert.deepStrictEqual(r.erreurs, []); assert.ok(r.document.doctype); });
t("CSS correct : aucune erreur", () => { assert.deepStrictEqual(W.parseCSS(CSS).erreurs, []); });
t("balise non fermée", () => { const e = W.parseHTML("<div>\n<h1>Titre\n</div>").erreurs; assert.ok(e.some((x) => /<h1>.*Il manque <\/h1>/.test(x.message) && x.ligne === 2), JSON.stringify(e)); });
t("fermeture sans ouverture", () => { assert.ok(W.parseHTML("<p>a</p></div>").erreurs.some((x) => /jamais été ouverte/.test(x.message))); });
t("balise jamais fermée en fin de fichier", () => { assert.ok(W.parseHTML("<section><h2>a</h2>").erreurs.some((x) => /<section>.*jamais fermée/.test(x.message))); });
t("p et li se ferment seuls (pas d'erreur)", () => { assert.deepStrictEqual(W.parseHTML("<ul><li>a<li>b</ul><p>x<p>y").erreurs, []); });
t("balise inconnue = avertissement", () => { assert.ok(W.parseHTML("<titre>a</titre>").erreurs.some((x) => x.gravite === "avertissement" && /pas une balise HTML connue/.test(x.message))); });
t("> oublié", () => { assert.ok(W.parseHTML('<img src="a.png"\n<p>x</p>').erreurs.some((x) => /il manque le « > »/.test(x.message))); });
t("point-virgule oublié", () => { const e = W.parseCSS("h1 {\n  color: red\n  font-size: 20px;\n}").erreurs; assert.ok(e.some((x) => /point-virgule/.test(x.message) && x.ligne === 2), JSON.stringify(e)); });
t("propriété en français ou faute", () => { const e = W.parseCSS("p { couleur: red; colour: blue; }").erreurs; assert.ok(e.some((x) => /écris plutôt « color »/.test(x.message))); assert.strictEqual(e.length, 2); });
t("unité oubliée / espace avant l'unité", () => { const e = W.parseCSS("p { width: 200; margin: 0; font-size: 12 px; }").erreurs; assert.strictEqual(e.length, 2, JSON.stringify(e)); });
t("accolade non fermée", () => { assert.ok(W.parseCSS("h1 { color: red;\nh2 { color: blue; }").erreurs.some((x) => /il manque « } »/.test(x.message))); });
t("lignes du CSS interne dans <style>", () => { const p = W.analyser({ html: "<html>\n<head>\n<style>\nh1 {\n  colr: red;\n}\n</style></head></html>" }); assert.strictEqual(p.erreurs[0].ligne, 5, JSON.stringify(p.erreurs)); });

const page = W.analyser(F);
t("sélecteurs simples et combinés", () => {
  assert.strictEqual(W.selectionner(page, "li").length, 2);
  assert.strictEqual(W.selectionner(page, "nav a").length, 2);
  assert.strictEqual(W.selectionner(page, "ul > li > a").length, 2);
  assert.strictEqual(W.selectionner(page, "main > p").length, 2);
  assert.strictEqual(W.selectionner(page, "p.note.important").length, 1);
  assert.strictEqual(W.selectionner(page, "#intro strong").length, 1);
  assert.strictEqual(W.selectionner(page, "a[href^=contact]").length, 1);
  assert.strictEqual(W.selectionner(page, "li:first-child").length, 1);
  assert.strictEqual(W.selectionner(page, "p + img").length, 1);
  assert.strictEqual(W.selectionner(page, "h1, img").length, 2);
});
t("spécificité", () => { assert.deepStrictEqual(W.specificite("#a .b p:hover"), [1, 2, 1]); });
t("cascade : classe plus forte que balise", () => { const h1 = W.selectionner(page, "h1")[0]; assert.strictEqual(W.style(page, h1, "font-size").valeur, "32px"); assert.strictEqual(W.style(page, h1, "color").valeur, "#000080"); });
t("style en ligne plus fort que la classe", () => { const p = W.selectionner(page, ".note")[0]; assert.strictEqual(W.style(page, p, "color").valeur, "#008000"); assert.ok(W.style(page, p, "color").source.enLigne); });
t("héritage (font-family, color)", () => { const s = W.selectionner(page, "strong")[0]; assert.strictEqual(W.style(page, s, "color").valeur, "#333333"); assert.strictEqual(W.style(page, s, "font-family").valeur, "arial, sans-serif"); });
t("valeurs par défaut (strong en gras, h1 en gras)", () => { assert.strictEqual(W.style(page, W.selectionner(page, "strong")[0], "font-weight").valeur, "700"); });
t("raccourcis margin et border", () => {
  const p = W.selectionner(page, "#intro")[0];
  assert.strictEqual(W.style(page, p, "margin-left").valeur, "20px");
  assert.strictEqual(W.style(page, p, "margin-bottom").valeur, "10px");
  const n2 = W.selectionner(page, ".note")[0];
  assert.strictEqual(W.style(page, n2, "border-top-style").valeur, "solid");
  assert.strictEqual(W.style(page, n2, "border-color").valeur, "#000000");
});
t(":hover seulement avec l'option etats", () => { const a = W.selectionner(page, "nav a")[0]; assert.strictEqual(W.style(page, a, "color").valeur, "#ff0000"); assert.strictEqual(W.style(page, a, "color", { etats: true }).valeur, "#ffa500"); });
t("couleurs équivalentes", () => { assert.strictEqual(W.couleur("RED"), W.couleur("#f00")); assert.strictEqual(W.couleur("rgb(255, 0, 0)"), "#ff0000"); assert.strictEqual(W.couleur("hsl(0, 100%, 50%)"), "#ff0000"); });

t("correction complète", () => {
  const taches = [
    { id: "t1", type: "doctype", points: 1 },
    { id: "t2", type: "lienCss", points: 1 },
    { id: "t3", type: "element", selecteur: "nav ul li", min: 2, points: 1 },
    { id: "t4", type: "texte", selecteur: "h1", egal: "bienvenue", points: 1 },
    { id: "t5", type: "attribut", selecteur: "img", nom: "alt", nonVide: true, points: 1 },
    { id: "t6", type: "style", selecteur: "h1", propriete: "text-align", valeur: "center", points: 1 },
    { id: "t7", type: "style", selecteur: "nav a", propriete: "color", valeur: ["red", "#ff0000"], points: 1 },
    { id: "t8", type: "regle", selecteur: "nav a:hover", propriete: "color", points: 1 },
    { id: "t9", type: "parent", selecteur: "h1", dans: "header", points: 1 },
    { id: "t10", type: "style", selecteur: ".note", propriete: "color", valeur: "blue", sansEnLigne: true, points: 1 },
    { id: "t11", type: "valide", points: 1 },
    { id: "t12", type: "ordre", liste: ["header", "nav", "main"], points: 1 },
  ];
  const r = W.gradeAll(taches, F);
  const ko = r.details.filter((d) => !d.ok).map((d) => d.id);
  assert.deepStrictEqual(ko, ["t10"], JSON.stringify(r.details.filter((d) => !d.ok)));
  assert.strictEqual(r.score, 11); assert.strictEqual(r.max, 12);
});
t("messages d'échec utiles", () => {
  const r = W.gradeAll([{ id: "a", type: "style", selecteur: "h2", propriete: "color", valeur: "red" }, { id: "b", type: "regle", selecteur: "footer", propriete: "color" }, { id: "c", type: "lienCss" }], { html: "<p>x</p>", css: "" });
  assert.ok(/Je ne trouve pas d'élément « h2 »/.test(r.details[0].message));
  assert.ok(/Je ne trouve pas de règle CSS « footer/.test(r.details[1].message));
  assert.ok(/<link rel="stylesheet"/.test(r.details[2].message));
});
t("diagnostics : point oublié devant une classe, couleur en français, class avec point", () => {
  const d = W.diagnose({ html: '<!DOCTYPE html><link rel="stylesheet" href="style.css"><p class="intro">a</p><p class=".x">b</p><img src="a.png">', css: "intro { color: rouge; }" });
  assert.ok(d.some((x) => /écris « \.intro »/.test(x.message)), JSON.stringify(d));
  assert.ok(d.some((x) => /en anglais \(red\)/.test(x.message)));
  assert.ok(d.some((x) => /sans le point/.test(x.message)));
  assert.ok(d.some((x) => /sans attribut alt/.test(x.message)));
});
t("compétences", () => { assert.strictEqual(W.competence({ type: "style", propriete: "margin-top" }), "Boîtes (marges, bordures)"); assert.strictEqual(W.competence({ type: "attribut", nom: "href" }), "Liens"); });
t("entrée vide ou absurde sans planter", () => { W.gradeAll([{ id: "x", type: "element", selecteur: "p" }, { id: "y", type: "style", selecteur: "!!", propriete: "color" }], { html: "<<<>>><p", css: "}}{{ ;;:" }); });

// --- Projets à plusieurs fichiers et dossiers (arborescence) ---
const PROJET = {
  "index.html": '<!DOCTYPE html><html><head><title>A</title><link rel="stylesheet" href="css/style.css"></head><body><a href="pages/contact.html">Contact</a> <img src="images/chat.png" alt="chat"> <a href="https://exemple.org">Externe</a></body></html>',
  "pages/contact.html": '<!DOCTYPE html><html><head><title>C</title><link rel="stylesheet" href="../css/style.css"></head><body><a href="index.html">Retour</a> <img src="../images/Chat.png" alt="x"><p class="info">Infos</p></body></html>',
  "css/style.css": "a { color: red; }\n.info { color: blue; }",
  "images/chat.png": "",
};
t("chemins relatifs", () => {
  assert.strictEqual(W.resoudre("pages/contact.html", "../css/style.css"), "css/style.css");
  assert.strictEqual(W.resoudre("index.html", "./pages/contact.html"), "pages/contact.html");
  assert.strictEqual(W.resoudre("index.html", "../x.html"), null);
  assert.strictEqual(W.relatif("pages/contact.html", "index.html"), "../index.html");
  assert.strictEqual(W.relatif("index.html", "images/chat.png"), "images/chat.png");
});
t("CSS relié depuis un sous-dossier", () => {
  const p = W.analyser({ projet: PROJET, page: "pages/contact.html" });
  assert.ok(p.lienCss);
  assert.strictEqual(W.style(p, W.selectionner(p, "a")[0], "color").valeur, "#ff0000");
});
t("diagnostic : lien cassé avec le bon chemin proposé, majuscules", () => {
  const d = W.diagnose({ projet: PROJET });
  assert.ok(d.some((x) => x.fichier === "pages/contact.html" && /« index.html » ne mène à aucun fichier : depuis pages\/, écris « \.\.\/index.html »/.test(x.message)), JSON.stringify(d, null, 1));
  assert.ok(d.some((x) => /attention aux majuscules/.test(x.message)));
  assert.ok(!d.some((x) => /exemple.org/.test(x.message)));
  assert.ok(!d.some((x) => /\.info/.test(x.message) || /« \.info »/.test(x.message)), "la classe .info existe dans une autre page");
});
t("tâches chemin et fichier", () => {
  const r = W.gradeAll([
    { id: "a", type: "chemin", selecteur: "a", vers: "pages/contact.html" },
    { id: "b", type: "chemin", page: "pages/contact.html", selecteur: "a", vers: "index.html" },
    { id: "c", type: "fichier", chemin: "images/" },
    { id: "d", type: "fichier", chemin: "pages/apropos.html" },
    { id: "e", type: "lienCss", page: "pages/contact.html" },
    { id: "f", type: "chemin", selecteur: "img", attribut: "src", vers: "images/chat.png" },
  ], { projet: PROJET });
  assert.deepStrictEqual(r.details.map((d) => d.ok), [true, false, true, false, true, true], JSON.stringify(r.details));
});

console.log(n + " tests moteur HTML/CSS réussis");
