/*
 * gas-harness.js — Simule Google Apps Script en local (Node.js) pour tester Code.gs
 * sans compte Google : classeur en mémoire, verrou, propriétés, ContentService.
 * Usage : const gas = require("./gas-harness")(); gas.post({action:"connexion", code:"…"})
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

function A1toRC(a1) {
  const m = /^([A-Z]+)([0-9]+)$/.exec(a1);
  let c = 0;
  for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64;
  return [parseInt(m[2], 10), c];
}

function makeSheet(name) {
  const data = []; // tableau de lignes (1-indexé via -1)
  const sheet = {
    name,
    data,
    getName: () => name,
    getLastRow: () => data.length,
    getLastColumn: () => data.reduce((m, r) => Math.max(m, r.length), 0),
    appendRow: (row) => { data.push(row.slice()); return sheet; },
    setFrozenRows: () => sheet,
    clear: () => { data.length = 0; return sheet; },
    deleteRow: (r) => { data.splice(r - 1, 1); return sheet; },
    getRange: (r, c, nr, nc) => {
      if (typeof r === "string") { [r, c] = A1toRC(r); nr = 1; nc = 1; }
      nr = nr || 1; nc = nc || 1;
      const range = {
        getValues: () => {
          const out = [];
          for (let i = 0; i < nr; i++) {
            const row = [];
            for (let j = 0; j < nc; j++) {
              const v = (data[r - 1 + i] || [])[c - 1 + j];
              row.push(v === undefined ? "" : v);
            }
            out.push(row);
          }
          return out;
        },
        setValues: (vals) => {
          for (let i = 0; i < nr; i++) {
            while (data.length < r + i) data.push([]);
            for (let j = 0; j < nc; j++) data[r - 1 + i][c - 1 + j] = vals[i][j];
          }
          return range;
        },
        setValue: (v) => range.setValues([[v]]),
        setFormula: (f) => range.setValues([[f]]),
        setFontWeight: () => range,
        setNumberFormat: () => range,
        setBackground: () => range,
        clearContent: () => { for (let i = 0; i < nr; i++) if (data[r - 1 + i]) for (let j = 0; j < nc; j++) data[r - 1 + i][c - 1 + j] = ""; data.splice(r - 1, nr); return range; },
      };
      return range;
    },
  };
  return sheet;
}

module.exports = function createHarness() {
  const sheets = {};
  const props = {};
  const cache = {};
  const journal = [];
  const SpreadsheetApp = {
    getActiveSpreadsheet: () => ({
      getSheetByName: (n) => sheets[n] || null,
      insertSheet: (n) => (sheets[n] = makeSheet(n)),
    }),
  };
  const context = {
    SpreadsheetApp,
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => (k in props ? props[k] : null),
      setProperty: (k, v) => { props[k] = String(v); },
      deleteProperty: (k) => { delete props[k]; },
      getProperties: () => Object.assign({}, props),
    }) },
    // Cache (sans expiration réelle) : suffit pour tester le blocage des connexions
    CacheService: { getScriptCache: () => ({ get: (k) => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: (k) => { delete cache[k]; } }) },
    Utilities: { sleep: () => {} },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (txt) => ({ txt, setMimeType() { return this; }, getContent() { return this.txt; } }),
    },
    Logger: { log: (m) => journal.push(m) },
    console,
    Date, JSON, Math, String, Number, Object, Array, RegExp, isNaN, parseInt, parseFloat, BigInt,
  };
  context.globalThis = context;
  vm.createContext(context);
  const dir = path.join(__dirname, "..", "apps-script");
  // Sous-dossier de chaque fichier serveur : noyau/ (commun à tous les modules) ou tableur/ (module Tableur)
  const SOUS_DOSSIER = { "TheorieEngine.gs": "theorie", "TheorieEntrainements.gs": "theorie", "CartesTheorie.gs": "theorie", "CartesClavierTexte.gs": "theorie", "CartesPresentations.gs": "theorie", "AstroPython.gs": "theorie", "CartesGalaxie4.gs": "theorie", "AstroReseau.gs": "theorie", "CartesReseau.gs": "theorie", "TheorieExercices.gs": "theorie", "Theorie.gs": "theorie", "WebEngine.gs": "html-css", "WebEntrainements.gs": "html-css", "WebExercices.gs": "html-css", "Web.gs": "html-css", "Engine.gs": "tableur", "Exercices.exemple.gs": "tableur", "Exercices.gs": "tableur", "Entrainements.gs": "tableur", "Cartes.gs": "noyau", "Crypto.gs": "noyau", "Code.gs": "noyau", "Boosters.gs": "noyau", "Remediation.gs": "noyau", "Cmd.gs": "cmd", "Academie.gs": "noyau", "Equipage.gs": "noyau", "Parchemin.gs": "noyau" };
  // Exercices.gs (vrais corrigés, jamais versionné) s'il existe, sinon l'exemple du dépôt
  const exercices = fs.existsSync(path.join(dir, "tableur", "Exercices.gs")) ? "Exercices.gs" : "Exercices.exemple.gs";
  // WebExercices.gs : corrigés privés du HTML/CSS (tools/corriges-web.js), jamais versionné
  const web = ["WebEngine.gs", "WebEntrainements.gs"].concat(fs.existsSync(path.join(dir, "html-css", "WebExercices.gs")) ? ["WebExercices.gs"] : [], ["Web.gs"]);
  // Le matériel / Logiciels et systèmes : TheorieExercices.gs = corrigés privés (tools/corriges-theorie.js), jamais versionné
  const theorie = ["TheorieEngine.gs", "AstroPython.gs", "AstroReseau.gs", "TheorieEntrainements.gs", "CartesTheorie.gs", "CartesClavierTexte.gs", "CartesPresentations.gs", "CartesGalaxie4.gs", "CartesReseau.gs"].concat(fs.existsSync(path.join(dir, "theorie", "TheorieExercices.gs")) ? ["TheorieExercices.gs"] : [], ["Theorie.gs"]);
  for (const f of ["Engine.gs", exercices, "Entrainements.gs", "Cartes.gs", "Crypto.gs", "Code.gs", "Boosters.gs", "Remediation.gs", "Cmd.gs", "Academie.gs", "Equipage.gs", "Parchemin.gs"].concat(web, theorie)) {
    vm.runInContext(fs.readFileSync(path.join(dir, SOUS_DOSSIER[f], f), "utf8"), context, { filename: f });
  }
  const brut = (obj) => JSON.parse(context.doPost({ postData: { contents: JSON.stringify(obj) } }).getContent());
  // Les tests écrivent { code: … } comme avant : le harnais se connecte pour eux (jeton de session, par code et par PC)
  // et signe les envois du sommatif avec une clé ECDSA propre à (code, épreuve, PC), comme le ferait le navigateur.
  const jetons = {}, cles = {};
  const sessionPour = (code, poste) => {
    const k = code + "|" + poste;
    if (!jetons[k]) { const r = brut({ action: "connexion", code, poste }); if (!r.ok) return null; jetons[k] = r.jeton; }
    return jetons[k];
  };
  const clePour = (code, exId, poste) => {
    const k = code + "|" + exId + "|" + poste;
    if (!cles[k]) {
      const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
      const jwk = publicKey.export({ format: "jwk" });
      cles[k] = { kid: "k" + crypto.randomBytes(9).toString("hex"), privateKey, x: jwk.x, y: jwk.y };
    }
    return cles[k];
  };
  const signer = (cle, texte) => crypto.sign("sha256", Buffer.from(texte, "utf8"), { key: cle.privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url");
  function post(obj) {
    obj = Object.assign({}, obj);
    obj.poste = obj.poste || "poste-test";
    const code = obj.code;
    if (obj.action === "connexion" || !code || obj.jeton) return brut(obj);
    delete obj.code;
    const jeton = sessionPour(code, obj.poste);
    if (!jeton) return brut(Object.assign({ jeton: "inconnu" }, obj));
    obj.jeton = jeton;
    const sign = obj.signer !== false; delete obj.signer;
    if (sign && /^sommatif\.(ouvrir|sauver|rendre)$/.test(obj.action)) {
      const exId = obj.action === "sommatif.ouvrir" ? String(context.lireConfig().SommatifActif || "") : String(obj.exId || "");
      const cle = clePour(code, exId, obj.poste);
      obj.kid = cle.kid;
      if (obj.action === "sommatif.ouvrir") { obj.cle = { x: cle.x, y: cle.y }; obj.sig = signer(cle, "ouvrir|" + exId + "|" + cle.kid + "|" + jeton); }
      else if (!obj.ping) {
        const d = {}; ["reponses", "miseEnForme", "journal", "auto"].forEach((f) => { if (f in obj) { d[f] = obj[f]; delete obj[f]; } });
        obj.contenu = JSON.stringify(d);
        obj.sig = signer(cle, obj.action.slice(9) + "|" + exId + "|" + cle.kid + "|" + obj.contenu);
      }
    }
    const r = brut(obj);
    if (!r.ok && r.session) { delete jetons[code + "|" + obj.poste]; delete obj.jeton; return post(Object.assign(obj, { code, signer: sign })); }
    return r;
  }
  return {
    context,
    sheets,
    props,
    cache,
    journal,
    run: (fn, ...args) => context[fn](...args),
    post,
    brut,
    signer,
    clePour,
    oublierSessions: () => { for (const k of Object.keys(jetons)) delete jetons[k]; },
    rows: (name) => (sheets[name] ? sheets[name].data.slice(1) : []),
  };
};
