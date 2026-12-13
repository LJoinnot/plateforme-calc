// Module HTML et CSS dans le vrai site (mode démonstration) : ouvert aux élèves (actif depuis le 13/12) et au professeur,
// parcours #/web, leçon, entraînement, formatif corrigé par le serveur (corrigés privés locaux), débordements.
// Lancer d'abord : node tools/dev-server.js   puis : node tests/navigateur/web-parcours.mjs
import puppeteer from "puppeteer-core";
import fs from "fs";
const B = process.env.BASE || "http://localhost:8080/?demo";
const SOURCE = process.env.WEB_FORMATIFS || "/mnt/project-files/corriges/web-formatifs.json";
const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--no-sandbox"], protocolTimeout: 90000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0;
const ok = (cond, msg) => { if (!cond) { echecs++; console.error("ÉCHEC : " + msg); } else console.log("✔ " + msg); };
const verif = () => {
  const out = [];
  document.querySelectorAll("body *").forEach((e) => {
    const s = getComputedStyle(e);
    if (s.display === "none" || s.visibility === "hidden" || !e.offsetParent && s.position !== "fixed") return;
    if (/^(pre|code)$/i.test(e.tagName) && /auto|scroll/.test(s.overflowX)) return;
    if (e.scrollWidth > e.clientWidth + 2 && s.overflowX === "visible" && e.clientWidth > 0 && !e.closest(".cm-editor")) out.push(e.tagName + "." + e.className + " " + e.scrollWidth + ">" + e.clientWidth);
  });
  if (document.documentElement.scrollWidth > window.innerWidth + 2) out.push("page plus large que l'écran");
  return out;
};
const erreurs = [];
async function page(w = 1366) {
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
  await p.setViewport({ width: w, height: 860 });
  await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); // écran de lancement court (0,5 s)
  p.on("pageerror", (e) => erreurs.push(e.message));
  return p;
}
async function login(p, code) { await p.goto(B); await p.waitForSelector("#champCode"); await p.type("#champCode", code); await p.click("#boutonConnexion"); await p.waitForFunction(() => !document.querySelector("#champCode"), { timeout: 10000 }); await wait(500); }

// Élève : module ouvert
const el = await page();
await login(el, "DEMO-ELV1");
ok(!!(await el.$('a[data-module="html-css"][href="#/web"]')), "élève : la planète HTML et CSS mène au parcours");
await el.goto(B + "#/web"); await wait(1200);
ok(!!(await el.$("#vueAccueil")) && await el.$eval("#vueAccueil h1", (x) => x.textContent.includes("HTML et CSS")), "élève : parcours HTML et CSS");
ok(!!(await el.$("#raccourciAlbum[href='#/web/album']")), "élève : album HTML et CSS proposé");

// Professeur : aperçu complet
const pr = await page();
await login(pr, "DEMO-PROF-2026");
await pr.goto(B + "#/accueil"); await wait(800);
ok(!!(await pr.$('a[data-module="html-css"][href="#/web"]')), "prof : planète HTML et CSS vers #/web");
await pr.goto(B + "#/web"); await wait(1200);
const n = await pr.$$eval(".etape", (x) => x.length);
ok(n >= 25, `prof : parcours HTML et CSS (${n} étapes)`);
ok(await pr.$eval("#vueAccueil h1", (x) => x.textContent.includes("HTML et CSS")), "titre du parcours");
ok((await pr.evaluate(verif)).length === 0, "parcours : aucun débordement (1366)");
await pr.click('[data-etape="web-02-l1"] a'); await pr.waitForSelector("#vueLecon", { timeout: 10000 }); await wait(600);
ok(await pr.$eval(".retour", (x) => x.getAttribute("href") === "#/web"), "leçon : retour vers #/web");
await pr.goto(B + "#/web/exercice/web-04-e1"); await pr.waitForFunction(() => window.__editeurWeb, { timeout: 20000 }); await wait(500);
await pr.click("#boutonVerifier"); await wait(600);
ok(await pr.$eval("#retourCorrection", (x) => /consigne\(s\) réussie/.test(x.innerText)), "entraînement : correction locale affichée");

const source = JSON.parse(fs.readFileSync(SOURCE, "utf8"));
for (const id of Object.keys(source).filter((k) => source[k].type !== "sommatif")) {
  await pr.goto(B + "#/web/exercice/" + id); await pr.waitForFunction(() => window.__editeurWeb && document.querySelector("#boutonVerifier"), { timeout: 20000 }); await wait(400);
  ok(await pr.$eval(".pastille", (x) => x.textContent.includes("Formatif")), id + " : affiché comme formatif");
  await pr.click("#boutonVerifier");
  await pr.waitForFunction(() => /réussie|Tout est juste/.test(document.querySelector("#retourCorrection").innerText), { timeout: 15000 }).catch(() => {});
  ok(await pr.$eval("#retourCorrection", (x) => !x.innerText.includes("Tout est juste") && x.innerText.includes("réussie")), id + " : projet de départ corrigé par le serveur, pas validé");
  await pr.evaluate((p) => { window.__editeurWeb.remplacerTout(p); }, source[id].solution); await wait(300);
  await pr.click("#boutonVerifier");
  await pr.waitForFunction(() => document.querySelector("#retourCorrection").innerText.includes("Tout est juste"), { timeout: 15000 }).catch(() => {});
  ok(await pr.$eval("#retourCorrection", (x) => x.innerText.includes("Tout est juste")), id + " : solution validée par le serveur");
  const d = await pr.evaluate(verif); ok(d.length === 0, id + " : aucun débordement " + d.slice(0, 3).join(" | "));
}
// Sommatif HTML/CSS : le professeur l'ouvre, l'élève compose dans l'éditeur et rend sa copie
const idS = Object.keys(source).find((k) => source[k].type === "sommatif");
if (idS) {
  await pr.goto(B + "#/prof"); await pr.waitForSelector("#boutonOuvrir");
  const epreuves = await pr.$$eval("#profChoixEpreuve option", (o) => o.map((x) => x.value));
  // Les épreuves viennent des corrigés privés : si elle manque, régénérer apps-script/html-css/WebExercices.gs
  // avec node tools/corriges-web.js /mnt/project-files/corriges/web-formatifs.json
  ok(epreuves.includes(idS), `prof : l'épreuve ${idS} est proposée (sinon : node tools/corriges-web.js <source privée>)`);
  await pr.select("#profChoixEpreuve", idS);
  await pr.evaluate(() => { const c = document.querySelector("#profCodeEpreuve"); if (c.checked) c.click(); const d = new Date(Date.now() + 30 * 60000); const p = (n) => String(n).padStart(2, "0"); document.querySelector("#profFin").value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; });
  await pr.click("#boutonOuvrir"); await pr.waitForSelector("#modaleOk"); await pr.click("#modaleOk"); await wait(1200);
  // Même navigateur que le professeur : le classeur de démonstration vit dans son stockage local
  const el = await pr.browserContext().newPage(); await el.setViewport({ width: 1366, height: 860 });
  await el.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); el.on("pageerror", (e) => erreurs.push(e.message));
  await login(el, "DEMO-ELV2");
  await el.goto(B + "#/sommatif"); await el.waitForSelector("#boutonCommencer", { timeout: 20000 });
  ok(await el.$eval("#sommatifOuvert h1", (x) => x.textContent.includes("HTML")), "élève : épreuve HTML/CSS annoncée");
  await el.click("#boutonCommencer");
  await el.waitForFunction(() => window.__editeurWeb && document.querySelector("#sommatifTableur .cm-editor"), { timeout: 20000 }).catch(() => {});
  ok(!!(await el.$("#sommatifTableur .cm-editor")), "élève : éditeur de code dans l'épreuve");
  ok(await el.$$eval("#vueSommatif .liste-taches li", (x) => x.length) === 17, "élève : 17 consignes affichées");
  ok(!(await el.content()).includes("selecteur"), "élève : aucun critère de correction dans la page");
  const d = await el.evaluate(verif); ok(d.length === 0, "épreuve : aucun débordement " + d.slice(0, 3).join(" | "));
  await el.evaluate((p) => window.__editeurWeb.remplacerTout(p), source[idS].solution); await wait(400);
  await el.click("#boutonRendre"); await el.waitForSelector("#modaleOk"); await el.click("#modaleOk");
  await el.waitForSelector("#sommatifConfirmation", { timeout: 20000 }).catch(() => {});
  ok(!!(await el.$("#sommatifConfirmation")), "élève : copie envoyée");
  const copie = await el.evaluate(() => { const e = JSON.parse(localStorage.getItem("plateforme-calc:demo:classeur") || "{}"); return JSON.stringify((e.feuilles || {})["Web - Sommatif"] || []); });
  ok(/web-eval-s1",20,20/.test(copie), "copie notée 20/20 dans « Web - Sommatif » " + copie.slice(0, 300));
}
// Téléphone
const tel = await page(390);
await login(tel, "DEMO-PROF-2026");
for (const h of ["#/web", "#/web/exercice/web-07-f1"]) {
  await tel.goto(B + h); await wait(1500);
  const d = await tel.evaluate(verif); ok(d.length === 0, "390 px " + h + " : aucun débordement " + d.slice(0, 3).join(" | "));
}
ok(erreurs.length === 0, "aucune erreur JavaScript " + erreurs.slice(0, 3).join(" | "));
await b.close();
console.log(echecs ? `${echecs} échec(s)` : "Parcours HTML et CSS réussi");
process.exitCode = echecs ? 1 : 0;
