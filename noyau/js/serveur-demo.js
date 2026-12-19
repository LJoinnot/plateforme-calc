/*
 * serveur-demo.js — MODE DÉMONSTRATION (tant que l'URL Apps Script n'est pas configurée).
 * Exécute le VRAI code du serveur (apps-script/*.gs) dans le navigateur, avec un « classeur »
 * enregistré dans ce navigateur (localStorage). La correction automatique fonctionne donc
 * exactement comme en production, mais les résultats ne quittent pas l'ordinateur.
 * Seuls les exercices d'exemple (publics) sont utilisés. Dès que config.js contient l'URL /exec,
 * ce mode est désactivé et plus rien de ceci n'est chargé.
 */
const CLE = "plateforme-calc:demo:classeur";
export const CODES_DEMO = { prof: "DEMO-PROF-2026", eleves: [["DEMO-ELV1", "Dupont", "Camille", "3TID"], ["DEMO-ELV2", "Martin", "Léa", "3TID"]] };

let serveur = null;

function charger() { try { return JSON.parse(localStorage.getItem(CLE)) || { feuilles: {}, props: {}, cache: {} }; } catch (e) { return { feuilles: {}, props: {}, cache: {} }; } }

function feuille(etat, nom) {
  const data = etat.feuilles[nom];
  const sh = {
    getLastRow: () => data.length,
    getLastColumn: () => data.reduce((m, r) => Math.max(m, r.length), 0),
    appendRow: (row) => { data.push(row.map((v) => (v instanceof Date ? v.toISOString() : v))); return sh; },
    setFrozenRows: () => sh,
    clear: () => { data.length = 0; return sh; },
    deleteRow: (r) => { data.splice(r - 1, 1); return sh; },
    getRange: (r, c, nr = 1, nc = 1) => {
      if (typeof r === "string") { const m = /^([A-Z]+)(\d+)$/.exec(r); c = m[1].charCodeAt(0) - 64; r = Number(m[2]); }
      const range = {
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = (data[r - 1 + i] || [])[c - 1 + j]; return v === undefined ? "" : v; })),
        setValues: (vals) => { for (let i = 0; i < nr; i++) { while (data.length < r + i) data.push([]); for (let j = 0; j < nc; j++) { const v = vals[i][j]; data[r - 1 + i][c - 1 + j] = v instanceof Date ? v.toISOString() : v; } } return range; },
        setValue: (v) => range.setValues([[v]]),
        setFormula: () => range,
        setFontWeight: () => range,
        setNumberFormat: () => range,
        setBackground: () => range,
        clearContent: () => { data.splice(r - 1, nr); return range; },
      };
      return range;
    },
  };
  return sh;
}

async function creer() {
  // Exercices.gs (corrigés privés, jamais publiés) n'existe que sur le PC de développement ; en ligne, l'exemple public
  // n'a aucune réponse : la démonstration montre les exercices mais ne peut pas les corriger.
  const exercices = await fetch("apps-script/tableur/Exercices.gs", { cache: "no-cache" }).then((r) => (r.ok ? r.text() : null)).catch(() => null);
  const sources = await Promise.all(["apps-script/tableur/Engine.gs", exercices ? null : "apps-script/tableur/Exercices.exemple.gs", "apps-script/tableur/Entrainements.gs", "apps-script/noyau/Cartes.gs", "apps-script/noyau/Crypto.gs", "apps-script/noyau/Code.gs", "apps-script/noyau/Boosters.gs", "apps-script/noyau/Remediation.gs", "apps-script/cmd/Cmd.gs", "apps-script/noyau/Academie.gs", "apps-script/noyau/Equipage.gs", "apps-script/noyau/Parchemin.gs", "apps-script/html-css/WebEngine.gs", "apps-script/html-css/WebEntrainements.gs"].map((f) => (f ? fetch(f, { cache: "no-cache" }).then((r) => r.text()) : exercices)));
  // Module HTML et CSS : corrigés privés (PC de développement seulement), puis Web.gs
  const exercicesWeb = await fetch("apps-script/html-css/WebExercices.gs", { cache: "no-cache" }).then((r) => (r.ok ? r.text() : "")).catch(() => "");
  sources.push(exercicesWeb, await fetch("apps-script/html-css/Web.gs", { cache: "no-cache" }).then((r) => r.text()));
  // Le matériel / Logiciels et systèmes : moteur, entraînements, cartes, corrigés privés (PC de développement seulement), serveur
  const exercicesTheorie = await fetch("apps-script/theorie/TheorieExercices.gs", { cache: "no-cache" }).then((r) => (r.ok ? r.text() : "")).catch(() => "");
  sources.push(...(await Promise.all(["TheorieEngine.gs", "AstroPython.gs", "AstroReseau.gs", "TheorieEntrainements.gs", "CartesTheorie.gs", "CartesClavierTexte.gs", "CartesPresentations.gs", "CartesGalaxie4.gs", "CartesReseau.gs"].map((f) => fetch("apps-script/theorie/" + f, { cache: "no-cache" }).then((r) => r.text())))),
    exercicesTheorie, await fetch("apps-script/theorie/Theorie.gs", { cache: "no-cache" }).then((r) => r.text()));
  const etat = charger();
  const sauver = () => localStorage.setItem(CLE, JSON.stringify(etat));
  const SpreadsheetApp = { getActiveSpreadsheet: () => ({
    getSheetByName: (n) => (etat.feuilles[n] ? feuille(etat, n) : null),
    insertSheet: (n) => { etat.feuilles[n] = []; return feuille(etat, n); },
  }) };
  const fakes = {
    SpreadsheetApp,
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => (k in etat.props ? etat.props[k] : null),
      setProperty: (k, v) => { etat.props[k] = String(v); },
      deleteProperty: (k) => { delete etat.props[k]; },
      getProperties: () => Object.assign({}, etat.props),
    }) },
    // Cache avec expiration (jetons de session, blocages), gardé avec le classeur de démonstration
    CacheService: { getScriptCache: () => ({
      get: (k) => { const e = (etat.cache || {})[k]; if (!e) return null; if (e.f < Date.now()) { delete etat.cache[k]; return null; } return e.v; },
      put: (k, v, s) => { etat.cache = etat.cache || {}; etat.cache[k] = { v: String(v), f: Date.now() + (s || 600) * 1000 }; },
      remove: (k) => { if (etat.cache) delete etat.cache[k]; },
    }) },
    Utilities: { sleep: () => {}, getUuid: () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36) + Math.random().toString(36).slice(2)) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t) => ({ t, setMimeType() { return this; }, getContent() { return this.t; } }) },
    Logger: { log() {} },
  };
  // Le moteur est déjà chargé par la page (window.CalcEngine) : on n'exécute que l'exemple d'exercices et Code.gs.
  const corps = sources.slice(1).join("\n") + "\nreturn { doPost, initialiserClasseur, ecrireConfig, ajouterLigne, lignes };";
  const api = new Function(...Object.keys(fakes), corps)(...Object.values(fakes));
  if (!etat.feuilles["Configuration"]) {
    api.initialiserClasseur();
    api.ecrireConfig("CodeProfesseur", CODES_DEMO.prof);
    api.ecrireConfig("UrlSite", location.origin + location.pathname);
    CODES_DEMO.eleves.forEach(([code, nom, prenom, classe]) => api.ajouterLigne("Élèves", [code, nom, prenom, classe, "OUI", new Date()]));
    sauver();
  }
  return {
    post(objet) {
      // Relire le classeur à chaque requête : un autre onglet (le professeur) a pu le modifier
      const frais = charger();
      if (frais.feuilles["Configuration"]) { etat.feuilles = frais.feuilles; etat.props = frais.props; etat.cache = frais.cache || {}; }
      const rep = api.doPost({ postData: { contents: JSON.stringify(objet) } }).getContent();
      Object.keys(etat.cache || {}).forEach((k) => { if (etat.cache[k].f < Date.now()) delete etat.cache[k]; });
      sauver();
      return JSON.parse(rep);
    },
  };
}

export async function appelerDemo(objet) {
  if (!serveur) serveur = await creer();
  await new Promise((ok) => setTimeout(ok, 150)); // petit délai réaliste
  return serveur.post(objet);
}

export function reinitialiserDemo() { localStorage.removeItem(CLE); serveur = null; }
