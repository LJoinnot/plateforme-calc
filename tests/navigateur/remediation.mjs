// Remédiation et entraînements à données variables dans un vrai navigateur (mode démonstration) :
// formatif raté sur SOMME → encart « À revoir » → accueil → entraînements conseillés (nombres tirés au hasard,
// gardés au rechargement, renouvelés par « Nouvelles données ») → remédiation terminée → booster de révision → panneau prof.
// Lancer d'abord : node tools/dev-server.js   puis : node tests/navigateur/remediation.mjs
import puppeteer from "puppeteer-core";
import { createRequire } from "module";
const { reponses: R } = createRequire(import.meta.url)("../aide-corriges.js");
const B = process.env.BASE || "http://localhost:8080/?demo";
const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--no-sandbox"], protocolTimeout: 90000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0;
const ok = (cond, msg) => { if (!cond) { echecs++; console.error("ÉCHEC : " + msg); } else console.log("✔ " + msg); };
const tableurPret = (p) => p.waitForFunction(() => window.__tableurCourant && document.querySelector("#zoneTableur canvas"), { timeout: 30000 });
const valeurs = (p, refs) => p.evaluate((refs) => refs.map((r) => window.__tableurCourant.contenuFr(r)), refs);

const p = await b.newPage(); await p.setViewport({ width: 1366, height: 860 }); await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
const erreurs = [];
p.on("pageerror", (e) => erreurs.push(e.message));
p.on("console", (m) => { if (m.type() === "error") erreurs.push(m.text()); });
await p.goto(B); await p.waitForSelector("#champCode");
await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector("#champCode");
await p.type("#champCode", "DEMO-ELV1"); await p.click("#boutonConnexion"); await wait(1000);
ok(!(await p.$("#panneauRemediation")), "pas de remédiation au départ");

// Formatif raté sur SOMME
await p.goto(B + "#/exercice/calc-01-f1"); await tableurPret(p); await wait(400);
await p.evaluate((rep) => { const t = window.__tableurCourant; for (const [c, f] of Object.entries(rep)) t.ecrire(c, f); }, { ...R("calc-01-f1"), B7: "=B2+B3" });
await p.click("#boutonVerifier");
await p.waitForSelector("#encartRemediation", { timeout: 15000 }).catch(() => {});
ok(await p.$eval("#encartRemediation", (x) => x.textContent.includes("SOMME") && x.querySelectorAll("a").length === 2).catch(() => false), "encart « À revoir : SOMME » avec 2 entraînements sous la correction");
await p.screenshot({ path: "/tmp/remediation-formatif.png" });

// Accueil
await p.goto(B + "#/tableur"); await p.waitForSelector("#panneauRemediation", { timeout: 5000 }).catch(() => {});
ok(await p.$eval("#panneauRemediation", (x) => x.textContent.includes("SOMME") && x.textContent.includes("0 / 2")).catch(() => false), "accueil : panneau À revoir (SOMME, 0 / 2)");
ok(await p.$$eval("#panneauRemediation .remediation-carte.a-gagner", (x) => x.length >= 1), "accueil : cartes de la compétence à gagner");
await p.screenshot({ path: "/tmp/remediation-accueil.png", fullPage: true });

// Entraînement à données variables
await p.goto(B + "#/exercice/calc-01-e1"); await tableurPret(p); await wait(500);
ok(await p.$eval("#pastilleVariable", (x) => !!x).catch(() => false), "pastille « nombres différents à chaque essai »");
ok(await p.$eval("#bandeauRemediation", (x) => !x.hidden && x.textContent.includes("SOMME")), "bandeau de remédiation sur l'entraînement");
const v1 = await valeurs(p, ["B2", "B3", "B4", "B5"]);
ok(JSON.stringify(v1) !== JSON.stringify(["1250", "1480", "1120", "1850"]), "données tirées au hasard : " + v1.join(" "));
await p.evaluate(() => window.__tableurCourant.ecrire("B6", "=SOMME(B2:B4)"));
await wait(600);
await p.reload(); await tableurPret(p); await wait(600);
ok(JSON.stringify(await valeurs(p, ["B2", "B3", "B4", "B5"])) === JSON.stringify(v1), "rechargement : mêmes nombres (graine gardée dans le brouillon)");
await p.click("#boutonRecommencer"); await p.waitForSelector(".modale button.principal, .modale .bouton.principal"); await p.click(".modale .bouton.principal"); await tableurPret(p); await wait(700);
const v2 = await valeurs(p, ["B2", "B3", "B4", "B5"]);
ok(JSON.stringify(v2) !== JSON.stringify(v1), "« Nouvelles données » : autres nombres " + v2.join(" "));
await p.evaluate(() => window.__tableurCourant.ecrire("B6", "=SOMME(B2:B5)"));
await p.click("#boutonVerifier");
await p.waitForFunction(() => [...document.querySelectorAll(".notification")].some((n) => n.textContent.includes("remédiation")), { timeout: 15000 }).catch(() => {});
ok(await p.evaluate(() => [...document.querySelectorAll(".notification")].some((n) => n.textContent.includes("remédiation SOMME"))), "notification : remédiation SOMME mise à jour");
ok(await p.$eval("#conseilNouvellesDonnees", (x) => !!x).catch(() => false), "conseil « Nouvelles données » après réussite");
await p.waitForFunction(() => document.querySelector("#bandeauRemediation").hidden, { timeout: 5000 }).catch(() => {});
ok(await p.$eval("#bandeauRemediation", (x) => x.hidden), "bandeau masqué une fois l'entraînement refait");

// Deuxième entraînement conseillé (données variables, textes remplis)
await p.goto(B + "#/exercice/calc-01-e5"); await tableurPret(p); await wait(500);
ok(await p.$eval("#vueExercice", (x) => !/\{\{|\}\}/.test(x.textContent)), "consigne sans {{…}}");
const f1 = (await valeurs(p, ["F1"]))[0];
ok(await p.$eval("#texteConsigne", (x, f1) => x.textContent.includes("au moins " + f1), f1), "consigne remplie avec le seuil tiré (" + f1 + ")");
await p.evaluate(() => { const t = window.__tableurCourant; t.ecrire("B7", "=SOMME(B2:B6)"); t.ecrire("B8", "=MOYENNE(B2:B6)"); for (let r = 2; r <= 6; r++) t.ecrire("C" + r, `=SI(B${r}>=$F$1;"Oui";"Non")`); });
await p.click("#boutonVerifier"); await wait(1500);
// Deuxième entraînement conseillé pour SOMME : « Total, moyenne et recette » (calc-01-e2)
await p.goto(B + "#/exercice/calc-01-e2"); await tableurPret(p); await wait(500);
await p.evaluate(() => { const t = window.__tableurCourant; t.ecrire("B9", "=SOMME(B2:B8)"); t.ecrire("B10", "=MOYENNE(B2:B8)"); t.ecrire("B11", "=PRODUIT(B9;E1)"); t.ecrire("B12", "=500-B11"); });
await p.click("#boutonVerifier");
await p.waitForFunction(() => [...document.querySelectorAll(".notification")].some((n) => n.textContent.includes("révision")), { timeout: 15000 }).catch(() => {});
ok(await p.evaluate(() => [...document.querySelectorAll(".notification")].some((n) => n.textContent.includes("Booster de révision (SOMME)"))), "booster de révision (SOMME) gagné");
await p.goto(B + "#/tableur"); await wait(700);
ok(!(await p.$("#panneauRemediation")), "accueil : plus rien à revoir");
await p.goto(B + "#/resultats"); await wait(900);
ok(await p.$eval("#panneauRemediation", (x) => x.textContent.includes("terminée") && x.textContent.includes("Booster de révision gagné")).catch(() => false), "résultats : remédiation terminée, booster gagné");
await p.goto(B + "#/album"); await wait(900);
ok(await p.evaluate(() => document.body.textContent.includes("Booster de révision")), "album : booster de révision à ouvrir");

// Panneau prof
const pp = await b.newPage(); await pp.setViewport({ width: 1366, height: 860 }); await pp.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await pp.goto(B); await pp.waitForSelector("#champCode"); await pp.type("#champCode", "DEMO-PROF-2026"); await pp.click("#boutonConnexion"); await wait(1000);
await pp.goto(B + "#/prof"); await pp.waitForSelector("#boutonCompetences"); await pp.click("#boutonCompetences"); await wait(900);
ok(await pp.$eval("#profRemediation", (x) => x.textContent.includes("SOMME") && x.textContent.includes("Camille Dupont (✔)")).catch(() => false), "prof : remédiation SOMME de Camille terminée");
ok(await pp.$$eval(".marque-remediation", (x) => x.length >= 1), "prof : marque 🔁 dans le tableau");
await pp.screenshot({ path: "/tmp/remediation-prof.png", fullPage: true });

ok(!erreurs.length, "aucune erreur JavaScript" + (erreurs.length ? " : " + erreurs.slice(0, 3).join(" | ") : ""));
await b.close();
console.log(echecs ? `${echecs} échec(s)` : "Remédiation : tout est bon");
process.exitCode = echecs ? 1 : 0;
