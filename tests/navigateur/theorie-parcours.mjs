// Modules théoriques (Matériel, Logiciels, Clavier, Traitement de texte, Présentations) dans le vrai site (mode démonstration) :
// modules « actif » ouverts aux élèves, modules « masque » invisibles ; parcours complet du professeur (leçons animées, entraînements, formatifs corrigés par le serveur,
// albums, sommatif), débordements à 1366 et 390 px. Corrigés privés : node tools/corriges-theorie.js <source privée>.
// Lancer d'abord : node tools/dev-server.js   puis : node tests/navigateur/theorie-parcours.mjs
import puppeteer from "puppeteer-core";
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const E = require("../../modules/theorie/js/moteur/theorie-engine.js");
const { reponsesParfaites } = require("../aide-theorie.js");
const B = process.env.BASE || "http://localhost:8080/?demo";
const SOURCES = (process.env.THEORIE_FORMATIFS || "/mnt/project-files/corriges/theorie-formatifs.json,/mnt/project-files/corriges/clavier-texte-formatifs.json,/mnt/project-files/corriges/presentations-formatifs.json").split(",");
const CAPTURES = process.env.CAPTURES || "";
const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--no-sandbox"], protocolTimeout: 120000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0;
const ok = (cond, msg) => { if (!cond) { echecs++; console.error("ÉCHEC : " + msg); } else console.log("✔ " + msg); };
const verif = () => {
  const out = [];
  document.querySelectorAll("body *").forEach((e) => {
    const s = getComputedStyle(e);
    if (s.display === "none" || s.visibility === "hidden" || !e.offsetParent && s.position !== "fixed") return;
    if (e.closest("svg") || e.closest(".defilement-horizontal")) return;
    if (/^(pre|code)$/i.test(e.tagName) && /auto|scroll/.test(s.overflowX)) return;
    if (e.scrollWidth > e.clientWidth + 2 && s.overflowX === "visible" && e.clientWidth > 0) out.push(e.tagName + "." + e.className + " " + e.scrollWidth + ">" + e.clientWidth);
  });
  if (document.documentElement.scrollWidth > window.innerWidth + 2) out.push("page plus large que l'écran");
  return out;
};
const erreurs = [];
async function page(w = 1366) {
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
  await p.setViewport({ width: w, height: 860 });
  await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  p.on("pageerror", (e) => erreurs.push(e.message));
  return p;
}
async function login(p, code) { await p.goto(B); await p.waitForSelector("#champCode"); await p.type("#champCode", code); await p.click("#boutonConnexion"); await p.waitForFunction(() => !document.querySelector("#champCode"), { timeout: 10000 }); await wait(500); }
const capture = async (p, nom) => { if (CAPTURES) await p.screenshot({ path: `${CAPTURES}/${nom}.png` }); };
const TOUS = [["materiel", "mat", "Le matériel"], ["logiciels", "log", "Logiciels"], ["clavier", "cla", "clavier"], ["traitement-texte", "txt", "Traitement de texte"], ["presentations", "dia", "Présentations"]];
const FILTRE = (process.env.THEORIE_MODULES || "").split(",").filter(Boolean);
const MODULES = TOUS.filter(([r, pre]) => !FILTRE.length || FILTRE.includes(r) || FILTRE.includes(pre));
const ETATS = Object.fromEntries(JSON.parse(fs.readFileSync("modules/modules.json", "utf8")).modules.map((m) => [m.id, m.etat]));

// Élève : modules actifs ouverts, modules masqués invisibles
const el = await page();
await login(el, "DEMO-ELV1");
for (const [route, , titre] of MODULES) {
  if (ETATS[route] === "masque") {
    ok(!(await el.$(`a[href="#/${route}"]`)), `élève : aucun lien vers #/${route} (masqué)`);
    await el.goto(B + "#/" + route); await wait(1200);
    ok(!(await el.evaluate((t) => [...document.querySelectorAll("h1")].some((h) => h.textContent.includes(t)), titre)), `élève : ${titre} inaccessible par l'adresse`);
    continue;
  }
  await el.goto(B + "#/accueil"); await wait(1200);
  ok(!!(await el.$(`a[href="#/${route}"]`)), `élève : la planète mène à #/${route}`);
  await el.goto(B + "#/" + route); await wait(1500);
  ok(await el.evaluate((t) => [...document.querySelectorAll("h1")].some((h) => h.textContent.includes(t)), titre), `élève : parcours ${titre}`);
  ok(!!(await el.$(`#raccourciAlbum[href="#/${route}/album"]`)) || await el.evaluate(() => document.body.innerText.includes("Album")), `élève : album ${titre} proposé`);
}

// Professeur : aperçu
const pr = await page();
await login(pr, "DEMO-PROF-2026");
await pr.goto(B + "#/accueil"); await wait(1000);
for (const [route] of MODULES) ok(!!(await pr.$(`a[href="#/${route}"]`)), `prof : planète vers #/${route}`);
await capture(pr, "accueil-prof");
const source = Object.assign({}, ...SOURCES.map((f) => JSON.parse(fs.readFileSync(f, "utf8"))));
for (const [route, pre, titre] of MODULES) {
  const cat = JSON.parse(fs.readFileSync(`modules/${route}/contenu/catalogue.json`, "utf8"));
  const etapes = cat.modules.flatMap((m) => m.etapes);
  await pr.goto(B + "#/" + route); await wait(1500);
  ok(await pr.$eval("#vueAccueil h1", (x, t) => x.textContent.includes(t), titre), `${route} : parcours affiché`);
  ok((await pr.$$eval(".etape", (x) => x.length)) === etapes.length, `${route} : ${etapes.length} étapes`);
  ok((await pr.evaluate(verif)).length === 0, `${route} : parcours sans débordement`);
  await capture(pr, route + "-parcours");
  for (const e of etapes) {
    if (e.type === "sommatif") continue;
    if (e.type === "lecon") {
      await pr.goto(B + `#/${route}/lecon/${e.id}`); await pr.waitForSelector("#vueLecon", { timeout: 15000 }); await wait(500);
      if (await pr.$("#boutonDemo")) { await pr.click("#boutonDemo"); await wait(2500); await capture(pr, e.id); }
      const d = await pr.evaluate(verif); ok(d.length === 0, `${e.id} : leçon sans débordement ${d.slice(0, 3).join(" | ")}`);
      continue;
    }
    await pr.goto(B + `#/${route}/exercice/${e.id}`);
    await pr.waitForFunction(() => window.__zoneTheorie && document.querySelector("#boutonVerifier"), { timeout: 20000 }).catch(() => {});
    await wait(500);
    const taches = e.type === "formatif" ? source[e.id].taches : JSON.parse(fs.readFileSync(`modules/${route}/contenu/${e.id}.json`, "utf8")).taches;
    // Document de départ et frappe non faite : aucune vérification déjà satisfaite
    const depart = JSON.parse(JSON.stringify(await pr.evaluate(() => window.__zoneTheorie.valeurs())));
    for (const x of taches.filter((x) => x.type === "document" || x.type === "frappe")) {
      const r = E.gradeTask(x, depart[x.id]);
      ok(r.score === 0, `${e.id}/${x.id} : rien n'est juste au départ (${r.score} pt)`);
    }
    if (e.type === "formatif") {
      ok(await pr.$eval(".pastille", (x) => x.textContent.includes("Formatif")), `${e.id} : affiché comme formatif`);
      await pr.click("#boutonVerifier");
      await pr.waitForFunction(() => /\d/.test(document.querySelector("#retourCorrection").innerText), { timeout: 15000 }).catch(() => {});
      ok(await pr.$eval("#retourCorrection", (x) => !/Tout est juste/.test(x.innerText) && x.innerText.length > 5), `${e.id} : copie vide corrigée par le serveur, pas validée`);
    }
    await pr.evaluate((r) => { window.__zoneTheorie.restaurer(r); }, reponsesParfaites(taches, E)); await wait(400);
    const valeurs = await pr.evaluate(() => window.__zoneTheorie.valeurs());
    const g = E.gradeAll(taches, JSON.parse(JSON.stringify(valeurs)));
    ok(g.score === g.max, `${e.id} : réponses restaurées dans les activités = ${g.score}/${g.max}`);
    if (e.id.endsWith("-e1") || e.type === "formatif") await capture(pr, e.id + "-avant");
    await pr.click("#boutonVerifier");
    await pr.waitForFunction(() => /Tout est juste|réussi/i.test(document.querySelector("#retourCorrection").innerText), { timeout: 15000 }).catch(() => {});
    ok(await pr.$eval("#retourCorrection", (x) => /Tout est juste|réussi/i.test(x.innerText)), `${e.id} : validé (${e.type})`);
    const d = await pr.evaluate(verif); ok(d.length === 0, `${e.id} : aucun débordement ${d.slice(0, 3).join(" | ")}`);
  }
  await pr.goto(B + `#/${route}/album`); await wait(2000);
  ok(await pr.evaluate(() => document.body.innerText.includes("Album")), `${route} : album`);
  ok((await pr.evaluate(verif)).length === 0, `${route} : album sans débordement`);
  await capture(pr, route + "-album");
}

// Sommatif : le professeur ouvre l'épreuve du matériel, un élève rend une copie parfaite
const ONGLET_S = { mat: "Matériel", log: "Logiciels", cla: "Clavier", txt: "Texte", dia: "Diapo" };
for (const idS of MODULES.map(([, pre]) => pre + "-eval-s1")) {
  await pr.goto(B + "#/prof"); await pr.waitForSelector("#boutonOuvrir, #boutonFermer");
  if (await pr.$("#boutonFermer")) { await pr.click("#boutonFermer"); await pr.waitForSelector("#boutonOuvrir", { timeout: 15000 }); }
  const epreuves = await pr.$$eval("#profChoixEpreuve option", (o) => o.map((x) => x.value));
  ok(epreuves.includes(idS), `prof : l'épreuve ${idS} est proposée`);
  if (!epreuves.includes(idS)) continue;
  await pr.select("#profChoixEpreuve", idS);
  await pr.evaluate(() => { const c = document.querySelector("#profCodeEpreuve"); if (c && c.checked) c.click(); const d = new Date(Date.now() + 30 * 60000); const p = (n) => String(n).padStart(2, "0"); document.querySelector("#profFin").value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; });
  await pr.click("#boutonOuvrir"); await pr.waitForSelector("#modaleOk"); await pr.click("#modaleOk"); await wait(1200);
  const e2 = await pr.browserContext().newPage(); await e2.setViewport({ width: 1366, height: 860 });
  await e2.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); e2.on("pageerror", (e) => erreurs.push(e.message));
  await login(e2, ["mat", "cla"].includes(idS.slice(0, 3)) ? "DEMO-ELV2" : "DEMO-ELV1");
  await e2.goto(B + "#/sommatif"); await e2.waitForSelector("#boutonCommencer", { timeout: 20000 }).catch(() => {});
  ok(!!(await e2.$("#boutonCommencer")), `${idS} : épreuve annoncée à l'élève`);
  await e2.click("#boutonCommencer");
  await e2.waitForFunction(() => window.__zoneTheorie && document.querySelector(".sommatif-theorie .activite"), { timeout: 20000 }).catch(() => {});
  ok(!!(await e2.$(".sommatif-theorie .activite")), `${idS} : activités affichées`);
  const page_ = await e2.content();
  ok(!/"(bonnes|paires|verifs|solution)"/.test(page_), `${idS} : aucune solution dans la page`);
  const d = await e2.evaluate(verif); ok(d.length === 0, `${idS} : aucun débordement ${d.slice(0, 3).join(" | ")}`);
  await capture(e2, idS);
  await e2.evaluate((r) => window.__zoneTheorie.restaurer(r), reponsesParfaites(source[idS].taches, E)); await wait(500);
  await e2.click("#boutonRendre"); await e2.waitForSelector("#modaleOk"); await e2.click("#modaleOk");
  await e2.waitForSelector("#sommatifConfirmation", { timeout: 20000 }).catch(() => {});
  ok(!!(await e2.$("#sommatifConfirmation")), `${idS} : copie envoyée`);
  const onglet = ONGLET_S[idS.slice(0, 3)] + " - Sommatif";
  const copie = await e2.evaluate((o) => { const e = JSON.parse(localStorage.getItem("plateforme-calc:demo:classeur") || "{}"); return JSON.stringify((e.feuilles || {})[o] || []); }, onglet);
  ok(new RegExp(idS + '",20,20').test(copie), `${idS} : copie notée 20/20 dans « ${onglet} » ` + copie.slice(0, 200));
  await e2.close();
}

// Téléphone
const tel = await page(390);
await login(tel, "DEMO-PROF-2026");
const TEL = { mat: ["#/materiel", "#/materiel/lecon/mat-03-l1", "#/materiel/exercice/mat-03-e1", "#/materiel/exercice/mat-05-e2", "#/materiel/lecon/mat-04-l1"], log: ["#/logiciels/exercice/log-03-e1", "#/logiciels/exercice/log-05-e1", "#/logiciels/lecon/log-02-l1", "#/logiciels/lecon/log-02-l2"],
  cla: ["#/clavier", "#/clavier/lecon/cla-01-l1", "#/clavier/exercice/cla-01-e1", "#/clavier/exercice/cla-02-e1", "#/clavier/exercice/cla-04-e1"],
  txt: ["#/traitement-texte", "#/traitement-texte/lecon/txt-02-l1", "#/traitement-texte/exercice/txt-02-e1", "#/traitement-texte/exercice/txt-04-e1"],
  dia: ["#/presentations", "#/presentations/lecon/dia-01-l1", "#/presentations/exercice/dia-02-e1", "#/presentations/exercice/dia-04-e1"] };
for (const h of MODULES.flatMap(([, pre]) => TEL[pre])) {
  await tel.goto(B + h); await wait(1800);
  const d = await tel.evaluate(verif); ok(d.length === 0, "390 px " + h + " : aucun débordement " + d.slice(0, 3).join(" | "));
  await capture(tel, "tel-" + h.replace(/[#/]+/g, "-"));
}
ok(erreurs.length === 0, "aucune erreur JavaScript " + erreurs.slice(0, 3).join(" | "));
await b.close();
console.log(echecs ? `${echecs} échec(s)` : "Parcours des modules théoriques réussi : " + MODULES.map((m) => m[0]).join(", "));
process.exitCode = echecs ? 1 : 0;
