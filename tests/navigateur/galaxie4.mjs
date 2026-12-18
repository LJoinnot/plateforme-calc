// Galaxie des 4e (Programmation par blocs, Python de l'éditeur, Python, Sécurité) dans le vrai site (mode démonstration) :
// galaxie visible du professeur seulement tant que les planètes sont masquées, leçons animées, ateliers (blocs, Python, console),
// entraînements et formatifs réussis avec les programmes de référence (privés), traduction blocs → Python, albums, débordements.
// Lancer d'abord : node tools/dev-server.js   puis : node tests/navigateur/galaxie4.mjs
import puppeteer from "puppeteer-core";
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const E = require("../../modules/theorie/js/moteur/theorie-engine.js");
const { reponsesParfaites, SOLUTIONS_PROGRAMMES } = require("../aide-theorie.js");
const B = process.env.BASE || "http://localhost:8080/?demo";
const CAPTURES = process.env.CAPTURES || "";
const SOURCE = process.env.GALAXIE4_FORMATIFS || "/mnt/project-files/corriges/galaxie4-formatifs.json";
const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"], protocolTimeout: 180000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0;
const ok = (cond, msg) => { if (!cond) { echecs++; console.error("ÉCHEC : " + msg); } else console.log("✔ " + msg); };
const verif = () => {
  const out = [];
  document.querySelectorAll("body *").forEach((e) => {
    const s = getComputedStyle(e);
    if (s.display === "none" || s.visibility === "hidden" || !e.offsetParent && s.position !== "fixed") return;
    if (e.closest("svg") || e.closest(".defilement-horizontal") || e.closest(".cm-editor") || e.closest(".ap-blockly")) return;
    if (/^(pre|code)$/i.test(e.tagName) && /auto|scroll/.test(s.overflowX)) return;
    if (e.scrollWidth > e.clientWidth + 2 && s.overflowX === "visible" && e.clientWidth > 0) out.push(e.tagName + "." + e.className + " " + e.scrollWidth + ">" + e.clientWidth);
  });
  if (document.documentElement.scrollWidth > window.innerWidth + 2) out.push("page plus large que l'écran");
  return out;
};
const erreurs = [];
async function page(w = 1366) {
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
  await p.setViewport({ width: w, height: 860, deviceScaleFactor: CAPTURES ? 2 : 1 });
  await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  p.on("pageerror", (e) => erreurs.push(e.message));
  return p;
}
async function login(p, code) { await p.goto(B); await p.waitForSelector("#champCode"); await p.type("#champCode", code); await p.click("#boutonConnexion"); await p.waitForFunction(() => !document.querySelector("#champCode"), { timeout: 10000 }); await wait(500); }
const capture = async (p, nom) => { if (CAPTURES) await p.screenshot({ path: `${CAPTURES}/${nom}.png` }); };
const MODULES = [["blocs", "blo", "Programmation par blocs", "programmation/contenu/blocs"], ["python-editeur", "mpy", "Python de l'éditeur", "programmation/contenu/python-editeur"],
  ["python", "pyt", "Python", "programmation/contenu/python"], ["securite", "sec", "Sécurité", "securite/contenu"]];
const FILTRE = (process.env.MODULES || "").split(",").filter(Boolean);
const ETATS = Object.fromEntries(JSON.parse(fs.readFileSync("modules/modules.json", "utf8")).modules.map((m) => [m.id, m.etat]));
const source = fs.existsSync(SOURCE) ? JSON.parse(fs.readFileSync(SOURCE, "utf8")) : {};
const reponses = (taches, id) => reponsesParfaites(taches, E, id);

// Élève : tant que les 4 planètes sont masquées, aucune galaxie des 4e
const el = await page();
await login(el, "DEMO-ELV1");
await el.goto(B + "#/accueil"); await wait(1200);
const masquees = MODULES.every(([r]) => ETATS[r] === "masque");
if (masquees) {
  ok(!(await el.$('.galaxie-onglet[data-annee="4e"]')), "élève : pas d'onglet « Galaxie des 4e » tant que les planètes sont masquées");
  for (const [r] of MODULES) ok(!(await el.$(`a[href="#/${r}"]`)), `élève : aucun lien vers #/${r}`);
}

// Professeur : la galaxie des 4e et ses 4 planètes
const pr = await page();
await login(pr, "DEMO-PROF-2026");
await pr.goto(B + "#/accueil"); await wait(1200);
ok(!!(await pr.$('.galaxie-onglet[data-annee="4e"]')), "prof : onglet « Galaxie des 4e »");
await pr.click('.galaxie-onglet[data-annee="4e"]'); await wait(1500);
for (const [r] of MODULES) ok(!!(await pr.$(`a[href="#/${r}"]`)), `prof : planète vers #/${r}`);
ok((await pr.evaluate(verif)).length === 0, "galaxie des 4e sans débordement");
await capture(pr, "galaxie-4e");

// Traduction blocs → Python : les programmes des démonstrations, traduits dans le navigateur, s'exécutent comme prévu
await pr.goto(B + "#/blocs/exercice/blo-01-e1"); await pr.waitForSelector(".ap-blockly .blocklySvg, .blocklySvg", { timeout: 30000 }).catch(() => {});
await wait(800);
const traductions = await pr.evaluate(async () => {
  const { versPython } = await import("./modules/programmation/js/blocs.js");
  const B_ = window.Blockly; const div = document.createElement("div"); div.style.cssText = "position:absolute;left:-5000px;width:800px;height:600px"; document.body.append(div);
  const ws = B_.inject(div, { readOnly: true });
  const out = {};
  for (const id of ["blo-01-l1", "blo-02-l1", "blo-03-l1", "blo-04-l1", "blo-05-l1"]) {
    const l = await (await fetch("modules/programmation/contenu/blocs/" + id + ".json")).json();
    ws.clear(); B_.serialization.workspaces.load(l.demo.depart, ws);
    out[id] = versPython(ws).code;
  }
  ws.dispose(); div.remove();
  return out;
});
const A = require("../../modules/programmation/js/moteur/astro-python.js");
const attendu = {
  "blo-01-l1": (m) => m.monde.affichages.map((a) => String(a.valeur)).slice(0, 3).join() === "Salut,HEART,SMALL_HEART",
  "blo-02-l1": (m) => m.monde.affichages.map((a) => String(a.valeur)).join() === "HAPPY,25",
  "blo-03-l1": (m) => m.monde.affichages.map((a) => String(a.valeur)).join() === "0,1,2,SAD,3,HAPPY",
  "blo-04-l1": (m) => m.monde.instantanes.some((x) => x.g.slice(10, 15) === "99999") && m.monde.affichages.filter((a) => a.valeur === "HEART").length === 3,
  "blo-05-l1": (m) => m.monde.rover.collisions === 0 && m.monde.rover.vg === 0,
};
const scenarios = { "blo-02-l1": { capteurs: { temperature: 25 }, evenements: [{ t: 100, bouton: "A" }, { t: 1500, bouton: "B" }] }, "blo-03-l1": { evenements: [{ t: 2000, bouton: "A" }, { t: 3500, bouton: "A" }, { t: 5000, bouton: "B" }, { t: 6500, bouton: "A" }, { t: 8000, bouton: "B" }], duree: 10000 } };
for (const [id, code] of Object.entries(traductions)) {
  const l = JSON.parse(fs.readFileSync(`modules/programmation/contenu/blocs/${id}.json`, "utf8"));
  const m = A.executer(code, { mode: "makecode", scenario: Object.assign({}, l.demo.monde || {}, scenarios[id] || {}) });
  const bon = !m.erreur && attendu[id](m);
  ok(bon, `${id} : blocs traduits en Python qui marche` + (bon ? "" : ` ${m.erreur ? m.erreur.texte() : ""} ${JSON.stringify(m.monde.affichages.map((a) => a.valeur))}\n${code}`));
}

for (const [route, pre, titre, dossier] of MODULES.filter(([r, p]) => !FILTRE.length || FILTRE.includes(r) || FILTRE.includes(p))) {
  const cat = JSON.parse(fs.readFileSync(`modules/${dossier}/catalogue.json`, "utf8"));
  const etapes = cat.modules.flatMap((m) => m.etapes);
  await pr.goto(B + "#/" + route); await wait(1500);
  ok(await pr.evaluate((t) => [...document.querySelectorAll("h1")].some((h) => h.textContent.includes(t)), titre), `${route} : parcours affiché`);
  ok((await pr.$$eval(".etape", (x) => x.length)) === etapes.length, `${route} : ${etapes.length} étapes`);
  ok((await pr.evaluate(verif)).length === 0, `${route} : parcours sans débordement`);
  await capture(pr, route + "-parcours");
  for (const e of etapes) {
    if (e.type === "sommatif") continue;
    if (e.type === "lecon") {
      await pr.goto(B + `#/${route}/lecon/${e.id}`); await pr.waitForSelector("#vueLecon", { timeout: 15000 }); await wait(500);
      if (await pr.$("#boutonDemo")) {
        await pr.click("#boutonDemo"); await wait(6000);
        ok(await pr.evaluate(() => !!document.querySelector(".demo .atelier-prog, .demo svg, .demo-scene svg, .atelier-prog")), `${e.id} : démonstration affichée`);
        await capture(pr, e.id);
      }
      const d = await pr.evaluate(verif); ok(d.length === 0, `${e.id} : leçon sans débordement ${d.slice(0, 3).join(" | ")}`);
      continue;
    }
    await pr.goto(B + `#/${route}/exercice/${e.id}`);
    await pr.waitForFunction(() => window.__zoneTheorie && document.querySelector("#boutonVerifier"), { timeout: 30000 }).catch(() => {});
    await wait(1500);
    const taches = e.type === "formatif" ? (source[e.id] || {}).taches : JSON.parse(fs.readFileSync(`modules/${dossier}/${e.id}.json`, "utf8")).taches;
    if (!taches) { ok(false, `${e.id} : corrigé privé introuvable (${SOURCE})`); continue; }
    const progs = taches.filter((x) => x.type === "programme");
    ok(await pr.evaluate((n) => document.querySelectorAll(".atelier-prog").length === n, progs.length), `${e.id} : ${progs.length} atelier(s) de programmation`);
    if (progs.some((x) => x.langage === "blocs")) ok(await pr.evaluate(() => !!document.querySelector(".atelier-prog .blocklySvg")), `${e.id} : éditeur par blocs affiché`);
    if (progs.some((x) => x.langage !== "blocs")) ok(await pr.evaluate(() => !!document.querySelector(".atelier-prog .cm-editor")), `${e.id} : éditeur Python affiché`);
    if (e.id.endsWith("-e1") || e.type === "formatif") await capture(pr, e.id + "-depart");
    if (!SOLUTIONS_PROGRAMMES && progs.length) { console.log(`(${e.id} : programmes de référence absents, correction non testée)`); continue; }
    if (e.type === "formatif") {
      await pr.click("#boutonVerifier");
      await pr.waitForFunction(() => /\d/.test(document.querySelector("#retourCorrection").innerText), { timeout: 20000 }).catch(() => {});
      ok(await pr.$eval("#retourCorrection", (x) => !/Tout est juste/.test(x.innerText) && x.innerText.length > 5), `${e.id} : copie de départ corrigée par le serveur, pas validée`);
    }
    // Réponses parfaites ; pour les blocs, le programme de référence remplace la traduction (la traduction est testée plus haut)
    const rep = reponses(taches, e.id);
    await pr.evaluate((r, codes) => {
      const z = window.__zoneTheorie; z.restaurer(r);
      z.blocs.forEach((bl) => { const a = bl.activite && bl.activite.atelier; if (a && a.langage === "blocs" && codes[bl.tache.id]) a.code = () => codes[bl.tache.id]; });
    }, rep, Object.fromEntries(progs.map((x) => [x.id, rep[x.id].code]))); await wait(500);
    // Exécuter le premier programme dans le simulateur (temps réel) : aucune erreur
    if (progs.length) { await pr.evaluate(() => { const b0 = document.querySelector(".atelier-prog .ap-lancer"); b0 && b0.click(); }); await wait(2500); }
    if (e.id.endsWith("-e1") || e.type === "formatif") await capture(pr, e.id + "-execution");
    const sansErreur = await pr.evaluate(() => !document.querySelector(".atelier-prog .ap-erreur"));
    ok(sansErreur, `${e.id} : programme de référence exécuté sans erreur ${sansErreur ? "" : await pr.$eval(".ap-erreur", (x) => x.textContent)}`);
    await pr.evaluate(() => { document.querySelector("#retourCorrection").innerHTML = ""; });
    await pr.click("#boutonVerifier");
    await pr.waitForFunction(() => /Tout est juste/i.test(document.querySelector("#retourCorrection").innerText), { timeout: 30000 }).catch(() => {});
    ok(await pr.$eval("#retourCorrection", (x) => /Tout est juste/i.test(x.innerText)), `${e.id} : validé (${e.type}) ` + (await pr.$eval("#retourCorrection", (x) => x.innerText.slice(0, 200))));
    const d = await pr.evaluate(verif); ok(d.length === 0, `${e.id} : aucun débordement ${d.slice(0, 3).join(" | ")}`);
  }
  await pr.goto(B + `#/${route}/album`); await wait(2000);
  ok(await pr.evaluate(() => document.body.innerText.includes("Album")), `${route} : album`);
  ok((await pr.evaluate(verif)).length === 0, `${route} : album sans débordement`);
  await capture(pr, route + "-album");
}

// Téléphone
const tel = await page(390);
await login(tel, "DEMO-PROF-2026");
for (const h of ["#/blocs", "#/blocs/lecon/blo-01-l1", "#/blocs/exercice/blo-05-e1", "#/python-editeur/exercice/mpy-04-e1", "#/python/exercice/pyt-01-e2", "#/securite/lecon/sec-02-l1", "#/securite/exercice/sec-04-e1"]) {
  await tel.goto(B + h); await wait(2500);
  const d = await tel.evaluate(verif); ok(d.length === 0, "390 px " + h + " : aucun débordement " + d.slice(0, 3).join(" | "));
  await capture(tel, "tel-" + h.replace(/[#/]+/g, "-"));
}
ok(erreurs.length === 0, "aucune erreur JavaScript " + erreurs.slice(0, 3).join(" | "));
await b.close();
console.log(echecs ? `${echecs} échec(s)` : "Galaxie des 4e : parcours réussi");
process.exitCode = echecs ? 1 : 0;
