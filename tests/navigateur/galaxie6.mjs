// Galaxies des 5e (vide) et des 6e (Réseau, puis POO et Projet à venir) dans le vrai site (mode démonstration) :
// galaxies visibles du professeur seulement tant que les planètes sont masquées, leçons animées, simulateur de réseau,
// console (ping), entraînements et formatifs réussis avec les réseaux de référence (privés), album, débordements.
// Lancer d'abord : node tools/dev-server.js   puis : node tests/navigateur/galaxie6.mjs
import puppeteer from "puppeteer-core";
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const E = require("../../modules/theorie/js/moteur/theorie-engine.js");
const { reponsesParfaites, SOLUTIONS_RESEAUX } = require("../aide-theorie.js");
const B = process.env.BASE || "http://localhost:8080/?demo";
const CAPTURES = process.env.CAPTURES || "";
const SOURCE = process.env.GALAXIE6_FORMATIFS || "/mnt/project-files/corriges/galaxie6-formatifs.json";
const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"], protocolTimeout: 180000 });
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
  await p.setViewport({ width: w, height: 860, deviceScaleFactor: CAPTURES ? 2 : 1 });
  await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  p.on("pageerror", (e) => erreurs.push(e.message));
  return p;
}
async function login(p, code) { await p.goto(B); await p.waitForSelector("#champCode"); await p.type("#champCode", code); await p.click("#boutonConnexion"); await p.waitForFunction(() => !document.querySelector("#champCode"), { timeout: 10000 }); await wait(500); }
const capture = async (p, nom) => { if (CAPTURES) await p.screenshot({ path: `${CAPTURES}/${nom}.png` }); };
const ETATS = Object.fromEntries(JSON.parse(fs.readFileSync("modules/modules.json", "utf8")).modules.map((m) => [m.id, m.etat]));
const source = fs.existsSync(SOURCE) ? JSON.parse(fs.readFileSync(SOURCE, "utf8")) : {};

// Élève : pas de galaxie des 5e ni des 6e tant que les planètes sont masquées
const el = await page();
await login(el, "DEMO-ELV1");
await el.goto(B + "#/accueil"); await wait(1200);
if (["reseau", "poo", "projet-6e"].every((r) => ETATS[r] === "masque")) {
  ok(!(await el.$('.galaxie-onglet[data-annee="6e"]')), "élève : pas d'onglet « Galaxie des 6e »");
  ok(!(await el.$('.galaxie-onglet[data-annee="5e"]')), "élève : pas d'onglet « Galaxie des 5e »");
  ok(!(await el.$('a[href="#/reseau"]')), "élève : aucun lien vers #/reseau");
}

// Professeur : galaxie des 5e vide, galaxie des 6e avec la planète Réseau
const pr = await page();
await login(pr, "DEMO-PROF-2026");
await pr.goto(B + "#/accueil"); await wait(1200);
ok(!!(await pr.$('.galaxie-onglet[data-annee="5e"]')), "prof : onglet « Galaxie des 5e »");
await pr.click('.galaxie-onglet[data-annee="5e"]'); await wait(1200);
ok(!!(await pr.$(".galaxie-vide")), "galaxie des 5e : message « en construction »");
ok((await pr.evaluate(verif)).length === 0, "galaxie des 5e sans débordement");
await capture(pr, "galaxie-5e");
ok(!!(await pr.$('.galaxie-onglet[data-annee="6e"]')), "prof : onglet « Galaxie des 6e »");
await pr.click('.galaxie-onglet[data-annee="6e"]'); await wait(1500);
ok(!!(await pr.$('a[href="#/reseau"]')), "prof : planète vers #/reseau");
ok((await pr.evaluate(verif)).length === 0, "galaxie des 6e sans débordement");
await capture(pr, "galaxie-6e");

const cat = JSON.parse(fs.readFileSync("modules/reseau/contenu/catalogue.json", "utf8"));
const etapes = cat.modules.flatMap((m) => m.etapes);
await pr.goto(B + "#/reseau"); await wait(1500);
ok(await pr.evaluate(() => [...document.querySelectorAll("h1")].some((h) => h.textContent.includes("Réseau"))), "reseau : parcours affiché");
ok((await pr.$$eval(".etape", (x) => x.length)) === etapes.length, `reseau : ${etapes.length} étapes`);
ok((await pr.evaluate(verif)).length === 0, "reseau : parcours sans débordement");
await capture(pr, "reseau-parcours");
for (const e of etapes) {
  if (e.type === "sommatif") continue;
  if (e.type === "lecon") {
    await pr.goto(B + `#/reseau/lecon/${e.id}`); await pr.waitForSelector("#vueLecon", { timeout: 15000 }); await wait(500);
    if (await pr.$("#boutonDemo")) {
      await pr.click("#boutonDemo"); await wait(9000);
      ok(await pr.evaluate(() => !!document.querySelector(".demo .atelier-reseau, .demo svg, .demo-scene svg, .atelier-reseau")), `${e.id} : démonstration affichée`);
      await capture(pr, e.id);
    }
    const d = await pr.evaluate(verif); ok(d.length === 0, `${e.id} : leçon sans débordement ${d.slice(0, 3).join(" | ")}`);
    continue;
  }
  await pr.goto(B + `#/reseau/exercice/${e.id}`);
  await pr.waitForFunction(() => window.__zoneTheorie && document.querySelector("#boutonVerifier"), { timeout: 30000 }).catch(() => {});
  await wait(1500);
  const taches = e.type === "formatif" ? (source[e.id] || {}).taches : JSON.parse(fs.readFileSync(`modules/reseau/contenu/${e.id}.json`, "utf8")).taches;
  if (!taches) { ok(false, `${e.id} : corrigé privé introuvable (${SOURCE})`); continue; }
  const res = taches.filter((x) => x.type === "reseau");
  ok(await pr.evaluate((n) => document.querySelectorAll(".atelier-reseau").length === n, res.length), `${e.id} : ${res.length} simulateur(s) de réseau`);
  if (e.id.endsWith("-e1") || e.type === "formatif") await capture(pr, e.id + "-depart");
  if (!SOLUTIONS_RESEAUX && res.length) { console.log(`(${e.id} : réseaux de référence absents, correction non testée)`); continue; }
  if (e.type === "formatif") {
    await pr.click("#boutonVerifier");
    await pr.waitForFunction(() => /\d/.test(document.querySelector("#retourCorrection").innerText), { timeout: 20000 }).catch(() => {});
    ok(await pr.$eval("#retourCorrection", (x) => !/Tout est juste/.test(x.innerText) && x.innerText.length > 5), `${e.id} : copie de départ corrigée par le serveur, pas validée`);
  }
  await pr.evaluate((r) => window.__zoneTheorie.restaurer(r), reponsesParfaites(taches, E, e.id)); await wait(600);
  if (e.id.endsWith("-e1") || e.type === "formatif") await capture(pr, e.id + "-solution");
  await pr.evaluate(() => { document.querySelector("#retourCorrection").innerHTML = ""; });
  await pr.click("#boutonVerifier");
  await pr.waitForFunction(() => /Tout est juste/i.test(document.querySelector("#retourCorrection").innerText), { timeout: 30000 }).catch(() => {});
  ok(await pr.$eval("#retourCorrection", (x) => /Tout est juste/i.test(x.innerText)), `${e.id} : validé (${e.type}) ` + (await pr.$eval("#retourCorrection", (x) => x.innerText.slice(0, 200))));
  const d = await pr.evaluate(verif); ok(d.length === 0, `${e.id} : aucun débordement ${d.slice(0, 3).join(" | ")}`);
}

// Console : un ping réussi dans le réseau de référence du premier entraînement
await pr.goto(B + "#/reseau/exercice/res-03-e3");
await pr.waitForFunction(() => window.__zoneTheorie && document.querySelector(".ar-champ"), { timeout: 30000 }).catch(() => {});
await wait(1000);
const t1 = JSON.parse(fs.readFileSync("modules/reseau/contenu/res-03-e3.json", "utf8")).taches;
if (SOLUTIONS_RESEAUX) { await pr.evaluate((r) => window.__zoneTheorie.restaurer(r), reponsesParfaites(t1, E, "res-03-e3")); await wait(600); }
await pr.evaluate(() => { const c = [...document.querySelectorAll(".ar-champ")].find((x) => x.offsetParent); c.value = "ipconfig"; c.form.requestSubmit(); });
await wait(800);
ok(await pr.evaluate(() => [...document.querySelectorAll(".ar-console")].some((c) => /IPv4/.test(c.innerText))), "console : ipconfig affiche l'adresse IPv4");
await capture(pr, "console-ipconfig");

await pr.goto(B + "#/reseau/album"); await wait(2000);
ok(await pr.evaluate(() => document.body.innerText.includes("Album")), "reseau : album");
ok((await pr.evaluate(verif)).length === 0, "reseau : album sans débordement");
await capture(pr, "reseau-album");

// Téléphone
const tel = await page(390);
await login(tel, "DEMO-PROF-2026");
for (const h of ["#/reseau", "#/reseau/lecon/res-01-l1", "#/reseau/lecon/res-03-l2", "#/reseau/exercice/res-02-e1", "#/reseau/exercice/res-06-e3"]) {
  await tel.goto(B + h); await wait(2500);
  const d = await tel.evaluate(verif); ok(d.length === 0, "390 px " + h + " : aucun débordement " + d.slice(0, 3).join(" | "));
  await capture(tel, "tel-" + h.replace(/[#/]+/g, "-"));
}
ok(erreurs.length === 0, "aucune erreur JavaScript " + erreurs.slice(0, 3).join(" | "));
await b.close();
console.log(echecs ? `${echecs} échec(s)` : "Galaxie des 6e : parcours réussi");
process.exitCode = echecs ? 1 : 0;
