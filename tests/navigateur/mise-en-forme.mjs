// Parcours « mise en forme » et « enregistrement fiable » dans un vrai navigateur.
// Prérequis : node tools/dev-server.js 8080 (le mode démo et ?api=/api sont testés).
import puppeteer from "puppeteer-core";
import { createRequire } from "module";
const { reponses: R } = createRequire(import.meta.url)("../aide-corriges.js");
import fs from "fs";
const B = process.env.BASE || "http://localhost:8080/?demo";
const codes = JSON.parse(fs.readFileSync(new URL("../../tools/.codes-dev.json", import.meta.url)));
const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--no-sandbox"], protocolTimeout: 120000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const erreurs = [];
let echec = false;
const verifier = (cond, msg) => { console.log((cond ? "OK   " : "ÉCHEC ") + msg); if (!cond) echec = true; };

async function page(url, code) {
  const p = await b.newPage(); await p.setViewport({ width: 1366, height: 900 });
  p.on("pageerror", (e) => erreurs.push(e.message));
  await p.goto(url); await p.waitForSelector("#champCode");
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await p.reload(); await p.waitForSelector("#champCode");
  await p.type("#champCode", code); await p.click("#boutonConnexion"); await wait(1200);
  return p;
}
async function ouvrir(p, base, id) {
  await p.goto(base + "#/exercice/" + id);
  await p.waitForFunction(() => window.__tableurCourant && document.querySelector("#zoneTableur canvas"), { timeout: 30000 }); await wait(700);
}
// Réalise les manipulations comme un élève, via la barre d'outils et les menus
const outil = (p, plage, id, choix) => p.evaluate(async (plage, id, choix) => {
  const t = window.__tableurCourant; t.surligner(plage); await new Promise((r) => setTimeout(r, 120));
  document.getElementById(id).click(); await new Promise((r) => setTimeout(r, 120));
  if (choix) [...document.querySelectorAll(".tableur-flottant button")].find((x) => x.textContent.trim() === choix).click();
}, plage, id, choix || null);

// ---------- 1. Formatif mise en page (mode démo)
let p = await page(B, "DEMO-ELV1");
await ouvrir(p, B, "calc-02-f1");
await p.evaluate((rep) => { const t = window.__tableurCourant; for (const [c, f] of Object.entries(rep)) t.ecrire(c, f); }, R("calc-02-f1"));
await outil(p, "A1:E1", "outilFusion");
await outil(p, "A2:E2", "outilGras"); await outil(p, "A2:E2", "outilCentre");
await outil(p, "A2:E2", "outilFond"); await p.evaluate(() => document.querySelector('.palette-couleur[data-couleur="#DEE6EF"]').click());
await outil(p, "B3:E7", "outilNombre"); await outil(p, "B3:E7", "outilRetirerDecimale");
await outil(p, "A2:E7", "outilBordures", "Toutes les bordures"); await outil(p, "A2:E7", "outilBordures", "Bordure extérieure épaisse");
// Largeur via le menu Format › Largeur de colonne… (4,5 cm)
await p.evaluate(() => window.__tableurCourant.surligner("A2"));
await p.evaluate(() => { [...document.querySelectorAll("#barreMenus button")].find((x) => x.textContent === "Format").click(); });
await wait(150);
await p.evaluate(() => [...document.querySelectorAll(".tableur-sous-menu button")].find((x) => x.textContent.startsWith("Largeur de colonne")).click());
await p.waitForSelector("#champLargeur"); await p.$eval("#champLargeur", (x) => { x.value = ""; }); await p.type("#champLargeur", "4,5 cm"); await p.click("#dialogueLargeurOk");
await p.click("#boutonVerifier"); await wait(2500);
let bilan = await p.$eval("#retourCorrection", (x) => x.innerText);
verifier(/Tout est juste/.test(bilan) && /14 \/ 14/.test(bilan), "formatif mise en page 14/14 : " + bilan.split("\n")[0]);
await p.screenshot({ path: "captures-formatif-mise-en-page.png" });

// ---------- 2. Formatif MFC + concaténation, avec une erreur de condition (> au lieu de >=)
await ouvrir(p, B, "calc-03-f1");
await p.evaluate(async (rep) => {
  const t = window.__tableurCourant;
  for (const [c, f] of Object.entries(rep)) t.ecrire(c, f);
  const F = await import("/modules/tableur/js/tableur-format.js");
  F.ajouterMfc(t, "D2:D6", "contient", ["Échec", ""], F.STYLES_CALC.Mauvais);
  F.ajouterMfc(t, "C2:C6", "superieur", ["10", ""], F.STYLES_CALC.Bon);
}, R("calc-03-f1"));
await p.click("#boutonVerifier"); await wait(2500);
bilan = await p.$eval("#retourCorrection", (x) => x.innerText);
verifier(/12 \/ 14/.test(bilan) && /Avec la valeur 10/.test(bilan), "MFC « supérieure à » refusée avec explication : " + bilan.split("\n")[0]);
// Correction via le dialogue (Format › Conditionnel › Gérer… puis nouvelle condition)
await p.evaluate(() => { const t = window.__tableurCourant; const rg = t.feuille.getConditionalFormattingRules().find((r) => r.rule.operator === "greaterThan"); t.feuille.deleteConditionalFormattingRule(rg.cfId); t.surligner("C2:C6"); });
await p.click("#outilMfc"); await p.waitForSelector("#dialogueMfc");
await p.select("#mfcCondition", "superieurEgal"); await p.type("#mfcValeur", "10"); await p.select("#mfcStyle", "Bon"); await p.click("#dialogueMfcOk"); await wait(300);
await p.click("#boutonVerifier"); await wait(2500);
bilan = await p.$eval("#retourCorrection", (x) => x.innerText);
verifier(/14 \/ 14/.test(bilan), "MFC corrigée via la boîte de dialogue : " + bilan.split("\n")[0]);
await p.screenshot({ path: "captures-mfc.png" });

// ---------- 3. Entraînement : progression enregistrée dans le classeur
await ouvrir(p, B, "calc-02-e1");
await p.evaluate(() => { const t = window.__tableurCourant; for (const r of [3, 4, 5, 6]) t.ecrire("D" + r, `=PRODUIT(B${r};C${r})`); t.ecrire("D7", "=SOMME(D3:D6)"); });
await outil(p, "A1:D1", "outilFusion"); await outil(p, "A1:D1", "outilGras");
await outil(p, "A2:D2", "outilGras"); await outil(p, "A2:D2", "outilCentre");
await outil(p, "B3:B6", "outilMonetaire"); await outil(p, "D3:D7", "outilMonetaire");
await outil(p, "A2:D7", "outilBordures", "Toutes les bordures");
await p.evaluate(() => window.__tableurCourant.surligner("A2:A7"));
await p.evaluate(() => { [...document.querySelectorAll("#barreMenus button")].find((x) => x.textContent === "Format").click(); });
await wait(150);
await p.evaluate(() => [...document.querySelectorAll(".tableur-sous-menu button")].find((x) => x.textContent.startsWith("Largeur optimale")).click());
await p.click("#boutonVerifier"); await wait(2000);
bilan = await p.$eval("#retourCorrection", (x) => x.innerText);
verifier(/Tout est juste/.test(bilan), "entraînement facture réussi (largeur optimale) : " + bilan.split("\n").slice(0, 3).join(" / "));
const prog = await p.evaluate(() => JSON.parse(localStorage.getItem("plateforme-calc:demo:classeur") || "{}"));
verifier(JSON.stringify(prog).includes("calc-02-e1"), "progression écrite dans l'onglet Progression du classeur (démo)");
await p.close();

// ---------- 4. Hors connexion : rien n'est validé avant confirmation, renvoi automatique (serveur ?api)
const A = B.split("?")[0] + "?api=/api"; // serveur simulé par tools/dev-server.js (pas le vrai classeur)
p = await page(A, codes.eleves[1]);
await ouvrir(p, A, "calc-01-f1");
await p.evaluate((rep) => { const t = window.__tableurCourant; for (const [c, f] of Object.entries(rep)) t.ecrire(c, f); }, R("calc-01-f1"));
await p.setOfflineMode(true);
await p.click("#boutonVerifier"); await wait(9000); // 2 essais réseau espacés de 1 à 7 s avant la mise en attente
const attente = await p.$eval("#retourCorrection", (x) => x.innerText).catch(() => "");
await p.waitForFunction(() => /en attente/.test(document.querySelector("#etatEnregistrement").innerText), { timeout: 15000 }).catch(() => {});
const indic = await p.$eval("#etatEnregistrement", (x) => x.innerText);
verifier(/En attente d'enregistrement/.test(attente) && !/Tout est juste/.test(attente), "hors ligne : réponse en attente, pas de résultat affiché");
verifier(/en attente/.test(indic), "indicateur : " + indic);
await p.setOfflineMode(false);
await p.evaluate(() => window.dispatchEvent(new Event("online")));
await wait(6000);
bilan = await p.$eval("#retourCorrection", (x) => x.innerText);
verifier(/Tout est juste/.test(bilan), "retour du réseau : envoi confirmé et corrigé automatiquement");
verifier(/Tout est enregistré/.test(await p.$eval("#etatEnregistrement", (x) => x.innerText)), "indicateur revenu à « Tout est enregistré »");
await p.close();

// ---------- 5. Leçons animées des nouveaux modules
p = await page(B, "DEMO-ELV2");
for (const id of ["calc-02-l1", "calc-03-l1", "calc-03-l2"]) {
  await p.goto(B + "#/lecon/" + id); await wait(1500);
  await p.evaluate(() => document.querySelector("#demo button").click());
  // Fin de la démonstration : le bouton redevient cliquable (la démo MFC passe par les menus, elle dure plus longtemps)
  await p.waitForFunction(() => !document.querySelector("#boutonDemo").disabled, { timeout: 90000 }).catch(() => {});
  await wait(800);
  const m = await p.evaluate(() => window.__tableurCourant && window.__tableurCourant.lireMiseEnForme());
  if (id === "calc-02-l1") verifier(m && m.fusions.includes("A1:C1") && m.cellules.B3 && /€/.test(m.cellules.B3.fmt || ""), "démo mise en page : titre fusionné, format monétaire");
  else if (id === "calc-03-l2") verifier(m && m.mfc.length === 2, "démo MFC : 2 règles créées");
  if (id === "calc-03-l2") verifier(!(await p.$(".modale-fond")), "démo MFC : boîte de dialogue refermée après OK");
  await p.screenshot({ path: `captures-demo-${id}.png` });
}
await p.close();
verifier(erreurs.length === 0, "aucune erreur JavaScript" + (erreurs.length ? " : " + erreurs.slice(0, 3).join(" | ") : ""));
await b.close();
process.exit(echec ? 1 : 0);
