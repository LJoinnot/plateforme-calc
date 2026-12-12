/*
 * gas-harness.js — Simule Google Apps Script en local (Node.js) pour tester Code.gs
 * sans compte Google : classeur en mémoire, verrou, propriétés, ContentService.
 * Usage : const gas = require("./gas-harness")(); gas.post({action:"connexion", code:"…"})
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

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
    Date, JSON, Math, String, Number, Object, Array, RegExp, isNaN, parseInt, parseFloat,
  };
  context.globalThis = context;
  vm.createContext(context);
  const dir = path.join(__dirname, "..", "apps-script");
  // Exercices.gs (vrais corrigés, jamais versionné) s'il existe, sinon l'exemple du dépôt
  const exercices = fs.existsSync(path.join(dir, "Exercices.gs")) ? "Exercices.gs" : "Exercices.exemple.gs";
  for (const f of ["Engine.gs", exercices, "Entrainements.gs", "Cartes.gs", "Code.gs", "Boosters.gs", "Remediation.gs"]) {
    vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8"), context, { filename: f });
  }
  return {
    context,
    sheets,
    props,
    cache,
    journal,
    run: (fn, ...args) => context[fn](...args),
    post: (obj) => JSON.parse(context.doPost({ postData: { contents: JSON.stringify(obj) } }).getContent()),
    rows: (name) => (sheets[name] ? sheets[name].data.slice(1) : []),
  };
};
