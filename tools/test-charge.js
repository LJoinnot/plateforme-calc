#!/usr/bin/env node
/*
 * test-charge.js — Mesure la tenue du vrai Apps Script quand toute une classe rend sa copie en même temps.
 *
 *   node tools/test-charge.js --url "https://script.google.com/macros/s/…/exec" --prof "XXXX-XXXX-XXXX" [--eleves 30]
 *
 * 1. crée N élèves fictifs dans la classe TEST-CHARGE ;
 * 2. ouvre l'épreuve fictive TEST-CHARGE pour 15 minutes (heure limite) ;
 * 3. chaque élève ouvre l'épreuve, puis les N copies sont rendues AU MÊME MOMENT, avec les mêmes réessais que le navigateur ;
 * 4. affiche les temps de réponse et les erreurs, ferme l'épreuve et efface tout ce qui concerne TEST-CHARGE.
 * À lancer en dehors des heures de cours : l'épreuve active du classeur est utilisée pendant le test.
 */
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, t) => (x.startsWith("--") ? a.concat([[x.slice(2), t[i + 1]]]) : a), []));
const URL_API = args.url, PROF = args.prof, N = Number(args.eleves || 30);
if (!URL_API || !PROF) { console.error("Usage : node tools/test-charge.js --url <URL /exec> --prof <code enseignant> [--eleves 30]"); process.exit(1); }
const crypto = globalThis.crypto || require("crypto").webcrypto;
const poste = "test-charge-" + Date.now().toString(36);

// Depuis la version 2026-12-12.4 : le code ne sert qu'à se connecter (jeton de session ensuite) et chaque élève
// fictif signe sa copie avec une clé ECDSA, comme le navigateur : la vérification des signatures est donc mesurée aussi.
const sessionsTest = {}, clesTest = {};
const b64uTest = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function cleTest(code) {
  if (!clesTest[code]) {
    const p = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
    const j = await crypto.subtle.exportKey("jwk", p.publicKey);
    clesTest[code] = { kid: "t" + Math.random().toString(36).slice(2, 12) + Date.now().toString(36), privee: p.privateKey, x: j.x, y: j.y };
  }
  return clesTest[code];
}
const signerTest = async (cle, t) => b64uTest(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cle.privee, new TextEncoder().encode(t)));
async function appeler(action, donnees, essais = 5) {
  if (action === "connexion" || !donnees.code) return appelerBrut(action, donnees, essais);
  const { code, exIdTest, ...d } = donnees;
  if (!sessionsTest[code]) {
    const c = await appelerBrut("connexion", { code }, essais);
    if (!c.json.ok) return c;
    sessionsTest[code] = c.json.jeton;
  }
  d.jeton = sessionsTest[code];
  if (action === "sommatif.ouvrir") {
    const c = await cleTest(code);
    Object.assign(d, { kid: c.kid, cle: { x: c.x, y: c.y }, sig: await signerTest(c, "ouvrir|" + exIdTest + "|" + c.kid + "|" + d.jeton) });
  } else if (action === "sommatif.rendre") {
    const c = await cleTest(code);
    const contenu = JSON.stringify({ reponses: d.reponses, journal: d.journal });
    delete d.reponses; delete d.journal;
    Object.assign(d, { kid: c.kid, contenu, sig: await signerTest(c, "rendre|" + d.exId + "|" + c.kid + "|" + contenu) });
  }
  return appelerBrut(action, d, essais);
}
async function appelerBrut(action, donnees, essais = 5) {
  let derniere;
  const t0 = Date.now();
  for (let i = 0; i < essais; i++) {
    try {
      const r = await fetch(URL_API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action, poste, ...donnees }), redirect: "follow" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const json = await r.json();
      if (!json.ok && json.temporaire) throw new Error(json.erreur);
      return { json, ms: Date.now() - t0, essais: i + 1 };
    } catch (e) {
      derniere = e;
      await new Promise((ok) => setTimeout(ok, 1000 * Math.pow(2, i) + Math.random() * 2000));
    }
  }
  return { json: { ok: false, erreur: "réseau : " + (derniere && derniere.message) }, ms: 0, essais };
}

(async () => {
  console.log(`Test de charge : ${N} copies simultanées sur ${URL_API.slice(0, 60)}…`);
  const etat = (await appeler("admin.etat", { code: PROF })).json;
  if (!etat.ok) { console.error("Code enseignant refusé :", etat.erreur); process.exit(1); }
  if (etat.ouvert) { console.error("Une épreuve est ouverte en ce moment : test refusé pour ne pas gêner les élèves."); process.exit(1); }
  const ancien = etat.config;
  const liste = Array.from({ length: N }, (_, i) => `Charge;Élève ${String(i + 1).padStart(2, "0")};TEST-CHARGE`).join("\n");
  const imp = (await appeler("admin.eleves.importer", { code: PROF, liste, classe: "TEST-CHARGE" })).json;
  if (!imp.ok) { console.error("Import impossible :", imp.erreur); process.exit(1); }
  const codes = imp.messages.map((m) => m.code);
  console.log(`${codes.length} élèves fictifs créés.`);
  const ouv = (await appeler("admin.config", { code: PROF, changements: { SommatifActif: "TEST-CHARGE", FinSommatif: new Date(Date.now() + 15 * 60000).toISOString(), CodeEpreuve: "NON", EtatSommatif: "OUVERT" } })).json;
  if (!ouv.ok) { console.error("Ouverture impossible :", ouv.erreur); process.exit(1); }
  await Promise.all(codes.map((code) => appeler("sommatif.ouvrir", { code, exIdTest: "TEST-CHARGE" })));
  console.log("Tous les élèves ont ouvert l'épreuve. Envoi simultané des copies…");
  const reponses = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ["D" + (i + 3), "=SOMME(B" + (i + 3) + ":C" + (i + 3) + ")"])); // copie fictive (aucune vraie réponse), corrigée comme une vraie
  const t0 = Date.now();
  const res = await Promise.all(codes.map((code, i) => appeler("sommatif.rendre", { code, exId: "TEST-CHARGE", reponses, journal: {}, idEnvoi: "charge-" + i + "-" + Date.now() })));
  const total = Date.now() - t0;
  const okRes = res.filter((r) => r.json.ok && r.json.enregistre);
  const ms = okRes.map((r) => r.ms).sort((a, b) => a - b);
  const q = (p) => ms.length ? ms[Math.min(ms.length - 1, Math.floor(p * ms.length))] : 0;
  console.log(`\nCopies enregistrées : ${okRes.length} / ${N} en ${(total / 1000).toFixed(1)} s`);
  console.log(`Temps de réponse : médiane ${q(0.5)} ms · 90 % ${q(0.9)} ms · max ${ms[ms.length - 1] || 0} ms`);
  console.log(`Réessais nécessaires : ${res.filter((r) => r.essais > 1).length} copie(s)`);
  res.filter((r) => !r.json.ok).forEach((r) => console.log("  ✘", r.json.erreur));
  const fin = (await appeler("admin.etat", { code: PROF })).json;
  console.log(`Copies visibles dans le classeur : ${fin.suivi ? fin.suivi.copies.filter((c) => c.classe === "TEST-CHARGE").length : "?"}`);
  // Remise en état
  await appeler("admin.config", { code: PROF, changements: { EtatSommatif: "FERME" } });
  await appeler("admin.config", { code: PROF, changements: { SommatifActif: ancien.SommatifActif, CodeEpreuve: ancien.CodeEpreuve || "OUI", FinSommatif: ancien.FinSommatif || "" } });
  const net = (await appeler("admin.test.nettoyer", { code: PROF, classe: "TEST-CHARGE" })).json;
  console.log(net.ok ? `Nettoyage : ${net.lignes} ligne(s) TEST-CHARGE effacée(s).` : "Nettoyage impossible : " + net.erreur);
  console.log(okRes.length === N ? "\n✔ Le classeur tient la charge." : "\n⚠ Des copies ont échoué : la file d'attente du navigateur les aurait renvoyées, mais regarde les erreurs ci-dessus.");
})();
