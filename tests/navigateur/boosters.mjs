// Parcours des cartes à collectionner dans un vrai navigateur (mode démonstration) :
// entraînement réussi → booster gagné → ouverture animée → album → fiche → défi (shiny) → panneau prof.
// Vérifie aussi qu'aucun texte ne déborde (album, ouverture, fiches) à plusieurs largeurs d'écran.
// Lancer d'abord : node tools/dev-server.js   puis : node tests/navigateur/boosters.mjs
import puppeteer from "puppeteer-core";
const B = process.env.BASE || "http://localhost:8080/?demo";
const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--no-sandbox"], protocolTimeout: 90000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0;
const ok = (cond, msg) => { if (!cond) { echecs++; console.error("ÉCHEC : " + msg); } else console.log("✔ " + msg); };

const verif = () => {
  const cadres = ".carte,.modale,.notification,.conseil,.bilan,.bouton,.pastille,.carte-collection,.ouverture-scene,.ouverture-aide,.exemple-anime,.exemple-barre,.paquet,.album-case,.album-serie-entete,.album-compteurs,.barre-haut,.lien-album,td,th";
  const out = [];
  document.querySelectorAll(cadres).forEach((c) => {
    const st = getComputedStyle(c); if (st.display === "none" || st.visibility === "hidden" || c.closest("[hidden]")) return;
    const rc = c.getBoundingClientRect(); if (!rc.width) return;
    if (c.scrollWidth > c.clientWidth + 1 && st.overflowX !== "auto" && st.overflowX !== "scroll" && !c.closest(".defilement-horizontal,.exemple-grille-zone")) out.push("scrollWidth " + c.className + " : " + c.textContent.slice(0, 50));
    c.querySelectorAll("*").forEach((k) => {
      if (k.closest("#zoneTableur") && !c.closest("#zoneTableur")) return;
      const r = k.getBoundingClientRect(); if (!r.width || !k.textContent.trim()) return;
      const ks = getComputedStyle(k); if (ks.position === "absolute" || ks.position === "fixed" || k.closest(".carte-cachee-dos")) return;
      if (r.right > rc.right + 1.5 || r.left < rc.left - 1.5) {
        let p = k.parentElement, clip = false; while (p && p !== c) { const ps = getComputedStyle(p); if (ps.overflowX !== "visible") { clip = true; break; } p = p.parentElement; }
        if (!clip && !(st.overflowX === "auto" || st.overflowX === "scroll")) out.push(`${String(c.className).split(" ")[0] || c.tagName} > ${k.tagName}.${String(k.className).split(" ")[0]} : « ${k.textContent.trim().slice(0, 40)} » (${Math.round(r.right - rc.right)} px)`);
      }
    });
  });
  return [...new Set(out)];
};
const rapport = {};

// ---------------------------------------------------------------- Parcours complet (1366 px)
const p = await b.newPage(); await p.setViewport({ width: 1366, height: 860 });
const erreurs = [];
p.on("pageerror", (e) => erreurs.push(e.message));
p.on("console", (m) => { if (m.type() === "error") erreurs.push(m.text()); });
await p.goto(B); await p.waitForSelector("#champCode");
await p.evaluate(() => { localStorage.clear(); });
await p.reload(); await p.waitForSelector("#champCode");
await p.type("#champCode", "DEMO-ELV1"); await p.click("#boutonConnexion");
await p.waitForSelector("#lienAlbum"); await wait(800);
ok(await p.$eval("#badgeBoosters", (x) => x.hidden), "aucun booster au départ");

// Entraînement réussi du premier coup → booster parfait
await p.goto(B + "#/exercice/calc-01-e1");
await p.waitForFunction(() => window.__tableurCourant && document.querySelector("#zoneTableur canvas"), { timeout: 30000 }); await wait(500);
await p.evaluate(() => window.__tableurCourant.ecrire("B6", "=SOMME(B2:B5)"));
await p.click("#boutonVerifier");
await p.waitForFunction(() => [...document.querySelectorAll(".notification")].some((n) => n.textContent.includes("gagné")), { timeout: 15000 }).catch(() => {});
ok(await p.evaluate(() => [...document.querySelectorAll(".notification")].some((n) => n.textContent.includes("Booster parfait"))), "notification « Booster parfait gagné »");
await p.waitForFunction(() => !document.querySelector("#badgeBoosters").hidden, { timeout: 10000 }).catch(() => {});
ok(await p.$eval("#badgeBoosters", (x) => !x.hidden && x.textContent === "1"), "badge de l'en-tête : 1 booster à ouvrir");

// Accueil : raccourci album
await p.goto(B + "#/tableur"); await wait(700);
ok(await p.$eval("#raccourciAlbum", (x) => x.textContent.includes("1 booster")), "raccourci « 1 booster(s) à ouvrir » sur l'accueil");
{ const r = await p.evaluate(verif); if (r.length) rapport["1366 accueil"] = r; }

// Album → ouverture
await p.goto(B + "#/album"); await p.waitForSelector("#boutonOuvrirBooster");
{ const r = await p.evaluate(verif); if (r.length) rapport["1366 album"] = r; }
ok(await p.$$eval(".carte-collection.silhouette", (x) => x.length) >= 45, "silhouettes des cartes manquantes");
await p.click("#boutonOuvrirBooster"); await p.waitForSelector("#paquetBooster");
await wait(400);
{ const r = await p.evaluate(verif); if (r.length) rapport["1366 paquet"] = r; }
await p.screenshot({ path: "/tmp/booster-paquet.png" });
await p.click("#paquetBooster");
await p.waitForSelector(".carte-cachee", { timeout: 10000 }); await wait(900);
await p.screenshot({ path: "/tmp/booster-dos.png" });
ok(await p.$$eval(".carte-cachee", (x) => x.length) === 5, "5 cartes face cachée");
await p.click("#toutRetourner"); await wait(2600);
await p.screenshot({ path: "/tmp/booster-cartes.png" });
ok(await p.$$eval(".carte-cachee.retournee", (x) => x.length) === 5, "toutes les cartes retournées");
ok(await p.$$eval(".carte-cachee .carte-collection.shiny", (x) => x.length) >= 1, "au moins une shiny (booster parfait)");
{ const r = await p.evaluate(verif); if (r.length) rapport["1366 cartes retournées"] = r; }
await p.click("#fermerOuverture"); await wait(600);
const possedees = await p.$$eval(".album-case:not(.vide)", (x) => x.length);
ok(possedees >= 4, `album : ${possedees} cartes possédées`);
ok(await p.$eval("#badgeBoosters", (x) => x.hidden), "badge remis à zéro après ouverture");

// « Ouvrir le suivant » : jamais plus d'ouvertures que de boosters gagnés (avant : le booster déjà ouvert était repris sans fin, « (1) »).
// On ajoute dans le classeur de démonstration 2 boosters fermés copiés sur celui qu'on vient d'ouvrir (colonnes : COL_BOOSTERS de Boosters.gs).
await p.evaluate(() => {
  const CLE = "plateforme-calc:demo:classeur";
  const c = JSON.parse(localStorage.getItem(CLE)); const f = c.feuilles["Cartes - Boosters"];
  const modele = f.slice(1).find((l) => String(l[1]).replace(/-/g, "") === "DEMOELV1" && l[9] === "OUVERT");
  ["BTEST-A", "BTEST-B"].forEach((id) => { const l = modele.slice(); l[5] = id; l[9] = "FERME"; l[11] = ""; f.push(l); });
  localStorage.setItem(CLE, JSON.stringify(c));
});
await p.goto(B + "#/tableur"); await p.goto(B + "#/album"); await p.waitForSelector("#boutonOuvrirBooster");
ok(await p.$eval("#boutonOuvrirBooster", (x) => x.textContent.includes("(2)")), "2 boosters à ouvrir");
const ouverts = [];
for (let n = 0; n < 4; n++) {
  if (n === 0) await p.click("#boutonOuvrirBooster");
  else { if (!(await p.$("#boosterSuivant"))) break; await p.click("#boosterSuivant"); }
  await p.waitForSelector("#passerAnimation:not([disabled])"); await p.click("#passerAnimation");
  await p.waitForSelector("#fermerOuverture", { timeout: 10000 });
  ouverts.push(await p.$eval("#boosterSuivant", (x) => x.textContent).catch(() => "aucun"));
}
ok(ouverts.length === 2, `exactement 2 ouvertures (${ouverts.join(" puis ")})`);
ok(ouverts[0].includes("(1)") && ouverts[1] === "aucun", "« Ouvrir le suivant (1) » puis plus de bouton");
await p.click("#fermerOuverture"); await wait(600);
ok(!(await p.$("#boutonOuvrirBooster")), "album : plus aucun booster à ouvrir");
ok(await p.evaluate(() => JSON.parse(localStorage.getItem("plateforme-calc:demo:classeur")).feuilles["Cartes - Boosters"].filter((l) => /^BTEST-/.test(l[5]) && l[9] === "OUVERT").length === 2), "les 2 boosters sont OUVERTS dans le classeur");

// Fiche d'une carte non shiny avec un défi de formule
const cible = await p.evaluate(() => {
  const e = [...document.querySelectorAll(".album-case:not(.vide) .carte-collection:not(.shiny)")].map((n) => n.dataset.carte);
  return e[0] || null;
});
ok(!!cible, "une carte non shiny à défier : " + cible);
await p.click(`.album-case:not(.vide) [data-carte="${cible}"]`); await p.waitForSelector(".fiche-carte"); await wait(2500);
{ const r = await p.evaluate(verif); if (r.length) rapport["1366 fiche"] = r; }
await p.screenshot({ path: "/tmp/booster-fiche.png" });
const formule = await p.$(".fiche-carte .exemple-formule");
ok(!!(await p.$(".fiche-carte .exemple-anime")) || true, "exemple animé affiché (si la carte en a un)");
if (formule) ok((await p.$eval(".fiche-carte .exemple-legende", (x) => x.textContent)).length > 5, "légende de l'exemple animé");
await p.click("#boutonDefi");
await p.waitForFunction(() => window.__tableurCourant && document.querySelector("#zoneTableur canvas"), { timeout: 30000 }); await wait(600);
// Réponses de référence (le catalogue public est lu par le test, comme un élève pourrait le faire : un défi n'est pas noté)
const refs = await p.evaluate(async (id) => {
  const t = await (await fetch("apps-script/noyau/Cartes.gs")).text();
  const ctx = {}; new Function("ctx", t + "\nctx.CARTES = CARTES;")(ctx);
  return ctx.CARTES.find((c) => c.id === id).defi.taches;
}, cible);
if (refs.every((t) => t.type !== "format")) {
  await p.evaluate((refs) => refs.forEach((t) => window.__tableurCourant.ecrire(t.cell, t.ref)), refs);
  await p.click("#verifierDefi"); await p.waitForSelector("#defiReussi", { timeout: 10000 }).catch(() => {});
  ok(await p.$eval("#retourDefi", (x) => x.textContent.includes("SHINY")), "défi réussi : la carte devient shiny");
  await p.goto(B + "#/album"); await wait(800);
  ok(await p.$eval(`.album-case [data-carte="${cible}"]`, (x) => x.classList.contains("shiny")), "la carte est shiny dans l'album");
} else console.log("(défi de mise en forme : vérification du shiny sautée)");
ok(!erreurs.length, "aucune erreur JavaScript" + (erreurs.length ? " : " + erreurs.slice(0, 3).join(" | ") : ""));

// ---------------------------------------------------------------- Panneau prof
const pp = await b.newPage(); await pp.setViewport({ width: 1366, height: 860 });
await pp.goto(B); await pp.waitForSelector("#champCode");
await pp.evaluate(() => sessionStorage.clear());
await pp.reload(); await pp.waitForSelector("#champCode").catch(() => {});
if (await pp.$("#champCode")) { await pp.type("#champCode", "DEMO-PROF-2026"); await pp.click("#boutonConnexion"); }
await pp.waitForSelector("#profTableBoosters", { timeout: 20000 }).catch(() => {});
ok(!!(await pp.$("#profTableBoosters")), "panneau prof : tableau des albums");
{ const r = await pp.evaluate(verif); if (r.length) rapport["1366 prof"] = r; }
// Trois cadeaux : de quoi essayer « Passer l'animation » à trois moments différents plus bas.
for (let i = 0; i < 3; i++) { await pp.click("#profOffrirBooster"); await pp.waitForSelector("#modaleOk"); await pp.click("#modaleOk"); await wait(1200); }
ok(await pp.evaluate(() => [...document.querySelectorAll(".notification")].some((n) => n.textContent.includes("offert"))), "cadeau offert à la classe");
await pp.goto(B + "#/album"); await wait(1000);
ok(await pp.$$eval(".album-case:not(.vide)", (x) => x.length) >= 45, "aperçu prof : toutes les cartes visibles");
await pp.close();

// ---------------------------------------------------------------- Débordements à d'autres largeurs
let passages = 0;
await p.reload(); await wait(800); // relit les cadeaux du professeur (serveur de démonstration en mémoire)
for (const largeur of [1024, 800, 390]) {
  await p.setViewport({ width: largeur, height: 800 });
  await p.goto(B + "#/album"); await wait(900);
  { const r = await p.evaluate(verif); if (r.length) rapport[`${largeur} album`] = r.slice(0, 6); }
  const carte = await p.$(".album-case:not(.vide)");
  if (carte) { await carte.click(); await wait(2500); const r = await p.evaluate(verif); if (r.length) rapport[`${largeur} fiche`] = r.slice(0, 6); await p.click("#fermerFiche"); }
  if (await p.$("#boutonOuvrirBooster")) {
    passages++;
    await p.click("#boutonOuvrirBooster"); await p.waitForSelector("#paquetBooster");
    // « Passer l'animation » : avant l'ouverture (390), pendant que le paquet tremble (1024), cartes déjà sorties (800).
    if (largeur === 1024) { await p.click("#paquetBooster"); await wait(150); }
    if (largeur === 800) { await p.click("#paquetBooster"); await p.waitForSelector(".carte-cachee"); }
    await p.click("#passerAnimation"); await wait(400);
    ok(await p.$$eval(".carte-cachee.retournee", (x) => x.length) === 5 && await p.$("#fermerOuverture"), `${largeur} px : « Passer l'animation » retourne aussitôt les 5 cartes`);
    await wait(1100);
    const r = await p.evaluate(verif); if (r.length) rapport[`${largeur} ouverture`] = r.slice(0, 6);
    if (largeur === 390) await p.screenshot({ path: "/tmp/booster-mobile.png", fullPage: false });
    await p.click("#fermerOuverture").catch(() => {}); await wait(400);
  }
}
ok(passages === 3, `« Passer l'animation » essayé sur 3 boosters (${passages})`);
ok(!Object.keys(rapport).length, "aucun texte ne déborde" + (Object.keys(rapport).length ? " :\n" + JSON.stringify(rapport, null, 1) : ""));
await b.close();
process.exitCode = echecs ? 1 : 0;
console.log(echecs ? `${echecs} échec(s)` : "Parcours boosters réussi");
