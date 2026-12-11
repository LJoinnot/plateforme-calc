// Plateforme-tout-en-un.gs — À COLLER TEL QUEL dans Apps Script (fichier Code.gs). Généré par tools/sync-engine.js.
// Pour vos vraies épreuves : modifiez la partie « Exercices » directement dans Apps Script, jamais dans le dépôt public.

// ===== Engine.gs =====
// Engine.gs — COPIE AUTOMATIQUE de js/engine/calc-engine.js (ne pas modifier ici : lancer tools/sync-engine.js)
/*
 * calc-engine.js — Moteur de formules « façon LibreOffice Calc » (syntaxe française).
 *
 * Ce fichier est PARTAGÉ entre :
 *   - le site (chargé par <script src="js/engine/calc-engine.js">) ;
 *   - Google Apps Script (copie identique dans apps-script/Engine.gs).
 * Il ne doit donc utiliser ni DOM, ni modules ES, ni API spécifique au navigateur.
 *
 * Fonctions principales exposées dans l'objet global CalcEngine :
 *   - parse(formule)                    → arbre syntaxique (ou exception CalcSyntaxError)
 *   - evaluate(formule, grille, options) → valeur calculée
 *   - gradeTasks(tâches, réponses, grille, options) → correction détaillée
 *   - diagnose(formule)                 → conseils pédagogiques (erreurs fréquentes)
 *   - frToEn / enToFr                   → traduction pour l'affichage dans Univer
 *
 * Aucune réponse attendue n'est stockée ici : les corrigés vivent dans le contenu
 * d'entraînement (sans enjeu) ou dans Apps Script (formatif, sommatif).
 */
(function (root) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Erreurs Calc
  // ---------------------------------------------------------------------------
  var ERR = {
    VALUE: "#VALEUR!",
    NA: "#N/D",
    DIV0: "#DIV/0!",
    NAME: "#NOM?",
    REF: "#REF!",
    NUM: "#NOMBRE!",
    CIRC: "Err:522",
    SYNTAX: "Err:501",
    PAREN: "Err:508",
  };

  function CalcError(code, detail) {
    this.code = code;
    this.detail = detail || "";
  }
  CalcError.prototype.toString = function () { return this.code; };

  function CalcSyntaxError(message, position) {
    this.message = message;
    this.position = position;
    this.code = ERR.SYNTAX;
  }

  function isError(v) { return v instanceof CalcError; }

  // ---------------------------------------------------------------------------
  // 2. Références de cellules
  // ---------------------------------------------------------------------------
  function colToIndex(col) {
    var n = 0;
    for (var i = 0; i < col.length; i++) n = n * 26 + (col.charCodeAt(i) - 64);
    return n - 1;
  }
  function indexToCol(idx) {
    var s = "";
    idx += 1;
    while (idx > 0) { var m = (idx - 1) % 26; s = String.fromCharCode(65 + m) + s; idx = Math.floor((idx - 1) / 26); }
    return s;
  }
  var REF_RE = /^\$?([A-Z]{1,3})\$?([0-9]{1,7})$/;
  function parseRef(ref) {
    var m = REF_RE.exec(String(ref).toUpperCase());
    if (!m) return null;
    return { col: colToIndex(m[1]), row: parseInt(m[2], 10) - 1 };
  }
  function refName(row, col) { return indexToCol(col) + (row + 1); }

  // ---------------------------------------------------------------------------
  // 3. Dates (numéros de série comme Calc : 0 = 30/12/1899)
  // ---------------------------------------------------------------------------
  var MS_DAY = 86400000;
  var EPOCH = Date.UTC(1899, 11, 30);
  function dateToSerial(y, m, d) { return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / MS_DAY); }
  function serialToParts(serial) {
    var dt = new Date(EPOCH + Math.floor(serial) * MS_DAY);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
  }
  function todaySerial() {
    var now = new Date();
    return dateToSerial(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }

  // ---------------------------------------------------------------------------
  // 4. Noms de fonctions FR ↔ EN (pour Univer, dont le moteur est en anglais)
  // ---------------------------------------------------------------------------
  var FR_EN = {
    "SOMME": "SUM", "MOYENNE": "AVERAGE", "MIN": "MIN", "MAX": "MAX", "NB": "COUNT", "NBVAL": "COUNTA",
    "NB.VIDE": "COUNTBLANK", "ARRONDI": "ROUND", "ARRONDI.SUP": "ROUNDUP", "ARRONDI.INF": "ROUNDDOWN",
    "ABS": "ABS", "ENT": "INT", "PRODUIT": "PRODUCT", "MOD": "MOD", "PUISSANCE": "POWER", "RACINE": "SQRT",
    "SI": "IF", "ET": "AND", "OU": "OR", "NON": "NOT", "VRAI": "TRUE", "FAUX": "FALSE", "SIERREUR": "IFERROR",
    "NB.SI": "COUNTIF", "SOMME.SI": "SUMIF", "MOYENNE.SI": "AVERAGEIF", "NB.SI.ENS": "COUNTIFS", "SOMME.SI.ENS": "SUMIFS",
    "RECHERCHEV": "VLOOKUP", "RECHERCHEH": "HLOOKUP", "INDEX": "INDEX", "EQUIV": "MATCH",
    "GAUCHE": "LEFT", "DROITE": "RIGHT", "STXT": "MID", "NBCAR": "LEN", "MAJUSCULE": "UPPER", "MINUSCULE": "LOWER",
    "NOMPROPRE": "PROPER", "CONCATENER": "CONCATENATE", "CONCAT": "CONCAT", "SUPPRESPACE": "TRIM", "TEXTE": "TEXT",
    "AUJOURDHUI": "TODAY", "DATE": "DATE", "ANNEE": "YEAR", "MOIS": "MONTH", "JOUR": "DAY",
    "RANG": "RANK",
  };
  var EN_FR = {};
  Object.keys(FR_EN).forEach(function (k) { EN_FR[FR_EN[k]] = k; });

  // ---------------------------------------------------------------------------
  // 5. Analyse lexicale
  // ---------------------------------------------------------------------------
  // mode "fr" : séparateur d'arguments « ; », décimale « , »
  // mode "en" : séparateur « , », décimale « . »
  function tokenize(src, mode) {
    mode = mode || "fr";
    var argSep = mode === "fr" ? ";" : ",";
    var dec = mode === "fr" ? "," : ".";
    var tokens = [];
    var i = 0;
    while (i < src.length) {
      var c = src[i];
      if (c === " " || c === "\t" || c === "\n" || c === " ") {
        tokens.push({ t: "ws", v: c, p: i }); i++; continue;
      }
      if (c === '"') {
        var j = i + 1, s = "";
        while (j < src.length) {
          if (src[j] === '"') { if (src[j + 1] === '"') { s += '"'; j += 2; continue; } break; }
          s += src[j]; j++;
        }
        if (j >= src.length) throw new CalcSyntaxError("Guillemet fermant manquant", i);
        tokens.push({ t: "str", v: s, p: i }); i = j + 1; continue;
      }
      if (/[0-9]/.test(c) || (c === dec && /[0-9]/.test(src[i + 1] || ""))) {
        // Une référence comme A1 commence par une lettre ; ici c'est un nombre.
        var m = new RegExp("^[0-9]*(\\" + dec + "[0-9]+)?([eE][+-]?[0-9]+)?").exec(src.slice(i));
        var raw = m[0];
        tokens.push({ t: "num", v: parseFloat(raw.replace(dec, ".")), raw: raw, p: i });
        i += raw.length; continue;
      }
      if (c === "#") {
        var em = /^#(VALEUR!|N\/D|DIV\/0!|NOM\?|REF!|NOMBRE!|VALUE!|N\/A|NAME\?|NUM!)/i.exec(src.slice(i));
        if (em) { tokens.push({ t: "errlit", v: em[0].toUpperCase(), p: i }); i += em[0].length; continue; }
      }
      if (/[A-Za-z_$À-ÿ]/.test(c)) {
        var w = /^[A-Za-z_$À-ÿ][A-Za-z0-9_.$À-ÿ]*/.exec(src.slice(i))[0];
        // Plage A1:B5 ?
        var rm = /^(\$?[A-Za-z]{1,3}\$?[0-9]{1,7})(:(\$?[A-Za-z]{1,3}\$?[0-9]{1,7}))?/.exec(src.slice(i));
        if (rm && rm[0].length >= w.length && REF_RE.test(rm[1].toUpperCase())) {
          if (rm[3]) { tokens.push({ t: "range", v: rm[0].toUpperCase(), a: rm[1].toUpperCase(), b: rm[3].toUpperCase(), p: i }); }
          else { tokens.push({ t: "ref", v: rm[1].toUpperCase(), p: i }); }
          i += rm[0].length; continue;
        }
        // Nom de fonction ou constante (on regarde si une parenthèse suit, en sautant les espaces)
        var k = i + w.length, spaces = 0;
        while (src[k] === " ") { k++; spaces++; }
        if (src[k] === "(") tokens.push({ t: "func", v: w.toUpperCase(), raw: w, spacesBeforeParen: spaces, p: i });
        else tokens.push({ t: "name", v: w.toUpperCase(), raw: w, p: i });
        i += w.length; continue;
      }
      if (c === "(" || c === ")") { tokens.push({ t: c, v: c, p: i }); i++; continue; }
      if (c === argSep) { tokens.push({ t: "sep", v: c, p: i }); i++; continue; }
      if (c === "<" || c === ">") {
        var two = src.substr(i, 2);
        if (two === "<=" || two === ">=" || two === "<>") { tokens.push({ t: "op", v: two, p: i }); i += 2; continue; }
        tokens.push({ t: "op", v: c, p: i }); i++; continue;
      }
      if ("+-*/^&=%".indexOf(c) >= 0) { tokens.push({ t: "op", v: c, p: i }); i++; continue; }
      if (c === ":") { tokens.push({ t: "colon", v: c, p: i }); i++; continue; }
      // Caractère inconnu (par ex. « , » en mode fr hors nombre)
      tokens.push({ t: "bad", v: c, p: i }); i++;
    }
    return tokens;
  }

  // ---------------------------------------------------------------------------
  // 6. Analyse syntaxique (Pratt)
  // ---------------------------------------------------------------------------
  var BINARY = { "=": 1, "<>": 1, "<": 1, ">": 1, "<=": 1, ">=": 1, "&": 2, "+": 3, "-": 3, "*": 4, "/": 4, "^": 5 };

  function parse(formula) {
    var src = String(formula == null ? "" : formula);
    if (src.charAt(0) === "=") src = src.slice(1);
    var all = tokenize(src, "fr");
    var tokens = all.filter(function (t) { return t.t !== "ws"; });
    var pos = 0;
    function peek() { return tokens[pos]; }
    function next() { return tokens[pos++]; }
    function expect(type, msg) {
      var t = next();
      if (!t || t.t !== type) throw new CalcSyntaxError(msg, t ? t.p : src.length);
      return t;
    }
    function parseExpr(minPrec) {
      var left = parseUnary();
      for (;;) {
        var t = peek();
        if (!t) break;
        if (t.t === "op" && t.v === "%") { next(); left = { k: "pct", a: left }; continue; }
        if (t.t !== "op" || !BINARY[t.v] || BINARY[t.v] < minPrec) break;
        next();
        var prec = BINARY[t.v];
        var right = parseExpr(t.v === "^" ? prec : prec + 1);
        left = { k: "bin", op: t.v, a: left, b: right };
      }
      return left;
    }
    function parseUnary() {
      var t = peek();
      if (t && t.t === "op" && (t.v === "-" || t.v === "+")) {
        next();
        var a = parseUnary(); // Comme Calc : -2^2 = 4 (le signe s'applique avant la puissance)
        return t.v === "-" ? { k: "neg", a: a } : a;
      }
      return parsePrimary();
    }
    function parsePrimary() {
      var t = next();
      if (!t) throw new CalcSyntaxError("Formule incomplète", src.length);
      switch (t.t) {
        case "num": return { k: "num", v: t.v };
        case "str": return { k: "str", v: t.v };
        case "errlit": return { k: "err", v: t.v };
        case "ref": return { k: "ref", v: t.v };
        case "range": return { k: "range", a: t.a, b: t.b, v: t.v };
        case "name":
          if (t.v === "VRAI") return { k: "bool", v: true };
          if (t.v === "FAUX") return { k: "bool", v: false };
          return { k: "badname", v: t.raw };
        case "func": {
          expect("(", "Parenthèse ouvrante attendue après " + t.raw);
          var args = [];
          if (peek() && peek().t === ")") { next(); return { k: "call", name: t.v, raw: t.raw, args: args }; }
          for (;;) {
            if (peek() && (peek().t === "sep" || peek().t === ")")) args.push({ k: "empty" });
            else args.push(parseExpr(1));
            var n = next();
            if (!n) throw new CalcSyntaxError("Parenthèse fermante manquante", src.length);
            if (n.t === ")") break;
            if (n.t !== "sep") throw new CalcSyntaxError("Séparateur « ; » attendu entre les arguments", n.p);
          }
          return { k: "call", name: t.v, raw: t.raw, args: args };
        }
        case "(": {
          var e = parseExpr(1);
          expect(")", "Parenthèse fermante manquante");
          return e;
        }
        default:
          throw new CalcSyntaxError("Caractère inattendu « " + t.v + " »", t.p);
      }
    }
    if (!tokens.length) throw new CalcSyntaxError("Formule vide", 0);
    var ast = parseExpr(1);
    if (pos < tokens.length) {
      var extra = tokens[pos];
      if (extra.t === ")") throw new CalcSyntaxError("Parenthèse fermante en trop", extra.p);
      throw new CalcSyntaxError("Caractère inattendu « " + extra.v + " »", extra.p);
    }
    return ast;
  }

  // ---------------------------------------------------------------------------
  // 7. Grille et évaluation
  // ---------------------------------------------------------------------------
  // Une grille est un objet { "A1": valeur, "B6": "=SOMME(B2:B5)", ... }.
  // Valeurs possibles : nombre, texte, booléen, {d:"AAAA-MM-JJ"} (date), ou formule "=…".
  function normalizeInput(v) {
    if (v && typeof v === "object" && typeof v.d === "string") {
      var p = v.d.split("-");
      return dateToSerial(+p[0], +p[1], +p[2]);
    }
    return v;
  }

  function gridFromRows(rows, origin) {
    var o = parseRef(origin || "A1");
    var g = {};
    for (var r = 0; r < rows.length; r++) {
      for (var c = 0; c < rows[r].length; c++) {
        var v = rows[r][c];
        if (v === "" || v === null || v === undefined) continue;
        g[refName(o.row + r, o.col + c)] = v;
      }
    }
    return g;
  }

  function Context(grid, options) {
    this.grid = grid;
    this.today = (options && options.today) || todaySerial();
    this.cache = {};
    this.stack = {};
  }
  Context.prototype.cell = function (ref) {
    var key = ref.replace(/\$/g, "").toUpperCase();
    if (Object.prototype.hasOwnProperty.call(this.cache, key)) return this.cache[key];
    var raw = this.grid[key];
    var val;
    if (typeof raw === "string" && raw.charAt(0) === "=") {
      if (this.stack[key]) return new CalcError(ERR.CIRC, "Référence circulaire");
      this.stack[key] = true;
      try { val = evalAst(parse(raw), this); }
      catch (e) { val = e instanceof CalcSyntaxError ? new CalcError(ERR.SYNTAX, e.message) : (e instanceof CalcError ? e : new CalcError(ERR.VALUE, String(e))); }
      delete this.stack[key];
      if (Array.isArray(val)) val = val[0][0];
    } else {
      val = raw === undefined || raw === "" ? null : normalizeInput(raw);
    }
    this.cache[key] = val;
    return val;
  };
  Context.prototype.range = function (a, b) {
    var p = parseRef(a), q = parseRef(b);
    if (!p || !q) throw new CalcError(ERR.REF);
    var r0 = Math.min(p.row, q.row), r1 = Math.max(p.row, q.row);
    var c0 = Math.min(p.col, q.col), c1 = Math.max(p.col, q.col);
    var out = [];
    for (var r = r0; r <= r1; r++) {
      var line = [];
      for (var c = c0; c <= c1; c++) line.push(this.cell(refName(r, c)));
      out.push(line);
    }
    return out;
  };

  function flatten(v) {
    if (!Array.isArray(v)) return [v];
    var out = [];
    v.forEach(function (row) { row.forEach(function (x) { out.push(x); }); });
    return out;
  }

  function scalar(v) {
    if (Array.isArray(v)) return v.length === 1 && v[0].length === 1 ? v[0][0] : new CalcError(ERR.VALUE, "Une plage ne peut pas être utilisée ici");
    return v;
  }

  function toNumber(v) {
    v = scalar(v);
    if (isError(v)) throw v;
    if (v === null || v === undefined) return 0;
    if (typeof v === "number") return v;
    if (typeof v === "boolean") return v ? 1 : 0;
    var s = String(v).trim().replace(",", ".");
    if (s !== "" && !isNaN(Number(s))) return Number(s);
    throw new CalcError(ERR.VALUE, "Le texte « " + v + " » n'est pas un nombre");
  }
  function toText(v) {
    v = scalar(v);
    if (isError(v)) throw v;
    if (v === null || v === undefined) return "";
    if (typeof v === "boolean") return v ? "VRAI" : "FAUX";
    if (typeof v === "number") return formatNumber(v);
    return String(v);
  }
  function toBool(v) {
    v = scalar(v);
    if (isError(v)) throw v;
    if (typeof v === "boolean") return v;
    if (v === null || v === undefined) return false;
    if (typeof v === "number") return v !== 0;
    var s = String(v).toUpperCase();
    if (s === "VRAI") return true;
    if (s === "FAUX") return false;
    throw new CalcError(ERR.VALUE, "« " + v + " » n'est pas une valeur logique");
  }
  function formatNumber(n) {
    var r = Math.round(n * 1e10) / 1e10;
    return String(r).replace(".", ",");
  }

  function compare(a, b) {
    // Retourne -1, 0, 1 — règles Calc : nombres < textes < booléens, texte insensible à la casse
    function rank(x) { return x === null ? 0 : typeof x === "number" ? 0 : typeof x === "string" ? 1 : 2; }
    if (a === null && typeof b === "string") a = "";
    if (b === null && typeof a === "string") b = "";
    if (a === null) a = 0; if (b === null) b = 0;
    var ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra < rb ? -1 : 1;
    if (typeof a === "string") { a = a.toLowerCase(); b = b.toLowerCase(); }
    if (typeof a === "boolean") { a = a ? 1 : 0; b = b ? 1 : 0; }
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function evalAst(n, ctx) {
    switch (n.k) {
      case "num": case "str": case "bool": return n.v;
      case "err": return new CalcError(n.v);
      case "empty": return null;
      case "badname": throw new CalcError(ERR.NAME, "Nom inconnu : " + n.v + " (un texte doit être entre guillemets)");
      case "ref": return ctx.cell(n.v);
      case "range": return ctx.range(n.a, n.b);
      case "neg": return -toNumber(evalAst(n.a, ctx));
      case "pct": return toNumber(evalAst(n.a, ctx)) / 100;
      case "bin": {
        var a = scalar(evalAst(n.a, ctx)), b = scalar(evalAst(n.b, ctx));
        if (isError(a)) throw a;
        if (isError(b)) throw b;
        switch (n.op) {
          case "+": return toNumber(a) + toNumber(b);
          case "-": return toNumber(a) - toNumber(b);
          case "*": return toNumber(a) * toNumber(b);
          case "/": { var d = toNumber(b); if (d === 0) throw new CalcError(ERR.DIV0); return toNumber(a) / d; }
          case "^": return Math.pow(toNumber(a), toNumber(b));
          case "&": return toText(a) + toText(b);
          case "=": return compare(a, b) === 0;
          case "<>": return compare(a, b) !== 0;
          case "<": return compare(a, b) < 0;
          case ">": return compare(a, b) > 0;
          case "<=": return compare(a, b) <= 0;
          case ">=": return compare(a, b) >= 0;
        }
        break;
      }
      case "call": {
        var fn = FUNCS[n.name];
        if (!fn) throw new CalcError(ERR.NAME, "Fonction inconnue : " + n.raw);
        return fn(n.args, ctx);
      }
    }
    throw new CalcError(ERR.VALUE);
  }

  // Évalue tous les arguments (valeurs « aplaties » pour les fonctions d'agrégat)
  function evalArgs(args, ctx) { return args.map(function (a) { return evalAst(a, ctx); }); }
  function numbersFrom(args, ctx, countText) {
    var out = [];
    args.forEach(function (a) {
      var v = evalAst(a, ctx);
      if (Array.isArray(v)) {
        flatten(v).forEach(function (x) {
          if (isError(x)) throw x;
          if (typeof x === "number") out.push(x);
        });
      } else {
        if (isError(v)) throw v;
        if (v === null) return;
        out.push(toNumber(v));
      }
    });
    return out;
  }
  function argCount(args, min, max, name) {
    if (args.length < min || args.length > max) throw new CalcError(ERR.VALUE, "Nombre d'arguments incorrect pour " + name);
  }

  // Critères de NB.SI / SOMME.SI : ">=10", "<>x", "abc*", 5…
  function makeCriterion(crit) {
    crit = scalar(crit);
    if (typeof crit === "number" || typeof crit === "boolean") return function (v) { return compare(v, crit) === 0 && v !== null; };
    var s = crit === null ? "" : String(crit);
    var m = /^(<=|>=|<>|<|>|=)?(.*)$/.exec(s);
    var op = m[1] || "=", rhs = m[2];
    var num = rhs.trim() !== "" && !isNaN(Number(rhs.replace(",", "."))) ? Number(rhs.replace(",", ".")) : null;
    var target = num !== null ? num : rhs;
    var wildcard = typeof target === "string" && /[*?]/.test(target) && (op === "=" || op === "<>");
    var re = wildcard ? new RegExp("^" + target.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i") : null;
    return function (v) {
      if (re) { var ok = v !== null && re.test(String(v)); return op === "=" ? ok : !ok; }
      if (num !== null && typeof v !== "number") return op === "<>";
      if (op === "=" && target === "") return v === null || v === "";
      if (v === null && op !== "<>") return false;
      var c = compare(v, target);
      switch (op) {
        case "=": return c === 0; case "<>": return c !== 0; case "<": return c < 0;
        case ">": return c > 0; case "<=": return c <= 0; case ">=": return c >= 0;
      }
      return false;
    };
  }
  function asMatrix(v) { return Array.isArray(v) ? v : [[v]]; }

  function lookup(value, vector, exact) {
    // Retourne l'index trouvé dans vector (tableau de valeurs) ou -1
    if (exact) {
      var match = typeof value === "string" && /[*?]/.test(value) ? makeCriterion(value) : null;
      for (var i = 0; i < vector.length; i++) {
        if (match ? match(vector[i]) : (vector[i] !== null && compare(vector[i], value) === 0)) return i;
      }
      return -1;
    }
    var found = -1;
    for (var j = 0; j < vector.length; j++) {
      if (vector[j] === null) continue;
      if (compare(vector[j], value) <= 0) found = j; else break;
    }
    return found;
  }

  function roundTo(x, digits, mode) {
    var f = Math.pow(10, digits);
    var y = x * f;
    var r;
    if (mode === "up") r = y < 0 ? -Math.ceil(Math.abs(y) - 1e-9) : Math.ceil(y - 1e-9);
    else if (mode === "down") r = y < 0 ? -Math.floor(Math.abs(y) + 1e-9) : Math.floor(y + 1e-9);
    else r = y < 0 ? -Math.round(Math.abs(y) + 1e-9) : Math.round(y + 1e-9);
    return r / f;
  }

  var FUNCS = {
    "SOMME": function (a, c) { return numbersFrom(a, c).reduce(function (s, x) { return s + x; }, 0); },
    "MOYENNE": function (a, c) { var n = numbersFrom(a, c); if (!n.length) throw new CalcError(ERR.DIV0); return n.reduce(function (s, x) { return s + x; }, 0) / n.length; },
    "MIN": function (a, c) { var n = numbersFrom(a, c); return n.length ? Math.min.apply(null, n) : 0; },
    "MAX": function (a, c) { var n = numbersFrom(a, c); return n.length ? Math.max.apply(null, n) : 0; },
    "PRODUIT": function (a, c) { return numbersFrom(a, c).reduce(function (s, x) { return s * x; }, 1); },
    "NB": function (a, c) {
      var n = 0;
      a.forEach(function (x) { flatten(evalAst(x, c)).forEach(function (v) { if (typeof v === "number") n++; }); });
      return n;
    },
    "NBVAL": function (a, c) {
      var n = 0;
      a.forEach(function (x) { flatten(evalAst(x, c)).forEach(function (v) { if (v !== null && v !== "") n++; }); });
      return n;
    },
    "NB.VIDE": function (a, c) {
      argCount(a, 1, 1, "NB.VIDE");
      return flatten(evalAst(a[0], c)).filter(function (v) { return v === null || v === ""; }).length;
    },
    "ARRONDI": function (a, c) { argCount(a, 1, 2, "ARRONDI"); var v = evalArgs(a, c); return roundTo(toNumber(v[0]), a[1] ? toNumber(v[1]) : 0); },
    "ARRONDI.SUP": function (a, c) { argCount(a, 1, 2, "ARRONDI.SUP"); var v = evalArgs(a, c); return roundTo(toNumber(v[0]), a[1] ? toNumber(v[1]) : 0, "up"); },
    "ARRONDI.INF": function (a, c) { argCount(a, 1, 2, "ARRONDI.INF"); var v = evalArgs(a, c); return roundTo(toNumber(v[0]), a[1] ? toNumber(v[1]) : 0, "down"); },
    "ABS": function (a, c) { argCount(a, 1, 1, "ABS"); return Math.abs(toNumber(evalAst(a[0], c))); },
    "ENT": function (a, c) { argCount(a, 1, 1, "ENT"); return Math.floor(toNumber(evalAst(a[0], c))); },
    "MOD": function (a, c) { argCount(a, 2, 2, "MOD"); var x = toNumber(evalAst(a[0], c)), y = toNumber(evalAst(a[1], c)); if (y === 0) throw new CalcError(ERR.DIV0); return x - y * Math.floor(x / y); },
    "PUISSANCE": function (a, c) { argCount(a, 2, 2, "PUISSANCE"); return Math.pow(toNumber(evalAst(a[0], c)), toNumber(evalAst(a[1], c))); },
    "RACINE": function (a, c) { argCount(a, 1, 1, "RACINE"); var x = toNumber(evalAst(a[0], c)); if (x < 0) throw new CalcError(ERR.NUM); return Math.sqrt(x); },
    "SI": function (a, c) {
      argCount(a, 1, 3, "SI");
      var cond = toBool(evalAst(a[0], c));
      if (cond) return a.length > 1 && a[1].k !== "empty" ? scalar(evalAst(a[1], c)) : true;
      return a.length > 2 && a[2].k !== "empty" ? scalar(evalAst(a[2], c)) : false;
    },
    "ET": function (a, c) {
      if (!a.length) throw new CalcError(ERR.VALUE);
      var r = true; a.forEach(function (x) { flatten(evalAst(x, c)).forEach(function (v) { if (v !== null && !toBool(v)) r = false; }); }); return r;
    },
    "OU": function (a, c) {
      if (!a.length) throw new CalcError(ERR.VALUE);
      var r = false; a.forEach(function (x) { flatten(evalAst(x, c)).forEach(function (v) { if (v !== null && toBool(v)) r = true; }); }); return r;
    },
    "NON": function (a, c) { argCount(a, 1, 1, "NON"); return !toBool(evalAst(a[0], c)); },
    "VRAI": function () { return true; },
    "FAUX": function () { return false; },
    "SIERREUR": function (a, c) {
      argCount(a, 2, 2, "SIERREUR");
      try { var v = scalar(evalAst(a[0], c)); if (isError(v)) throw v; return v; }
      catch (e) { if (e instanceof CalcError) return scalar(evalAst(a[1], c)); throw e; }
    },
    "NB.SI": function (a, c) {
      argCount(a, 2, 2, "NB.SI");
      var test = makeCriterion(evalAst(a[1], c));
      return flatten(evalAst(a[0], c)).filter(function (v) { return test(v); }).length;
    },
    "SOMME.SI": function (a, c) {
      argCount(a, 2, 3, "SOMME.SI");
      var range = asMatrix(evalAst(a[0], c));
      var test = makeCriterion(evalAst(a[1], c));
      var sum = a.length > 2 ? asMatrix(evalAst(a[2], c)) : range;
      var s = 0;
      for (var r = 0; r < range.length; r++) for (var k = 0; k < range[r].length; k++) {
        if (test(range[r][k])) { var v = sum[r] ? sum[r][k] : null; if (typeof v === "number") s += v; }
      }
      return s;
    },
    "MOYENNE.SI": function (a, c) {
      argCount(a, 2, 3, "MOYENNE.SI");
      var range = asMatrix(evalAst(a[0], c));
      var test = makeCriterion(evalAst(a[1], c));
      var avg = a.length > 2 ? asMatrix(evalAst(a[2], c)) : range;
      var s = 0, n = 0;
      for (var r = 0; r < range.length; r++) for (var k = 0; k < range[r].length; k++) {
        if (test(range[r][k])) { var v = avg[r] ? avg[r][k] : null; if (typeof v === "number") { s += v; n++; } }
      }
      if (!n) throw new CalcError(ERR.DIV0);
      return s / n;
    },
    "NB.SI.ENS": function (a, c) {
      if (a.length < 2 || a.length % 2) throw new CalcError(ERR.VALUE, "NB.SI.ENS attend des paires plage ; critère");
      var ranges = [], tests = [];
      for (var i = 0; i < a.length; i += 2) { ranges.push(flatten(evalAst(a[i], c))); tests.push(makeCriterion(evalAst(a[i + 1], c))); }
      var n = 0;
      for (var j = 0; j < ranges[0].length; j++) {
        if (tests.every(function (t, k) { return t(ranges[k][j]); })) n++;
      }
      return n;
    },
    "SOMME.SI.ENS": function (a, c) {
      if (a.length < 3 || a.length % 2 === 0) throw new CalcError(ERR.VALUE, "SOMME.SI.ENS attend plage_somme puis des paires plage ; critère");
      var sum = flatten(evalAst(a[0], c)), ranges = [], tests = [];
      for (var i = 1; i < a.length; i += 2) { ranges.push(flatten(evalAst(a[i], c))); tests.push(makeCriterion(evalAst(a[i + 1], c))); }
      var s = 0;
      for (var j = 0; j < sum.length; j++) {
        if (tests.every(function (t, k) { return t(ranges[k][j]); }) && typeof sum[j] === "number") s += sum[j];
      }
      return s;
    },
    "RECHERCHEV": function (a, c) {
      argCount(a, 3, 4, "RECHERCHEV");
      var value = scalar(evalAst(a[0], c));
      var table = asMatrix(evalAst(a[1], c));
      var col = toNumber(evalAst(a[2], c));
      var exact = a.length > 3 && a[3].k !== "empty" ? !toBool(evalAst(a[3], c)) : false;
      if (col < 1 || col > table[0].length) throw new CalcError(ERR.REF, "Numéro de colonne hors de la plage");
      var idx = lookup(value, table.map(function (r) { return r[0]; }), exact);
      if (idx < 0) throw new CalcError(ERR.NA, "Valeur introuvable");
      return table[idx][col - 1];
    },
    "RECHERCHEH": function (a, c) {
      argCount(a, 3, 4, "RECHERCHEH");
      var value = scalar(evalAst(a[0], c));
      var table = asMatrix(evalAst(a[1], c));
      var row = toNumber(evalAst(a[2], c));
      var exact = a.length > 3 && a[3].k !== "empty" ? !toBool(evalAst(a[3], c)) : false;
      if (row < 1 || row > table.length) throw new CalcError(ERR.REF, "Numéro de ligne hors de la plage");
      var idx = lookup(value, table[0], exact);
      if (idx < 0) throw new CalcError(ERR.NA, "Valeur introuvable");
      return table[row - 1][idx];
    },
    "INDEX": function (a, c) {
      argCount(a, 2, 3, "INDEX");
      var table = asMatrix(evalAst(a[0], c));
      var r = toNumber(evalAst(a[1], c)), k = a.length > 2 ? toNumber(evalAst(a[2], c)) : 1;
      if (table.length === 1 && a.length === 2) { k = r; r = 1; }
      if (r < 1 || k < 1 || r > table.length || k > table[0].length) throw new CalcError(ERR.REF);
      return table[r - 1][k - 1];
    },
    "EQUIV": function (a, c) {
      argCount(a, 2, 3, "EQUIV");
      var value = scalar(evalAst(a[0], c));
      var vec = flatten(evalAst(a[1], c));
      var type = a.length > 2 ? toNumber(evalAst(a[2], c)) : 1;
      var idx = lookup(value, vec, type === 0);
      if (idx < 0) throw new CalcError(ERR.NA);
      return idx + 1;
    },
    "GAUCHE": function (a, c) { argCount(a, 1, 2, "GAUCHE"); var s = toText(evalAst(a[0], c)); var n = a.length > 1 ? toNumber(evalAst(a[1], c)) : 1; if (n < 0) throw new CalcError(ERR.VALUE); return s.substr(0, n); },
    "DROITE": function (a, c) { argCount(a, 1, 2, "DROITE"); var s = toText(evalAst(a[0], c)); var n = a.length > 1 ? toNumber(evalAst(a[1], c)) : 1; if (n < 0) throw new CalcError(ERR.VALUE); return n === 0 ? "" : s.slice(-n); },
    "STXT": function (a, c) { argCount(a, 3, 3, "STXT"); var s = toText(evalAst(a[0], c)); var p = toNumber(evalAst(a[1], c)), n = toNumber(evalAst(a[2], c)); if (p < 1 || n < 0) throw new CalcError(ERR.VALUE); return s.substr(p - 1, n); },
    "NBCAR": function (a, c) { argCount(a, 1, 1, "NBCAR"); return toText(evalAst(a[0], c)).length; },
    "MAJUSCULE": function (a, c) { argCount(a, 1, 1, "MAJUSCULE"); return toText(evalAst(a[0], c)).toUpperCase(); },
    "MINUSCULE": function (a, c) { argCount(a, 1, 1, "MINUSCULE"); return toText(evalAst(a[0], c)).toLowerCase(); },
    "NOMPROPRE": function (a, c) { argCount(a, 1, 1, "NOMPROPRE"); return toText(evalAst(a[0], c)).toLowerCase().replace(/(^|[^a-zà-ÿ])([a-zà-ÿ])/g, function (m, p, l) { return p + l.toUpperCase(); }); },
    "SUPPRESPACE": function (a, c) { argCount(a, 1, 1, "SUPPRESPACE"); return toText(evalAst(a[0], c)).trim().replace(/ +/g, " "); },
    "CONCATENER": function (a, c) { return a.map(function (x) { return toText(evalAst(x, c)); }).join(""); },
    "CONCAT": function (a, c) { return a.map(function (x) { return flatten(evalAst(x, c)).map(toText).join(""); }).join(""); },
    "TEXTE": function (a, c) {
      argCount(a, 2, 2, "TEXTE");
      var v = toNumber(evalAst(a[0], c)), f = toText(evalAst(a[1], c));
      var m = /0(?:[,.](0+))?/.exec(f);
      var digits = m && m[1] ? m[1].length : 0;
      return v.toFixed(digits).replace(".", ",");
    },
    "AUJOURDHUI": function (a, c) { argCount(a, 0, 0, "AUJOURDHUI"); return { __date: true, serial: c.today }; },
    "DATE": function (a, c) { argCount(a, 3, 3, "DATE"); return { __date: true, serial: dateToSerial(toNumber(evalAst(a[0], c)), toNumber(evalAst(a[1], c)), toNumber(evalAst(a[2], c))) }; },
    "ANNEE": function (a, c) { argCount(a, 1, 1, "ANNEE"); return serialToParts(toNumber(evalAst(a[0], c))).y; },
    "MOIS": function (a, c) { argCount(a, 1, 1, "MOIS"); return serialToParts(toNumber(evalAst(a[0], c))).m; },
    "JOUR": function (a, c) { argCount(a, 1, 1, "JOUR"); return serialToParts(toNumber(evalAst(a[0], c))).d; },
    "RANG": function (a, c) {
      argCount(a, 2, 3, "RANG");
      var v = toNumber(evalAst(a[0], c));
      var list = flatten(evalAst(a[1], c)).filter(function (x) { return typeof x === "number"; });
      var asc = a.length > 2 && toNumber(evalAst(a[2], c)) !== 0;
      if (list.indexOf(v) < 0) throw new CalcError(ERR.NA);
      return 1 + list.filter(function (x) { return asc ? x < v : x > v; }).length;
    },
  };

  // Les dates « marquées » ({__date, serial}) se comportent comme des nombres dans les calculs.
  var _evalAst = evalAst;
  evalAst = function (n, ctx) {
    var v = _evalAst(n, ctx);
    if (v && typeof v === "object" && v.__date) return v.serial;
    return v;
  };

  // Indique si une formule produit une date (pour l'affichage), sans changer la valeur.
  function producesDate(ast) {
    if (!ast) return false;
    if (ast.k === "call" && (ast.name === "AUJOURDHUI" || ast.name === "DATE")) return true;
    if (ast.k === "bin" && (ast.op === "+" || ast.op === "-")) return producesDate(ast.a) && !producesDate(ast.b);
    return false;
  }

  function evaluate(formula, grid, options) {
    var ctx = new Context(grid || {}, options);
    try {
      var v = evalAst(parse(formula), ctx);
      v = scalar(v);
      return v;
    } catch (e) {
      if (e instanceof CalcSyntaxError) return new CalcError(ERR.SYNTAX, e.message);
      if (e instanceof CalcError) return e;
      return new CalcError(ERR.VALUE, String(e && e.message || e));
    }
  }

  function displayValue(v) {
    if (isError(v)) return v.code;
    if (v === null || v === undefined) return "";
    if (typeof v === "boolean") return v ? "VRAI" : "FAUX";
    if (typeof v === "number") return formatNumber(v);
    return String(v);
  }
  function displayDate(serial) {
    var p = serialToParts(serial);
    return ("0" + p.d).slice(-2) + "/" + ("0" + p.m).slice(-2) + "/" + p.y;
  }

  // ---------------------------------------------------------------------------
  // 8. Traduction FR ↔ EN (pour le moteur Univer)
  // ---------------------------------------------------------------------------
  function translate(formula, from) {
    var src = String(formula);
    if (src.charAt(0) !== "=") {
      return src;
    }
    var tokens;
    try { tokens = tokenize(src.slice(1), from); } catch (e) { return src; }
    var map = from === "fr" ? FR_EN : EN_FR;
    var out = "=";
    tokens.forEach(function (t) {
      switch (t.t) {
        case "func": case "name": {
          var up = t.v;
          var tr = map[up];
          out += tr ? tr : t.raw;
          break;
        }
        case "num": {
          out += from === "fr" ? t.raw.replace(",", ".") : t.raw.replace(".", ",");
          break;
        }
        case "str": out += '"' + t.v.replace(/"/g, '""') + '"'; break;
        case "sep": out += from === "fr" ? "," : ";"; break;
        case "errlit": out += t.v; break; // le paquet Univer est francisé (#NOM?, #N/D…)
        default: out += t.v;
      }
    });
    return out;
  }
  var ERR_FR_EN = { "#VALEUR!": "#VALUE!", "#N/D": "#N/A", "#NOM?": "#NAME?", "#NOMBRE!": "#NUM!", "#DIV/0!": "#DIV/0!", "#REF!": "#REF!" };
  var ERR_EN_FR = {};
  Object.keys(ERR_FR_EN).forEach(function (k) { ERR_EN_FR[ERR_FR_EN[k]] = k; });
  function translateError(code, from) { return (from === "fr" ? ERR_FR_EN : ERR_EN_FR)[code] || code; }
  function frToEn(f) { return translate(f, "fr"); }
  function enToFr(f) { return translate(f, "en"); }

  // ---------------------------------------------------------------------------
  // 9. Diagnostic pédagogique (erreurs fréquentes des élèves)
  // ---------------------------------------------------------------------------
  function levenshtein(a, b) {
    var m = [];
    for (var i = 0; i <= a.length; i++) { m[i] = [i]; }
    for (var j = 0; j <= b.length; j++) { m[0][j] = j; }
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return m[a.length][b.length];
  }
  function closestFunction(name) {
    var best = null, dist = 99;
    Object.keys(FUNCS).forEach(function (f) {
      var d = levenshtein(name, f);
      if (d < dist) { dist = d; best = f; }
    });
    return dist <= 2 ? best : null;
  }
  function stripAccents(s) { return s.normalize ? s.normalize("NFD").replace(/[̀-ͯ]/g, "") : s; }

  // Retourne une liste de { code, message, conseil }
  function diagnose(input) {
    var out = [];
    var raw = String(input == null ? "" : input).trim();
    function add(code, message, conseil) { out.push({ code: code, message: message, conseil: conseil }); }
    if (raw === "") { add("VIDE", "La cellule est vide.", "Clique dans la cellule cible et tape ta formule en commençant par « = »."); return out; }
    if (raw.charAt(0) !== "=") {
      if (/^(SOMME|MOYENNE|SI|MIN|MAX|[A-Z.]+)\s*\(/i.test(raw) || /^[A-Z]{1,3}[0-9]+\s*[-+*/]/i.test(raw)) {
        add("SANS_EGAL", "Ta formule ne commence pas par « = » : le tableur la prend pour du texte.", "Commence toujours une formule par le signe « = », par exemple =SOMME(B2:B5).");
      } else if (!isNaN(Number(raw.replace(",", ".")))) {
        add("VALEUR_TAPEE", "Tu as tapé un nombre au lieu d'une formule.", "Si les données changent, un nombre tapé ne se met pas à jour. Écris une formule qui utilise les cellules.");
      } else {
        add("SANS_EGAL", "Ce contenu n'est pas une formule (il ne commence pas par « = »).", "Une formule commence toujours par « = ».");
      }
      return out;
    }
    var body = raw.slice(1);
    var tokens;
    try { tokens = tokenize(body, "fr"); }
    catch (e) { add("GUILLEMETS", "Il manque un guillemet fermant \".", "Chaque texte dans une formule s'écrit entre deux guillemets droits, par exemple \"Admis\"."); return out; }
    var real = tokens.filter(function (t) { return t.t !== "ws"; });

    // Virgule utilisée comme séparateur (réflexe Excel anglais)
    for (var i = 0; i < real.length; i++) {
      if (real[i].t === "bad" && real[i].v === ",") {
        add("VIRGULE", "Tu as utilisé une virgule « , » pour séparer les arguments.", "En français, LibreOffice Calc sépare les arguments par un point-virgule « ; ». Exemple : =SI(B2>=10;\"Admis\";\"Refusé\").");
        break;
      }
    }
    // Noms de fonctions anglais / inconnus / espace avant la parenthèse
    real.forEach(function (t) {
      if (t.t !== "func") return;
      var name = stripAccents(t.v);
      if (FUNCS[name] && name !== t.v) {
        add("ACCENT", "La fonction « " + t.raw + " » s'écrit sans accent : " + name + ".", "Les noms de fonctions de Calc ne prennent pas d'accent (AUJOURDHUI, ANNEE…).");
      } else if (!FUNCS[t.v]) {
        if (EN_FR[t.v]) add("ANGLAIS", "« " + t.raw + " » est le nom anglais de la fonction.", "Dans un Calc en français, on écrit " + EN_FR[t.v] + ".");
        else {
          var near = closestFunction(t.v);
          add("FONCTION_INCONNUE", "La fonction « " + t.raw + " » n'existe pas (le tableur affichera #NOM?).", near ? "Vérifie l'orthographe : voulais-tu écrire " + near + " ?" : "Vérifie l'orthographe du nom de la fonction.");
        }
      }
      if (t.spacesBeforeParen) add("ESPACE", "Il y a un espace entre « " + t.raw + " » et la parenthèse.", "Colle la parenthèse au nom de la fonction : " + t.raw + "(…).");
    });
    // Texte sans guillemets
    real.forEach(function (t) {
      if (t.t === "name" && t.v !== "VRAI" && t.v !== "FAUX") {
        add("TEXTE_SANS_GUILLEMETS", "« " + t.raw + " » est écrit sans guillemets : le tableur le prend pour un nom inconnu (#NOM?).", "Un texte dans une formule s'écrit entre guillemets : \"" + t.raw + "\".");
      }
    });
    // Parenthèses
    var depth = 0, neg = false;
    real.forEach(function (t) { if (t.t === "(") depth++; if (t.t === ")") { depth--; if (depth < 0) neg = true; } });
    if (depth > 0) add("PARENTHESE_MANQUANTE", "Il manque " + depth + " parenthèse(s) fermante(s) « ) ».", "Chaque parenthèse ouverte doit être refermée. Compte-les : une par fonction.");
    if (neg || depth < 0) add("PARENTHESE_EN_TROP", "Il y a une parenthèse fermante « ) » en trop.", "Vérifie que chaque « ) » correspond à une « ( ».");
    // Deux-points
    if (/[A-Z]+[0-9]+\s*;\s*[A-Z]+[0-9]+/i.test(body) && /^(SOMME|MOYENNE|MIN|MAX)\(\s*\$?[A-Z]+\$?[0-9]+\s*;\s*\$?[A-Z]+\$?[0-9]+\s*\)$/i.test(body)) {
      add("POINT_VIRGULE_PLAGE", "Tu as écrit deux cellules séparées par « ; » : seules ces deux cellules sont prises en compte.", "Pour une plage continue, utilise les deux-points « : », par exemple B2:B5 (de B2 jusqu'à B5).");
    }
    // Aucune référence de cellule
    var hasRef = real.some(function (t) { return t.t === "ref" || t.t === "range"; });
    var onlyToday = real.some(function (t) { return t.t === "func" && t.v === "AUJOURDHUI"; });
    if (!hasRef && !onlyToday && out.length === 0) {
      add("SANS_REFERENCE", "Ta formule n'utilise aucune cellule : elle ne s'adaptera pas si les données changent.", "Utilise les références des cellules (par exemple B2) plutôt que les nombres eux-mêmes.");
    }
    if (out.length === 0) {
      try { parse(raw); } catch (e2) {
        add("SYNTAXE", "Erreur de syntaxe : " + e2.message + ".", "Relis ta formule caractère par caractère.");
      }
    }
    return out;
  }

  // Liste des fonctions utilisées dans une formule
  function functionsUsed(formula) {
    try {
      var toks = tokenize(String(formula).replace(/^=/, ""), "fr");
      return toks.filter(function (t) { return t.t === "func"; }).map(function (t) { return t.v; });
    } catch (e) { return []; }
  }

  // ---------------------------------------------------------------------------
  // 10. Correction
  // ---------------------------------------------------------------------------
  // PRNG déterministe (mulberry32)
  function prng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Variantes de données : on modifie les nombres « saisis » (pas les formules) pour vérifier
  // que la formule de l'élève suit les données (et n'est pas un nombre recopié).
  function makeVariants(grid, count, seed, frozen) {
    var rand = prng(seed || 12345);
    var variants = [];
    for (var v = 0; v < count; v++) {
      var g = {};
      Object.keys(grid).forEach(function (k) {
        var raw = grid[k];
        if (typeof raw === "number" && !(frozen && frozen.indexOf(k) >= 0)) {
          var isInt = Math.floor(raw) === raw;
          var factor = 0.7 + rand() * 0.6; // ±30 %
          var nv = raw * factor;
          if (Math.abs(raw) < 1 && !isInt) nv = Math.round(nv * 100) / 100;
          else nv = isInt ? Math.round(nv) : Math.round(nv * 100) / 100;
          if (nv === raw) nv = raw + (isInt ? 1 : 0.5);
          g[k] = nv;
        } else if (typeof raw === "string" && raw !== "" && raw.charAt(0) !== "=" && !(frozen && frozen.indexOf(k) >= 0)) {
          // Les textes changent aussi : une concaténation « recopiée à la main » est ainsi détectée.
          g[k] = raw + " " + String.fromCharCode(65 + v) + (v + 2);
        } else g[k] = raw;
      });
      variants.push(g);
    }
    return variants;
  }

  function sameValue(a, b) {
    if (isError(a) || isError(b)) return isError(a) && isError(b) && a.code === b.code;
    if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
    if (a === null) a = ""; if (b === null) b = "";
    if (typeof a === "string" && typeof b === "string") return a.trim().toLowerCase() === b.trim().toLowerCase();
    return a === b;
  }

  /*
   * Corrige un ensemble de tâches (une tâche = une cellule à compléter).
   * tasks : [{ id, cell, ref: "=SOMME(B2:B5)", mustUse: ["SOMME"], points: 2, frozen: ["D1"] }]
   * answers : { "B6": "=SOMME(B2:B5)", ... } (formules de l'élève, syntaxe française)
   * baseGrid : grille de départ (données de l'énoncé)
   * options : { variants: 3, seed: 42, today: <numéro de série> }
   *
   * Cascade : les autres cellules à compléter contiennent les formules DE L'ÉLÈVE,
   * donc une erreur en amont n'est pas pénalisée deux fois.
   */
  function gradeTasks(tasks, answers, baseGrid, options) {
    options = options || {};
    var nVar = options.variants === undefined ? 3 : options.variants;
    var studentGrid = {};
    Object.keys(baseGrid).forEach(function (k) { studentGrid[k] = baseGrid[k]; });
    tasks.forEach(function (t) {
      var a = answers[t.cell];
      studentGrid[t.cell] = a === undefined || a === null ? "" : String(a).trim();
    });
    var frozen = [];
    tasks.forEach(function (t) { if (t.frozen) frozen = frozen.concat(t.frozen); });
    var grids = [studentGrid].concat(makeVariants(studentGrid, nVar, options.seed || 4242, frozen));

    var total = 0, max = 0;
    var results = tasks.map(function (t) {
      var pts = t.points === undefined ? 2 : t.points;
      max += pts;
      var formula = studentGrid[t.cell];
      var res = { id: t.id, cell: t.cell, formula: formula, points: 0, max: pts, ok: false, reasons: [], conseils: [] };
      var diag = diagnose(formula);
      var blocking = diag.filter(function (d) { return d.code !== "SANS_REFERENCE"; });
      if (blocking.length) {
        blocking.forEach(function (d) { res.reasons.push(d.code); res.conseils.push(d.message + " " + d.conseil); });
        res.value = formula === "" ? "" : displayValue(evaluate(formula, studentGrid, options));
        return res;
      }
      // Fonctions imposées
      var used = functionsUsed(formula);
      var missing = (t.mustUse || []).filter(function (f) { return used.indexOf(f) < 0; });
      // Comparaison sur la grille de l'élève et sur les variantes
      var ok = true, firstStudent = null, firstRef = null;
      for (var i = 0; i < grids.length; i++) {
        var g = {};
        Object.keys(grids[i]).forEach(function (k) { g[k] = grids[i][k]; });
        var sv = evaluate(formula, g, options);
        var rv = evaluate(t.ref, g, options);
        if (i === 0) { firstStudent = sv; firstRef = rv; }
        if (!sameValue(sv, rv)) { ok = false; break; }
      }
      res.value = displayValue(firstStudent);
      if (ok && missing.length === 0) {
        res.ok = true; res.points = pts;
      } else if (ok && missing.length) {
        res.reasons.push("FONCTION_IMPOSEE");
        res.conseils.push("Le résultat est juste, mais la consigne demande d'utiliser : " + missing.join(", ") + ".");
      } else if (sameValue(firstStudent, firstRef)) {
        res.reasons.push("NON_GENERALE");
        res.conseils.push("Le résultat affiché est juste, mais ta formule ne suit pas les données : si les valeurs changent, le résultat devient faux. Utilise des références de cellules plutôt que des nombres recopiés, et vérifie tes plages.");
      } else if (isError(firstStudent)) {
        res.reasons.push("ERREUR_CALC");
        res.conseils.push("Ta formule renvoie l'erreur " + firstStudent.code + (firstStudent.detail ? " (" + firstStudent.detail + ")" : "") + ".");
      } else {
        res.reasons.push("VALEUR_FAUSSE");
        res.conseils.push("Ta formule donne « " + displayValue(firstStudent) + " », ce n'est pas le résultat attendu. Vérifie la plage de cellules, les conditions et l'ordre des opérations.");
      }
      if (!res.ok && diag.length && diag[0].code === "SANS_REFERENCE") res.conseils.push(diag[0].message);
      total += res.points;
      return res;
    });
    return { total: total, max: max, results: results };
  }

  // ==========================================================================
  // Correction de la MISE EN FORME (formats, gras, alignement, bordures, fusion, largeurs,
  // mise en forme conditionnelle). L'instantané vient du navigateur (tableur.js : lireMiseEnForme) :
  // { cellules: { A1: { g, i, s, h, bg, cl, fmt, ret, b: { t, b, l, r } } }, fusions: ["A1:D1"],
  //   largeurs: { A: 120 }, hauteurs: { "1": 18 }, mfc: [ { plages, type, op, valeurs, style: { bg, cl, g } } ] }
  // Bordure : 0 = aucune, 1 = fine, 2 = épaisse.
  // ==========================================================================
  function rangeCells(plage) {
    var parts = String(plage).toUpperCase().split(":");
    var a = parseRef(parts[0]), b = parseRef(parts[1] || parts[0]);
    var out = [];
    for (var r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r++) {
      var ligne = [];
      for (var c = Math.min(a.col, b.col); c <= Math.max(a.col, b.col); c++) ligne.push(refName(r, c));
      out.push(ligne);
    }
    return out;
  }

  function classerFormat(fmt) {
    var f = String(fmt || "").split(";")[0];
    if (!f || /general/i.test(f) || f === "@") return "standard";
    if (/€|\[\$€|EUR/.test(f)) return "monetaire";
    if (/%/.test(f)) return "pourcent";
    if (/[dj]{1,4}|y{2,4}|a{2,4}/i.test(f.replace(/"[^"]*"/g, "")) && /[\/.-]/.test(f)) return "date";
    if (/0[.,]0/.test(f) || /^#?,?#*0$/.test(f) || /#,##0/.test(f)) return "decimal";
    return "autre";
  }

  function decimalesFormat(fmt) {
    var m = /[.,](0+)/.exec(String(fmt || "").split(";")[0].replace(/"[^"]*"/g, ""));
    return m ? m[1].length : 0;
  }

  function famille(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
    if (!m) return "";
    var n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
    if (d < 0.04) return l > 0.93 ? "blanc" : l < 0.15 ? "noir" : "gris";
    var h;
    if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    if (h < 15 || h >= 330) return "rouge";
    if (h < 70) return "jaune";
    if (h < 170) return "vert";
    if (h < 260) return "bleu";
    return "violet";
  }

  function bordEffectif(snap, ref, cote) {
    var cells = snap.cellules || {};
    var p = parseRef(ref);
    var own = cells[ref] && cells[ref].b ? Number(cells[ref].b[cote]) || 0 : 0;
    var voisin = null, oppose = { t: "b", b: "t", l: "r", r: "l" }[cote];
    if (cote === "t" && p.row > 0) voisin = refName(p.row - 1, p.col);
    if (cote === "b") voisin = refName(p.row + 1, p.col);
    if (cote === "l" && p.col > 0) voisin = refName(p.row, p.col - 1);
    if (cote === "r") voisin = refName(p.row, p.col + 1);
    var v = voisin && cells[voisin] && cells[voisin].b ? Number(cells[voisin].b[oppose]) || 0 : 0;
    return Math.max(own, v);
  }

  function regleS_applique(regle, x) {
    var v = regle.valeurs || [];
    var num = typeof x === "number";
    var t = x === null || x === undefined ? "" : String(x);
    switch (regle.type) {
      case "vide": return t === "";
      case "nonvide": return t !== "";
      case "nombre": {
        if (!num) return false;
        var a = Number(v[0]), b = Number(v[1]);
        switch (regle.op) {
          case "superieur": return x > a;
          case "superieurEgal": return x >= a;
          case "inferieur": return x < a;
          case "inferieurEgal": return x <= a;
          case "egal": return x === a;
          case "different": return x !== a;
          case "entre": return x >= Math.min(a, b) && x <= Math.max(a, b);
          case "pasEntre": return x < Math.min(a, b) || x > Math.max(a, b);
        }
        return false;
      }
      case "texte": {
        var u = t.toLowerCase(), w = String(v[0] === undefined ? "" : v[0]).toLowerCase();
        switch (regle.op) {
          case "contient": return u.indexOf(w) >= 0;
          case "neContientPas": return u.indexOf(w) < 0;
          case "commence": return u.indexOf(w) === 0;
          case "finit": return w === "" || u.slice(-w.length) === w;
          case "egal": return u === w;
        }
        return false;
      }
    }
    return false;
  }

  function styleCorrespond(style, attendu) {
    style = style || {};
    var coul = attendu.couleur || "any", sur = attendu.sur || "any";
    if (coul === "any") return !!(style.bg || style.cl || style.g || style.i || style.s);
    var okFond = famille(style.bg) === coul, okTexte = famille(style.cl) === coul;
    if (sur === "fond") return okFond;
    if (sur === "texte") return okTexte;
    return okFond || okTexte;
  }

  function couvre(plagesRegle, cellules) {
    var dans = {};
    (plagesRegle || []).forEach(function (p) { rangeCells(p).forEach(function (l) { l.forEach(function (c) { dans[c] = 1; }); }); });
    return cellules.every(function (c) { return dans[c]; });
  }

  function verifierMfc(attendu, plage, snap, valeurs) {
    var cellules = [].concat.apply([], rangeCells(plage));
    var regles = (snap.mfc || []).filter(function (r) { return couvre(r.plages, cellules); });
    if (!regles.length) return "Aucune mise en forme conditionnelle ne couvre toute la plage " + plage + ". Sélectionne " + plage + " puis Format › Conditionnel › Condition….";
    var cond = attendu.condition;
    var tests = valeurs.slice();
    (cond.valeurs || []).forEach(function (v) {
      if (typeof v === "number") tests.push(v - 1, v - 0.01, v, v + 0.01, v + 1);
      else tests.push(String(v));
    });
    for (var i = 0; i < tests.length; i++) {
      var x = tests[i];
      var doit = regleS_applique(cond, x);
      // Comme dans Calc : la première condition vérifiée s'applique
      var premiere = null;
      for (var k = 0; k < regles.length; k++) if (regleS_applique(regles[k], x)) { premiere = regles[k]; break; }
      var fait = !!premiere && styleCorrespond(premiere.style, attendu);
      if (doit !== fait) {
        var aff = typeof x === "number" ? String(x).replace(".", ",") : "« " + x + " »";
        return doit
          ? "Avec la valeur " + aff + ", la cellule devrait être mise en évidence" + (attendu.couleur && attendu.couleur !== "any" ? " (en " + attendu.couleur + ")" : "") + ", mais ta règle ne le fait pas. Vérifie la condition (supérieur ou égal ? strictement ?), la valeur et le style."
          : "Avec la valeur " + aff + ", la cellule ne devrait pas être mise en évidence, mais ta règle le fait. Vérifie la condition et la valeur.";
      }
    }
    return null;
  }

  var NOMS_FORMAT = { monetaire: "monétaire (€)", pourcent: "pourcentage", decimal: "nombre avec décimales", date: "date", standard: "standard" };

  /** Vérifie une tâche de mise en forme. valeurs = valeurs calculées des cellules de la plage (pour la MFC). */
  function checkFormat(t, snap, valeurs) {
    snap = snap || {};
    var a = t.attendu || {};
    var cellsMat = rangeCells(t.plage);
    var cells = [].concat.apply([], cellsMat);
    var info = function (ref) { return (snap.cellules || {})[ref] || {}; };
    var pb = [];
    var premier = function (pred) { for (var i = 0; i < cells.length; i++) if (!pred(cells[i], info(cells[i]))) return cells[i]; return null; };
    var c;
    if (a.gras !== undefined && (c = premier(function (r, x) { return !!x.g === !!a.gras; }))) pb.push(a.gras ? "La cellule " + c + " n'est pas en gras (Ctrl+B ou bouton G)." : "La cellule " + c + " ne doit pas être en gras.");
    if (a.italique !== undefined && (c = premier(function (r, x) { return !!x.i === !!a.italique; }))) pb.push("La cellule " + c + (a.italique ? " n'est pas en italique (Ctrl+I)." : " ne doit pas être en italique."));
    if (a.souligne !== undefined && (c = premier(function (r, x) { return !!x.s === !!a.souligne; }))) pb.push("La cellule " + c + (a.souligne ? " n'est pas soulignée (Ctrl+U)." : " ne doit pas être soulignée."));
    if (a.format && (c = premier(function (r, x) { return classerFormat(x.fmt) === a.format; }))) pb.push("La cellule " + c + " n'a pas le format " + NOMS_FORMAT[a.format] + " (actuellement : " + (NOMS_FORMAT[classerFormat(info(c).fmt)] || "autre") + "). Utilise Format › Cellules… ou le bouton de la barre d'outils.");
    if (a.decimales !== undefined && (c = premier(function (r, x) { return decimalesFormat(x.fmt) === a.decimales; }))) pb.push("La cellule " + c + " doit afficher " + a.decimales + " décimale(s).");
    if (a.alignement && (c = premier(function (r, x) { return (x.h || "") === a.alignement; }))) pb.push("La cellule " + c + " n'est pas alignée " + ({ centre: "au centre", droite: "à droite", gauche: "à gauche" }[a.alignement]) + ".");
    if (a.renvoi && (c = premier(function (r, x) { return !!x.ret; }))) pb.push("Active le renvoi à la ligne automatique en " + c + ".");
    if (a.remplissage !== undefined && (c = premier(function (r, x) {
      if (a.remplissage === false) return !x.bg || famille(x.bg) === "blanc";
      if (a.remplissage === true) return !!x.bg && String(x.bg).toUpperCase() !== "#FFFFFF";
      return famille(x.bg) === a.remplissage;
    }))) pb.push(a.remplissage === false ? "La cellule " + c + " ne doit pas avoir de couleur d'arrière-plan." : "La cellule " + c + " n'a pas la couleur d'arrière-plan demandée" + (typeof a.remplissage === "string" ? " (" + a.remplissage + ")" : "") + ".");
    if (a.couleurTexte && (c = premier(function (r, x) { return famille(x.cl) === a.couleurTexte; }))) pb.push("Le texte de la cellule " + c + " doit être en " + a.couleurTexte + ".");
    if (a.fusion) {
      var p = String(t.plage).toUpperCase();
      if ((snap.fusions || []).map(function (x) { return String(x).toUpperCase(); }).indexOf(p) < 0) pb.push("Les cellules " + p + " doivent être fusionnées (bouton « Fusionner et centrer »).");
    }
    if (a.bordures) {
      var nbL = cellsMat.length, nbC = cellsMat[0].length, manque = null, trop = null, fin = null;
      for (var i = 0; i < nbL && !manque && !trop; i++) for (var j = 0; j < nbC && !manque && !trop; j++) {
        var ref = cellsMat[i][j];
        var cotes = { t: i === 0, b: i === nbL - 1, l: j === 0, r: j === nbC - 1 };
        ["t", "b", "l", "r"].forEach(function (k) {
          if (manque || trop) return;
          var e = bordEffectif(snap, ref, k), ext = cotes[k];
          if (a.bordures === "aucune") { if (e && !ext) trop = ref; return; }
          var requis = a.bordures === "toutes" || ext;
          if (requis && !e) manque = ref + " (" + { t: "haut", b: "bas", l: "gauche", r: "droite" }[k] + ")";
          if (ext && a.exterieurEpais && e < 2 && !fin) fin = ref;
        });
      }
      if (manque) pb.push((a.bordures === "toutes" ? "Toutes les cellules de " + t.plage + " doivent avoir une bordure : il en manque en " : "Le contour du tableau " + t.plage + " doit être encadré : il manque une bordure en ") + manque + ".");
      else if (trop) pb.push("Il ne doit pas y avoir de bordure à l'intérieur de " + t.plage + " (par exemple en " + trop + ").");
      else if (fin) pb.push("Le contour de " + t.plage + " doit être une bordure épaisse (par exemple en " + fin + ").");
    }
    if (a.largeurMin) {
      var cols = {};
      cells.forEach(function (r) { cols[r.replace(/[0-9]+/g, "")] = 1; });
      Object.keys(cols).forEach(function (col) {
        var w = Number((snap.largeurs || {})[col]) || 0;
        if (w < a.largeurMin) pb.push("La colonne " + col + " est trop étroite : élargis-la (fais glisser le bord de l'en-tête de colonne, ou Format › Colonnes › Largeur…) jusqu'à au moins " + (Math.round(a.largeurMin / 37.8 * 100) / 100).toString().replace(".", ",") + " cm.");
      });
    }
    if (a.hauteurMin) {
      var lignesV = {};
      cells.forEach(function (r) { lignesV[r.replace(/[A-Z]+/g, "")] = 1; });
      Object.keys(lignesV).forEach(function (ln) {
        if ((Number((snap.hauteurs || {})[ln]) || 0) < a.hauteurMin) pb.push("La ligne " + ln + " est trop basse : agrandis-la (Format › Lignes › Hauteur…).");
      });
    }
    if (a.mfc) { var m = verifierMfc(a.mfc, t.plage, snap, valeurs || []); if (m) pb.push(m); }
    if (a.page) verifierPage(a.page, snap.page || {}, pb);
    return pb;
  }

  // Mise en page (Format › Page…) : orientation, centrage, en-tête / pied de page, ajustement, marges.
  function verifierPage(a, p, pb) {
    var lieu = " (Format › Page…)";
    if (a.orientation && (p.orientation || "portrait") !== a.orientation) pb.push("La page doit être en orientation " + a.orientation + lieu + ".");
    if (a.centrerH && !p.centrerH) pb.push("Le tableau doit être centré horizontalement sur la page" + lieu + ".");
    if (a.centrerV && !p.centrerV) pb.push("Le tableau doit être centré verticalement sur la page" + lieu + ".");
    var texte = function (attendu, reel, nom) {
      if (!attendu) return;
      var r = String(reel || "").trim();
      if (!r) pb.push("Ajoute un " + nom + lieu + ".");
      else if (typeof attendu === "string" && r.toLowerCase().indexOf(attendu.toLowerCase()) < 0) pb.push("Le " + nom + " doit contenir « " + attendu + " ».");
    };
    texte(a.enTete, p.enTete, "en-tête");
    texte(a.piedPage, p.piedPage, "pied de page");
    if (a.ajusterLargeur && !p.ajusterLargeur) pb.push("Ajuste l'impression à la largeur d'une page" + lieu + ".");
    if (a.grille !== undefined && !!p.grille !== !!a.grille) pb.push(a.grille ? "Active l'impression de la grille" + lieu + "." : "Désactive l'impression de la grille" + lieu + ".");
    if (a.margesMax !== undefined) {
      var mg = p.marges || { h: 2, b: 2, g: 2, d: 2 };
      if (["h", "b", "g", "d"].some(function (k) { return Number(mg[k] === undefined ? 2 : mg[k]) > a.margesMax; })) pb.push("Les marges ne doivent pas dépasser " + String(a.margesMax).replace(".", ",") + " cm" + lieu + ".");
    }
  }

  /** Corrige formules ET mise en forme. Tâches de mise en forme : { type: "format", plage, attendu, points }. */
  function gradeAll(tasks, answers, baseGrid, options) {
    options = options || {};
    var formules = tasks.filter(function (t) { return t.type !== "format"; });
    var formats = tasks.filter(function (t) { return t.type === "format"; });
    var gf = gradeTasks(formules, answers || {}, baseGrid, options);
    var parId = {};
    gf.results.forEach(function (r) { parId[r.id] = r; });
    // Grille de l'élève pour connaître les valeurs affichées (mise en forme conditionnelle)
    var grilleEleve = {};
    Object.keys(baseGrid).forEach(function (k) { grilleEleve[k] = baseGrid[k]; });
    formules.forEach(function (t) { var a = (answers || {})[t.cell]; if (a !== undefined && a !== null && a !== "") grilleEleve[t.cell] = String(a); });
    var total = gf.total, max = gf.max;
    formats.forEach(function (t) {
      var pts = t.points === undefined ? 1 : t.points;
      max += pts;
      var valeurs = [].concat.apply([], rangeCells(t.plage)).map(function (ref) {
        var v = grilleEleve[ref];
        if (typeof v === "string" && v.charAt(0) === "=") { var e = evaluate(v, grilleEleve, options); return isError(e) ? "" : e; }
        return v === undefined ? "" : v;
      });
      var pb = checkFormat(t, options.format || {}, valeurs);
      var ok = pb.length === 0;
      if (ok) total += pts;
      parId[t.id] = { id: t.id, type: "format", cell: t.plage, ok: ok, points: ok ? pts : 0, max: pts, reasons: ok ? [] : ["MISE_EN_FORME"], conseils: pb, resume: t.consigne || "Mise en forme", value: ok ? "✔" : "✘" };
    });
    return { total: total, max: max, results: tasks.map(function (t) { return parId[t.id]; }) };
  }

  // Compétence travaillée par une tâche (pour le retour par compétence et le suivi du professeur).
  // Une tâche peut l'indiquer elle-même (competence: "…"), sinon elle est déduite de la formule ou de la mise en forme attendue.
  function competence(t) {
    if (!t) return "Calculs";
    if (t.competence) return String(t.competence);
    if (t.type === "format") {
      var a = t.attendu || {};
      if (a.mfc) return "Mise en forme conditionnelle";
      if (a.page) return "Mise en page";
      if (a.bordures || a.exterieurEpais) return "Bordures";
      if (a.largeurMin || a.hauteurMin) return "Largeurs et hauteurs";
      return "Mise en forme";
    }
    var f = String(t.ref || t.corrige || "").toUpperCase() + " " + (t.mustUse || []).join(" ").toUpperCase();
    if (/(^|[^.A-Z])SI(\s*\(|\s|$)/.test(f)) return "Fonction SI";
    if (/&|CONCAT/.test(f)) return "Concaténation";
    if (/MOYENNE/.test(f)) return "MOYENNE";
    if (/PRODUIT/.test(f)) return "PRODUIT";
    if (/SOMME/.test(f)) return "SOMME";
    if (/\b(MAX|MIN|NB|NBVAL|NB\.SI)\b/.test(f)) return "MIN, MAX, NB";
    if (/\$/.test(f)) return "Références absolues";
    return "Calculs";
  }

  var CalcEngine = {
    version: "1.0.0",
    ERR: ERR,
    CalcError: CalcError,
    isError: isError,
    parse: parse,
    tokenize: tokenize,
    evaluate: evaluate,
    displayValue: displayValue,
    displayDate: displayDate,
    producesDate: function (f) { try { return producesDate(parse(f)); } catch (e) { return false; } },
    gridFromRows: gridFromRows,
    parseRef: parseRef,
    refName: refName,
    indexToCol: indexToCol,
    dateToSerial: dateToSerial,
    todaySerial: todaySerial,
    frToEn: frToEn,
    enToFr: enToFr,
    diagnose: diagnose,
    functionsUsed: functionsUsed,
    gradeTasks: gradeTasks,
    gradeAll: gradeAll,
    checkFormat: checkFormat,
    classerFormat: classerFormat,
    decimalesFormat: decimalesFormat,
    famille: famille,
    rangeCells: rangeCells,
    competence: competence,
    functionNames: function () { return Object.keys(FUNCS); },
  };

  root.CalcEngine = CalcEngine;
  if (typeof module !== "undefined" && module.exports) module.exports = CalcEngine;
})(typeof globalThis !== "undefined" ? globalThis : this);


// ===== Exercices.exemple.gs =====
/**
 * Exercices.exemple.gs — EXEMPLE PUBLIC (exercices de démonstration).
 *
 * Dans l'éditeur Apps Script, ce fichier s'appelle « Exercices.gs ».
 * Les vraies épreuves ne doivent JAMAIS être commitées : le dépôt est public (GitHub Pages gratuit).
 * Garde-les uniquement dans Apps Script (et éventuellement dans apps-script/Exercices.gs en local,
 * fichier ignoré par Git).
 *
 * FORMATIFS : la grille et les cellules doivent être IDENTIQUES à celles de l'énoncé public
 *             (content/calc/<id>.json). Un test automatique le vérifie.
 * SOMMATIFS : l'énoncé complet n'existe qu'ici ; il est envoyé à l'élève uniquement
 *             quand l'épreuve est ouverte, sans les formules de référence (ref).
 *
 * Chaque tâche : { id, cell, ref (formule de référence, syntaxe française), mustUse (fonctions
 * imposées), points, consigne, formatif (le formatif qui entraîne cette compétence) }. La correction compare la formule de l'élève à la référence sur
 * les données de l'énoncé ET sur 3 variantes des données : une formule « recopiée en dur »
 * (=5700, =SOMME(5700)…) est donc refusée.
 *
 * Tâche de mise en forme : { id, type: "format", plage, attendu: {…}, points, consigne }. Clés de attendu :
 * gras, italique, souligne, alignement, format, decimales, remplissage, couleurTexte, fusion, bordures,
 * exterieurEpais, largeurMin, hauteurMin, renvoi, mfc, et page : { orientation: "paysage", centrerH, centrerV,
 * enTete (true ou texte attendu), piedPage, ajusterLargeur, grille, margesMax (cm) } (Format › Page… de l'élève).
 * competence (facultatif) : nom de la compétence affichée dans le suivi ; sinon déduite (SOMME, Fonction SI, Bordures…).
 * SOMMATIFS : versions: { B: { grille: [...] } } donne à la moitié de la classe d'autres données (même structure,
 * mêmes tâches) ; la version de chaque élève est tirée de son code et notée dans l'onglet Sommatif.
 */

var FORMATIFS = {
  "calc-01-f1": {
    titre: "Budget de la classe verte",
    grille: [
      ["Poste", "Montant (€)", "", "Nombre d'élèves", 24],
      ["Transport", 450],
      ["Hébergement", 1280],
      ["Repas", 960],
      ["Activités", 540],
      ["Assurance", 85],
      ["Total", ""],
      ["Moyenne par poste", ""],
      ["Poste le plus cher", ""],
      ["Coût par élève", ""],
    ],
    indice: "Pour le total, la moyenne et le maximum, utilise une plage continue B2:B6 (deux-points). Pour le coût par élève, divise le total (B7) par la cellule qui contient le nombre d'élèves.",
    taches: [
      { id: "total", cell: "B7", ref: "=SOMME(B2:B6)", mustUse: ["SOMME"], points: 2 },
      { id: "moyenne", cell: "B8", ref: "=MOYENNE(B2:B6)", mustUse: ["MOYENNE"], points: 2 },
      { id: "max", cell: "B9", ref: "=MAX(B2:B6)", mustUse: ["MAX"], points: 2 },
      { id: "parEleve", cell: "B10", ref: "=B7/E1", mustUse: [], points: 2 },
    ],
  },
  "calc-01-f2": {
    titre: "Gestion du stock",
    grille: [
      ["Article", "Stock", "Seuil", "Action"],
      ["Clés USB", 42, 20, ""],
      ["Souris", 8, 15, ""],
      ["Claviers", 12, 10, ""],
      ["Câbles HDMI", 3, 10, ""],
      ["Casques", 25, 12, ""],
      ["", "", "", ""],
      ["Articles à commander", "", "", ""],
    ],
    indice: "En D2 : =SI(condition;\"Commander\";\"OK\") avec la condition « le stock est inférieur au seuil ». Recopie ensuite vers le bas. En B8, compte les « Commander » avec NB.SI.",
    taches: [
      { id: "d2", cell: "D2", ref: "=SI(B2<C2;\"Commander\";\"OK\")", mustUse: ["SI"], points: 1 },
      { id: "d3", cell: "D3", ref: "=SI(B3<C3;\"Commander\";\"OK\")", mustUse: ["SI"], points: 1 },
      { id: "d4", cell: "D4", ref: "=SI(B4<C4;\"Commander\";\"OK\")", mustUse: ["SI"], points: 1 },
      { id: "d5", cell: "D5", ref: "=SI(B5<C5;\"Commander\";\"OK\")", mustUse: ["SI"], points: 1 },
      { id: "d6", cell: "D6", ref: "=SI(B6<C6;\"Commander\";\"OK\")", mustUse: ["SI"], points: 1 },
      { id: "nb", cell: "B8", ref: "=NB.SI(D2:D6;\"Commander\")", mustUse: ["NB.SI"], points: 3 },
    ],
  },
  "calc-01-f3": {
    titre: "Bon de commande de fournitures",
    grille: [["Article", "Prix unitaire (€)", "Quantité", "Total (€)", "", "Taux de TVA", 0.21], ["Classeurs", 3.2, 25, ""], ["Stylos", 0.85, 120, ""], ["Cahiers", 1.6, 60, ""], ["Calculatrices", 12.5, 8, ""], ["Total HT", "", "", ""], ["TVA", "", "", ""], ["Total TTC", "", "", ""]],
    indice: "Total d'une ligne : =B2*C2, puis recopie. Total HT : =SOMME(D2:D5). TVA : le total HT multiplié par la cellule du taux (G1), jamais par 21. Total TTC : total HT + TVA.",
    taches: [
      { id: "d2", cell: "D2", ref: "=B2*C2", points: 1 },
      { id: "d3", cell: "D3", ref: "=B3*C3", points: 1 },
      { id: "d4", cell: "D4", ref: "=B4*C4", points: 1 },
      { id: "d5", cell: "D5", ref: "=B5*C5", points: 1 },
      { id: "d6", cell: "D6", ref: "=SOMME(D2:D5)", mustUse: ["SOMME"], points: 2 },
      { id: "d7", cell: "D7", ref: "=D6*G1", points: 2 },
      { id: "d8", cell: "D8", ref: "=D6+D7", points: 2 },
    ],
  },
  "calc-01-f4": {
    titre: "Primes des vendeurs",
    grille: [["Vendeur", "Ventes (€)", "Prime (€)", "", "Objectif (€)", 2000], ["Nadia", 2450, "", "", "Taux de prime", 0.05], ["Hugo", 1800, ""], ["Inès", 3100, ""], ["Tom", 1950, ""], ["Zoé", 2000, ""], ["", "", ""], ["Vendeurs avec prime", "", ""]],
    indice: "En C2 : =SI(B2>=$F$1;B2*$F$2;0). Les dollars gardent F1 et F2 pendant la recopie. Zoé a exactement l'objectif : utilise >=. En B8 : =NB.SI(C2:C6;\">0\").",
    taches: [
      { id: "c2", cell: "C2", ref: "=SI(B2>=$F$1;B2*$F$2;0)", mustUse: ["SI"], points: 1 },
      { id: "c3", cell: "C3", ref: "=SI(B3>=$F$1;B3*$F$2;0)", mustUse: ["SI"], points: 1 },
      { id: "c4", cell: "C4", ref: "=SI(B4>=$F$1;B4*$F$2;0)", mustUse: ["SI"], points: 1 },
      { id: "c5", cell: "C5", ref: "=SI(B5>=$F$1;B5*$F$2;0)", mustUse: ["SI"], points: 1 },
      { id: "c6", cell: "C6", ref: "=SI(B6>=$F$1;B6*$F$2;0)", mustUse: ["SI"], points: 1 },
      { id: "nb", cell: "B8", ref: "=NB.SI(C2:C6;\">0\")", mustUse: ["NB.SI"], points: 3 },
    ],
  },
  "calc-02-f1": {
    titre: "Relevé de notes mis en page",
    grille: [["Relevé de notes — Bureautique", "", "", "", ""], ["Élève", "Test 1", "Test 2", "Test 3", "Moyenne"], ["Alex Martin", 14, 12.5, 16, ""], ["Bilal Haddad", 9, 11, 8.5, ""], ["Chloé Lambert", 17, 15.5, 18, ""], ["Dylan Petit", 11.5, 9, 12, ""], ["Moyenne de la classe", "", "", "", ""]],
    indice: "Moyenne d'un élève : =MOYENNE(B3:D3). Une décimale : bouton 0,0 puis « supprimer une décimale », ou Format › Cellules…. Contour épais : après « Toutes les bordures », choisis « Bordure extérieure épaisse ».",
    taches: [{"id": "e3", "cell": "E3", "ref": "=MOYENNE(B3:D3)", "consigne": "Moyenne de l'élève (MOYENNE).", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "e4", "cell": "E4", "ref": "=MOYENNE(B4:D4)", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "e5", "cell": "E5", "ref": "=MOYENNE(B5:D5)", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "e6", "cell": "E6", "ref": "=MOYENNE(B6:D6)", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "b7", "cell": "B7", "ref": "=MOYENNE(B3:B6)", "consigne": "Moyenne de la classe pour ce test.", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "c7", "cell": "C7", "ref": "=MOYENNE(C3:C6)", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "d7", "cell": "D7", "ref": "=MOYENNE(D3:D6)", "points": 1, "mustUse": ["MOYENNE"]}, {"id": "titre", "type": "format", "plage": "A1:E1", "attendu": {"fusion": true}, "consigne": "Titre fusionné et centré sur A1:E1.", "points": 1}, {"id": "entetes", "type": "format", "plage": "A2:E2", "attendu": {"gras": true, "alignement": "centre", "remplissage": true}, "consigne": "En-têtes en gras, centrés, avec une couleur d'arrière-plan.", "points": 1}, {"id": "decimales", "type": "format", "plage": "B3:E7", "attendu": {"format": "decimal", "decimales": 1}, "consigne": "Notes et moyennes avec exactement 1 décimale.", "points": 2}, {"id": "quadrillage", "type": "format", "plage": "A2:E7", "attendu": {"bordures": "toutes"}, "consigne": "Toutes les bordures sur A2:E7.", "points": 1}, {"id": "contour", "type": "format", "plage": "A2:E7", "attendu": {"bordures": "exterieur", "exterieurEpais": true}, "consigne": "Contour épais autour de A2:E7.", "points": 1}, {"id": "largeur", "type": "format", "plage": "A2:A7", "attendu": {"largeurMin": 150}, "consigne": "Colonne A assez large.", "points": 1}],
  },
  "calc-03-f1": {
    titre: "Résultats de l'interrogation",
    grille: [["Prénom", "Nom", "Note /20", "Résultat", "Message"], ["Alex", "Martin", 14, "", ""], ["Bilal", "Haddad", 8, "", ""], ["Chloé", "Lambert", 11, "", ""], ["Dylan", "Petit", 9.5, "", ""], ["Emma", "Renard", 10, "", ""]],
    indice: "D2 : =SI(C2>=10;\"Réussi\";\"Échec\"). E2 : =A2&\" : \"&D2. Mise en forme conditionnelle : sélectionne la plage puis Format › Conditionnel › Condition….",
    taches: [{"id": "d2", "cell": "D2", "ref": "=SI(C2>=10;\"Réussi\";\"Échec\")", "consigne": "Résultat (SI) : Réussi à partir de 10.", "points": 1, "mustUse": ["SI"]}, {"id": "d3", "cell": "D3", "ref": "=SI(C3>=10;\"Réussi\";\"Échec\")", "points": 1, "mustUse": ["SI"]}, {"id": "d4", "cell": "D4", "ref": "=SI(C4>=10;\"Réussi\";\"Échec\")", "points": 1, "mustUse": ["SI"]}, {"id": "d5", "cell": "D5", "ref": "=SI(C5>=10;\"Réussi\";\"Échec\")", "points": 1, "mustUse": ["SI"]}, {"id": "d6", "cell": "D6", "ref": "=SI(C6>=10;\"Réussi\";\"Échec\")", "points": 1, "mustUse": ["SI"]}, {"id": "e2", "cell": "E2", "ref": "=A2&\" : \"&D2", "consigne": "Message : « Alex : Réussi ».", "points": 1}, {"id": "e3", "cell": "E3", "ref": "=A3&\" : \"&D3", "points": 1}, {"id": "e4", "cell": "E4", "ref": "=A4&\" : \"&D4", "points": 1}, {"id": "e5", "cell": "E5", "ref": "=A5&\" : \"&D5", "points": 1}, {"id": "e6", "cell": "E6", "ref": "=A6&\" : \"&D6", "points": 1}, {"id": "echecs", "type": "format", "plage": "D2:D6", "attendu": {"mfc": {"condition": {"type": "texte", "op": "contient", "valeurs": ["Échec"]}, "couleur": "rouge"}}, "consigne": "Les « Échec » en rouge (mise en forme conditionnelle).", "points": 2}, {"id": "notes", "type": "format", "plage": "C2:C6", "attendu": {"mfc": {"condition": {"type": "nombre", "op": "superieurEgal", "valeurs": [10]}, "couleur": "vert"}}, "consigne": "Les notes d'au moins 10 en vert (mise en forme conditionnelle).", "points": 2}],
  },
  "calc-01-f5": {
    titre: "Répétition générale : devis BureauPlus",
    grille: [["Article", "Prix unitaire (€)", "Quantité", "Total (€)", "", "Paramètres", ""], ["Chaise de bureau", 89, 4, "", "", "Seuil de remise (€)", 600], ["Lampe LED", 24.5, 6, "", "", "Taux de remise", 0.08], ["Caisson à tiroirs", 119, 1, "", "", "Taux de TVA", 0.21], ["Repose-pieds", 32, 5, "", "", "", ""], ["Total HT", "", "", "", "", "", ""], ["Remise", "", "", "", "", "", ""], ["TVA", "", "", "", "", "", ""], ["Total TTC", "", "", "", "", "", ""], ["Lignes avec quantité ≥ 5", "", "", "", "", "", ""]],
    indice: "Totaux de ligne : =B2*C2. Total HT : =SOMME(D2:D5). Remise : =SI(D6>=G2;D6*G3;0). TVA : =(D6-D7)*G4. Total TTC : =D6-D7+D8. Lignes : =NB.SI(C2:C5;\">=5\").",
    taches: [{"id": "d2", "cell": "D2", "ref": "=B2*C2", "consigne": "Total de la ligne (prix × quantité).", "points": 1}, {"id": "d3", "cell": "D3", "ref": "=B3*C3", "consigne": "Total de la ligne.", "points": 1}, {"id": "d4", "cell": "D4", "ref": "=B4*C4", "consigne": "Total de la ligne.", "points": 1}, {"id": "d5", "cell": "D5", "ref": "=B5*C5", "consigne": "Total de la ligne.", "points": 1}, {"id": "d6", "cell": "D6", "ref": "=SOMME(D2:D5)", "mustUse": ["SOMME"], "consigne": "Total HT avec SOMME.", "points": 2}, {"id": "d7", "cell": "D7", "ref": "=SI(D6>=G2;D6*G3;0)", "mustUse": ["SI"], "consigne": "Remise : si le total HT atteint le seuil (G2), total HT × taux (G3), sinon 0.", "points": 3}, {"id": "d8", "cell": "D8", "ref": "=(D6-D7)*G4", "consigne": "TVA sur le total HT après remise.", "points": 2}, {"id": "d9", "cell": "D9", "ref": "=D6-D7+D8", "consigne": "Total TTC.", "points": 2}, {"id": "d10", "cell": "D10", "ref": "=NB.SI(C2:C5;\">=5\")", "mustUse": ["NB.SI"], "consigne": "Nombre de lignes dont la quantité est d'au moins 5 (NB.SI).", "points": 2}],
  },
  "calc-03-f2": {
    titre: "Répétition générale : bulletin de la classe",
    grille: [["Bulletin — 2e période", "", "", "", "", "", "", ""], ["Prénom", "Nom", "Français", "Math", "Sciences", "Moyenne", "Résultat", "Élève", "", "Seuil de réussite", 12], ["Lina", "Collin", 13, 11, 14.5, "", "", ""], ["Malik", "Bernard", 10, 9.5, 12, "", "", ""], ["Nora", "Simon", 16, 17, 15, "", "", ""], ["Oscar", "Leroy", 8, 11.5, 10, "", "", ""], ["Moyenne de la classe", "", "", "", "", "", "", ""]],
    indice: "F3 : =MOYENNE(C3:E3). G3 : =SI(F3>=$K$2;\"Réussi\";\"Échec\"). H3 : =A3&\" \"&B3. La mise en page se règle dans Format › Page… (onglet Page : Paysage, Centrer horizontalement ; En-tête : ton nom).",
    taches: [{"id": "f3", "cell": "F3", "ref": "=MOYENNE(C3:E3)", "mustUse": ["MOYENNE"], "consigne": "Moyenne de l'élève (MOYENNE).", "points": 1}, {"id": "f4", "cell": "F4", "ref": "=MOYENNE(C4:E4)", "mustUse": ["MOYENNE"], "consigne": "Moyenne de l'élève.", "points": 1}, {"id": "f5", "cell": "F5", "ref": "=MOYENNE(C5:E5)", "mustUse": ["MOYENNE"], "consigne": "Moyenne de l'élève.", "points": 1}, {"id": "f6", "cell": "F6", "ref": "=MOYENNE(C6:E6)", "mustUse": ["MOYENNE"], "consigne": "Moyenne de l'élève.", "points": 1}, {"id": "g3", "cell": "G3", "ref": "=SI(F3>=$K$2;\"Réussi\";\"Échec\")", "mustUse": ["SI"], "consigne": "« Réussi » si la moyenne atteint le seuil (K2), sinon « Échec ».", "points": 1}, {"id": "g4", "cell": "G4", "ref": "=SI(F4>=$K$2;\"Réussi\";\"Échec\")", "mustUse": ["SI"], "consigne": "Résultat.", "points": 1}, {"id": "g5", "cell": "G5", "ref": "=SI(F5>=$K$2;\"Réussi\";\"Échec\")", "mustUse": ["SI"], "consigne": "Résultat.", "points": 1}, {"id": "g6", "cell": "G6", "ref": "=SI(F6>=$K$2;\"Réussi\";\"Échec\")", "mustUse": ["SI"], "consigne": "Résultat.", "points": 1}, {"id": "h3", "cell": "H3", "ref": "=A3&\" \"&B3", "consigne": "Prénom et nom séparés par un espace.", "points": 1}, {"id": "h4", "cell": "H4", "ref": "=A4&\" \"&B4", "consigne": "Prénom et nom.", "points": 1}, {"id": "h5", "cell": "H5", "ref": "=A5&\" \"&B5", "consigne": "Prénom et nom.", "points": 1}, {"id": "h6", "cell": "H6", "ref": "=A6&\" \"&B6", "consigne": "Prénom et nom.", "points": 1}, {"id": "f7", "cell": "F7", "ref": "=MOYENNE(F3:F6)", "mustUse": ["MOYENNE"], "consigne": "Moyenne de la classe.", "points": 1}, {"id": "titre", "type": "format", "plage": "A1:H1", "attendu": {"fusion": true, "gras": true}, "consigne": "Titre fusionné et centré sur A1:H1, en gras.", "points": 1}, {"id": "decimales", "type": "format", "plage": "C3:F7", "attendu": {"format": "decimal", "decimales": 1}, "consigne": "Notes et moyennes (C3:F7) avec une décimale.", "points": 1}, {"id": "contour", "type": "format", "plage": "A2:H7", "attendu": {"bordures": "toutes", "exterieurEpais": true}, "consigne": "Toutes les bordures sur A2:H7, contour épais.", "points": 2}, {"id": "echecs", "type": "format", "plage": "G3:G6", "attendu": {"mfc": {"condition": {"type": "texte", "op": "contient", "valeurs": ["Échec"]}, "couleur": "rouge"}}, "consigne": "Mise en forme conditionnelle : les « Échec » en rouge.", "points": 2}, {"id": "page", "type": "format", "plage": "A1:H7", "attendu": {"page": {"orientation": "paysage", "centrerH": true, "enTete": true}}, "consigne": "Mise en page : paysage, tableau centré horizontalement, ton prénom et ton nom dans l'en-tête (Format › Page…). Vérifie avec Fichier › Aperçu.", "points": 2}],
  },
};

var SOMMATIFS = {
  "S1": {
    titre: "Facture Differt",
    // Formatifs qui préparent cette épreuve (affichés au professeur avant l'ouverture)
    preparation: ["calc-01-f1", "calc-01-f2", "calc-01-f3", "calc-01-f4", "calc-01-f5"],
    consigne: "Complète la facture de la société Differt. Utilise toujours des références de cellules (jamais de nombres recopiés) : les paramètres de la colonne G doivent pouvoir changer sans que tu doives modifier tes formules.",
    grille: [
      ["Article", "Prix unitaire (€)", "Quantité", "Total (€)", "", "Paramètres", ""],
      ["Écran 24 pouces", 149.9, 2, "", "", "Seuil de remise (€)", 500],
      ["Clavier sans fil", 39.5, 6, "", "", "Taux de remise", 0.1],
      ["Webcam HD", 59, 3, "", "", "Taux de TVA", 0.21],
      ["Station d'accueil", 129, 1, "", "", "", ""],
      ["Total HT", "", "", "", "", "", ""],
      ["Remise", "", "", "", "", "", ""],
      ["TVA", "", "", "", "", "", ""],
      ["Total TTC", "", "", "", "", "", ""],
      ["Lignes avec quantité ≥ 5", "", "", "", "", "", ""],
    ],
    // Version B : mêmes tâches et même structure, autres données (tirée au hasard pour la moitié de la classe).
    versions: {
      B: {
        grille: [
          ["Article", "Prix unitaire (€)", "Quantité", "Total (€)", "", "Paramètres", ""],
          ["Imprimante laser", 189, 1, "", "", "Seuil de remise (€)", 400],
          ["Souris ergonomique", 24.9, 8, "", "", "Taux de remise", 0.05],
          ["Casque audio", 45, 2, "", "", "Taux de TVA", 0.21],
          ["Disque SSD 1 To", 79.5, 5, "", "", "", ""],
          ["Total HT", "", "", "", "", "", ""],
          ["Remise", "", "", "", "", "", ""],
          ["TVA", "", "", "", "", "", ""],
          ["Total TTC", "", "", "", "", "", ""],
          ["Lignes avec quantité ≥ 5", "", "", "", "", "", ""],
        ],
      },
    },
    largeurs: { A: 190, B: 120, C: 80, D: 110, F: 150, G: 80 },
    mise_en_forme: { gras: ["A1:G1", "A6:A10"], monetaire: ["B2:B5", "D2:D9"], pourcent: ["G3:G4"] },
    taches: [
      { id: "d2", cell: "D2", formatif: "calc-01-f3", ref: "=B2*C2", consigne: "Total de la ligne (prix × quantité).", points: 1 },
      { id: "d3", cell: "D3", formatif: "calc-01-f3", ref: "=B3*C3", consigne: "Total de la ligne.", points: 1 },
      { id: "d4", cell: "D4", formatif: "calc-01-f3", ref: "=B4*C4", consigne: "Total de la ligne.", points: 1 },
      { id: "d5", cell: "D5", formatif: "calc-01-f3", ref: "=B5*C5", consigne: "Total de la ligne.", points: 1 },
      { id: "d6", cell: "D6", formatif: "calc-01-f1", ref: "=SOMME(D2:D5)", mustUse: ["SOMME"], consigne: "Total HT avec la fonction SOMME.", points: 2 },
      { id: "d7", cell: "D7", formatif: "calc-01-f4", ref: "=SI(D6>=G2;D6*G3;0)", mustUse: ["SI"], consigne: "Remise : si le total HT atteint le seuil (G2), la remise vaut total HT × taux (G3), sinon 0.", points: 3 },
      { id: "d8", cell: "D8", formatif: "calc-01-f3", ref: "=(D6-D7)*G4", consigne: "TVA calculée sur le total HT après remise.", points: 2 },
      { id: "d9", cell: "D9", formatif: "calc-01-f3", ref: "=D6-D7+D8", consigne: "Total TTC.", points: 2 },
      { id: "d10", cell: "D10", formatif: "calc-01-f2", ref: "=NB.SI(C2:C5;\">=5\")", mustUse: ["NB.SI"], consigne: "Nombre de lignes dont la quantité est d'au moins 5 (NB.SI).", points: 2 },
    ],
  },
  "S2": {
    titre: "Bulletin de la classe",
    consigne: "Complète et mets en page le bulletin (mise en page d'impression comprise : Format › Page…). Utilise des références de cellules (le seuil de réussite est en K2) : jamais de nombres ni de noms recopiés.",
    preparation: ["calc-02-f1", "calc-03-f1", "calc-01-f4", "calc-03-f2"],
    grille: [["Bulletin — 3e période", "", "", "", "", "", "", ""], ["Prénom", "Nom", "Français", "Math", "Sciences", "Moyenne", "Résultat", "Élève", "", "Seuil de réussite", 10], ["Alex", "Martin", 14, 12.5, 16, "", "", ""], ["Bilal", "Haddad", 9, 11, 8.5, "", "", ""], ["Chloé", "Lambert", 17, 15.5, 18, "", "", ""], ["Dylan", "Petit", 11.5, 9, 8, "", "", ""], ["Emma", "Renard", 10, 12, 9, "", "", ""], ["Moyenne de la classe", "", "", "", "", "", "", ""]],
    versions: {
      B: { grille: [["Bulletin — 3e période", "", "", "", "", "", "", ""], ["Prénom", "Nom", "Français", "Math", "Sciences", "Moyenne", "Résultat", "Élève", "", "Seuil de réussite", 10], ["Farah", "Benali", 12, 8.5, 11, "", "", ""], ["Gaël", "Dubois", 15, 16.5, 14, "", "", ""], ["Hugo", "Lemaire", 7.5, 10, 9, "", "", ""], ["Inès", "Moreau", 13, 11.5, 12, "", "", ""], ["Jules", "Fontaine", 9.5, 8, 11, "", "", ""], ["Moyenne de la classe", "", "", "", "", "", "", ""]] },
    },
    largeurs: { A: 90, B: 90, J: 120 },
    mise_en_forme: { gras: [] },
    taches: [{"id": "f3", "cell": "F3", "ref": "=MOYENNE(C3:E3)", "consigne": "Moyenne de l'élève (MOYENNE).", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "f4", "cell": "F4", "ref": "=MOYENNE(C4:E4)", "consigne": "Moyenne de l'élève.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "f5", "cell": "F5", "ref": "=MOYENNE(C5:E5)", "consigne": "Moyenne de l'élève.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "f6", "cell": "F6", "ref": "=MOYENNE(C6:E6)", "consigne": "Moyenne de l'élève.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "f7", "cell": "F7", "ref": "=MOYENNE(C7:E7)", "consigne": "Moyenne de l'élève.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "g3", "cell": "G3", "ref": "=SI(F3>=$K$2;\"Réussi\";\"Échec\")", "consigne": "« Réussi » si la moyenne atteint le seuil (K2), sinon « Échec ».", "points": 1, "mustUse": ["SI"], "formatif": "calc-03-f1"}, {"id": "g4", "cell": "G4", "ref": "=SI(F4>=$K$2;\"Réussi\";\"Échec\")", "consigne": "Résultat.", "points": 1, "mustUse": ["SI"], "formatif": "calc-03-f1"}, {"id": "g5", "cell": "G5", "ref": "=SI(F5>=$K$2;\"Réussi\";\"Échec\")", "consigne": "Résultat.", "points": 1, "mustUse": ["SI"], "formatif": "calc-03-f1"}, {"id": "g6", "cell": "G6", "ref": "=SI(F6>=$K$2;\"Réussi\";\"Échec\")", "consigne": "Résultat.", "points": 1, "mustUse": ["SI"], "formatif": "calc-03-f1"}, {"id": "g7", "cell": "G7", "ref": "=SI(F7>=$K$2;\"Réussi\";\"Échec\")", "consigne": "Résultat.", "points": 1, "mustUse": ["SI"], "formatif": "calc-03-f1"}, {"id": "h3", "cell": "H3", "ref": "=A3&\" \"&B3", "consigne": "Prénom et nom séparés par un espace.", "points": 1, "formatif": "calc-03-f1"}, {"id": "h4", "cell": "H4", "ref": "=A4&\" \"&B4", "consigne": "Prénom et nom.", "points": 1, "formatif": "calc-03-f1"}, {"id": "h5", "cell": "H5", "ref": "=A5&\" \"&B5", "consigne": "Prénom et nom.", "points": 1, "formatif": "calc-03-f1"}, {"id": "h6", "cell": "H6", "ref": "=A6&\" \"&B6", "consigne": "Prénom et nom.", "points": 1, "formatif": "calc-03-f1"}, {"id": "h7", "cell": "H7", "ref": "=A7&\" \"&B7", "consigne": "Prénom et nom.", "points": 1, "formatif": "calc-03-f1"}, {"id": "c8", "cell": "C8", "ref": "=MOYENNE(C3:C7)", "consigne": "Moyenne de la classe.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "d8", "cell": "D8", "ref": "=MOYENNE(D3:D7)", "consigne": "Moyenne de la classe.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "e8", "cell": "E8", "ref": "=MOYENNE(E3:E7)", "consigne": "Moyenne de la classe.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "f8", "cell": "F8", "ref": "=MOYENNE(F3:F7)", "consigne": "Moyenne de la classe.", "points": 1, "mustUse": ["MOYENNE"], "formatif": "calc-02-f1"}, {"id": "titre", "type": "format", "plage": "A1:H1", "attendu": {"fusion": true, "gras": true}, "consigne": "Titre fusionné et centré sur A1:H1, en gras.", "points": 1, "formatif": "calc-02-f1"}, {"id": "entetes", "type": "format", "plage": "A2:H2", "attendu": {"gras": true, "alignement": "centre"}, "consigne": "En-têtes A2:H2 en gras et centrés.", "points": 1, "formatif": "calc-02-f1"}, {"id": "decimales", "type": "format", "plage": "C3:F8", "attendu": {"format": "decimal", "decimales": 1}, "consigne": "Notes et moyennes (C3:F8) avec une décimale.", "points": 2, "formatif": "calc-02-f1"}, {"id": "quadrillage", "type": "format", "plage": "A2:H8", "attendu": {"bordures": "toutes"}, "consigne": "Toutes les bordures sur A2:H8.", "points": 1, "formatif": "calc-02-f1"}, {"id": "contour", "type": "format", "plage": "A2:H8", "attendu": {"bordures": "exterieur", "exterieurEpais": true}, "consigne": "Contour épais autour de A2:H8.", "points": 1, "formatif": "calc-02-f1"}, {"id": "echecs", "type": "format", "plage": "G3:G7", "attendu": {"mfc": {"condition": {"type": "texte", "op": "contient", "valeurs": ["Échec"]}, "couleur": "rouge"}}, "consigne": "Mise en forme conditionnelle : les « Échec » en rouge.", "points": 2, "formatif": "calc-03-f1"}, {"id": "moyennes", "type": "format", "plage": "F3:F7", "attendu": {"mfc": {"condition": {"type": "nombre", "op": "inferieur", "valeurs": [10]}, "couleur": "rouge"}}, "consigne": "Mise en forme conditionnelle : les moyennes inférieures à 10 en rouge.", "points": 2, "formatif": "calc-03-f1"}, {"id": "largeur", "type": "format", "plage": "H2:H8", "attendu": {"largeurMin": 140}, "consigne": "Colonne H assez large pour lire les noms.", "points": 1, "formatif": "calc-02-f1"}, {"id": "page", "type": "format", "plage": "A1:H8", "attendu": {"page": {"orientation": "paysage", "centrerH": true, "enTete": true}}, "consigne": "Mise en page : paysage, tableau centré horizontalement, ton prénom et ton nom dans l'en-tête (Format › Page…).", "points": 2, "formatif": "calc-03-f2"}],
  },
};


// ===== Code.gs =====
/**
 * Code.gs — Serveur de la plateforme (Google Apps Script, déployé en « Application Web »).
 *
 * Fichiers du projet Apps Script :
 *   - Code.gs       : ce fichier (routage, élèves, enregistrement, configuration)
 *   - Exercices.gs  : corrigés du formatif et énoncés + corrigés du sommatif (JAMAIS publiés sur GitHub Pages)
 *   - Engine.gs     : copie EXACTE de js/engine/calc-engine.js (moteur de formules partagé)
 *
 * Contrat d'échange : voir docs/contrat-api.md
 * Structure du classeur : voir docs/schema-sheet.md
 */

var VERSION_API = "1.0";

var ONGLETS = {
  CONFIG: "Configuration",
  ELEVES: "Élèves",
  FORMATIF: "Formatif",
  SOMMATIF: "Sommatif",
  SYNTHESE: "Synthèse",
  JOURNAL: "Journal",
  PROGRESSION: "Progression",
  BROUILLONS: "Brouillons",
  PERIODES: "Périodes",
  BULLETIN: "Bulletin",
};

var ENTETES = {};
ENTETES[ONGLETS.CONFIG] = ["Clé", "Valeur", "Description"];
ENTETES[ONGLETS.ELEVES] = ["Code", "Nom", "Prénom", "Classe", "Actif", "Créé le"];
ENTETES[ONGLETS.FORMATIF] = ["Horodatage", "Code", "Nom", "Prénom", "Classe", "Exercice", "Essai", "Score", "Max", "Indice", "Validé", "Détail", "Id envoi"];
ENTETES[ONGLETS.SOMMATIF] = ["Horodatage", "Code", "Nom", "Prénom", "Classe", "Épreuve", "Score", "Max", "Note /20", "Note /10", "Début", "Fin", "Durée (min)", "Sorties d'onglet", "Collages", "Détail", "Id envoi", "Remise", "Version"];
ENTETES[ONGLETS.JOURNAL] = ["Horodatage", "Action", "Code", "Message"];
ENTETES[ONGLETS.PROGRESSION] = ["Horodatage", "Code", "Nom", "Prénom", "Classe", "Activité", "Type", "État", "Score", "Max", "Id envoi"];
ENTETES[ONGLETS.BROUILLONS] = ["Code", "Épreuve", "Réponses (JSON)", "Mise en forme (JSON)", "Mis à jour"];
ENTETES[ONGLETS.PERIODES] = ["Période", "Début", "Fin"];

// Colonnes (index à partir de 0) relues par le code : ne pas déplacer les colonnes existantes, seulement en ajouter à droite.
var COL = { FORMATIF_ID: 12, SOMMATIF_ID: 16, PROGRESSION_ID: 10 };
// Minutes pendant lesquelles une copie partie à l'heure limite peut encore arriver (réseau lent, file d'attente).
var TOLERANCE_MIN = 10;

var CONFIG_DEFAUT = [
  ["CodeProfesseur", "", "Code d'accès enseignant (généré automatiquement, à garder secret)"],
  ["UrlSite", "https://ljoinnot.github.io/plateforme-calc/", "Adresse du site (utilisée dans les messages aux élèves)"],
  ["SommatifActif", "S1", "Identifiant de l'épreuve sommative en cours (voir Exercices.gs)"],
  ["EtatSommatif", "FERME", "FERME ou OUVERT (modifiable depuis le panneau enseignant)"],
  ["FinSommatif", "", "Heure limite de l'épreuve (obligatoire pour l'ouvrir) : à l'heure dite, les copies partent automatiquement"],
  ["MotDePasseSommatif", "", "Mot de passe supplémentaire (facultatif, vide = aucun)"],
  ["PublierResultats", "NON", "OUI = les élèves peuvent consulter leur note et le corrigé du sommatif"],
  ["PenaliteIndice", "0.5", "Points retirés quand un élève débloque un indice au formatif"],
  ["EssaisMaxFormatif", "5", "Nombre d'essais permis par formatif (0 = illimité). Le panneau enseignant peut en accorder d'autres à un élève"],
];

// Connexions : au-delà de ECHECS_MAX codes faux depuis un même poste, ce poste attend BLOCAGE_MIN minutes.
var ECHECS_MAX = 10;
var BLOCAGE_MIN = 15;

// Alphabet sans caractères ambigus (pas de 0/O, 1/I/L)
var ALPHABET_CODE = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

// ============================================================================
// Points d'entrée HTTP
// ============================================================================
function doGet(e) {
  return repondre({ ok: true, service: "plateforme-calc", version: VERSION_API });
}

function doPost(e) {
  var requete;
  try {
    requete = JSON.parse(e && e.postData && e.postData.contents || "{}");
    oublier();
  } catch (err) {
    return repondre({ ok: false, erreur: "Requête illisible" });
  }
  try {
    var action = String(requete.action || "");
    var gestionnaire = ACTIONS[action];
    if (!gestionnaire) return repondre({ ok: false, erreur: "Action inconnue : " + action });
    return repondre(gestionnaire(requete));
  } catch (err) {
    journaliser(requete && requete.action, requete && requete.code, String(err && err.stack || err));
    return repondre({ ok: false, erreur: err && err.messageUtilisateur ? err.messageUtilisateur : "Erreur du serveur, réessaie dans quelques secondes." });
  }
}

function repondre(objet) {
  return ContentService.createTextOutput(JSON.stringify(objet)).setMimeType(ContentService.MimeType.JSON);
}

function ErreurUtilisateur(message) {
  this.messageUtilisateur = message;
  this.stack = message;
}

var ACTIONS = {
  "connexion": actionConnexion,
  "formatif.soumettre": actionFormatifSoumettre,
  "formatif.indice": actionFormatifIndice,
  "progression.enregistrer": actionProgressionEnregistrer,
  "sommatif.sauver": actionSommatifSauver,
  "sommatif.etat": actionSommatifEtat,
  "sommatif.ouvrir": actionSommatifOuvrir,
  "sommatif.rendre": actionSommatifRendre,
  "resultats": actionResultats,
  "admin.etat": actionAdminEtat,
  "admin.config": actionAdminConfig,
  "admin.eleves.importer": actionAdminElevesImporter,
  "admin.eleves.messages": actionAdminElevesMessages,
  "admin.bulletin": actionAdminBulletin,
  "admin.recommencer": actionAdminRecommencer,
  "admin.suivi": actionAdminSuivi,
  "admin.test.nettoyer": actionAdminTestNettoyer,
};

// ============================================================================
// Accès au classeur
// ============================================================================
function classeur() { return SpreadsheetApp.getActiveSpreadsheet(); }

function onglet(nom) {
  var ss = classeur();
  var sh = ss.getSheetByName(nom);
  if (!sh) {
    sh = ss.insertSheet(nom);
    if (ENTETES[nom]) {
      sh.getRange(1, 1, 1, ENTETES[nom].length).setValues([ENTETES[nom]]).setFontWeight("bold");
      sh.setFrozenRows(1);
    }
  }
  return sh;
}

// Lecture d'un onglet, mémorisée le temps d'une requête (une même requête relisait plusieurs fois les mêmes onglets).
// La mémoire est vidée à chaque écriture et à l'entrée du verrou, pour toujours décider sur des données fraîches.
var MEMO_LIGNES = {};
function lignes(nom) {
  if (MEMO_LIGNES[nom]) return MEMO_LIGNES[nom];
  var sh = onglet(nom);
  var n = sh.getLastRow();
  var data = n < 2 ? [] : sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues();
  MEMO_LIGNES[nom] = data;
  return data;
}
function oublier(nom) { if (nom) delete MEMO_LIGNES[nom]; else MEMO_LIGNES = {}; }

function ajouterLigne(nom, valeurs) {
  onglet(nom).appendRow(valeurs);
  oublier(nom);
}

// Cache partagé entre requêtes (30 s) pour la configuration et la liste des élèves, lues à chaque appel.
function cacheScript() {
  try { return typeof CacheService !== "undefined" ? CacheService.getScriptCache() : null; } catch (e) { return null; }
}
function lignesPartagees(nom) {
  var c = cacheScript();
  if (!c) return lignes(nom);
  var v = c.get("l_" + nom);
  if (v) { try { return JSON.parse(v); } catch (e) { /* relire */ } }
  var data = lignes(nom);
  try { c.put("l_" + nom, JSON.stringify(data), 30); } catch (e) { /* trop gros : pas de cache */ }
  return data;
}
function oublierPartage(nom) { var c = cacheScript(); if (c) try { c.remove("l_" + nom); } catch (e) { /* ignore */ } }

/** Envoi déjà enregistré ? (le navigateur renvoie le même identifiant tant qu'il n'a pas reçu de confirmation) */
function ligneEnvoi(nom, col, idEnvoi) {
  if (!idEnvoi) return null;
  var id = String(idEnvoi);
  var data = lignes(nom);
  for (var i = data.length - 1; i >= 0; i--) if (String(data[i][col]) === id) return data[i];
  return null;
}

function idEnvoiPropre(v) { return String(v || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64); }

function avecVerrou(fn) {
  var verrou = LockService.getScriptLock();
  verrou.waitLock(25000);
  oublier();
  try { return fn(); } finally { verrou.releaseLock(); }
}

function journaliser(action, code, message) {
  try { ajouterLigne(ONGLETS.JOURNAL, [new Date(), action || "", code || "", String(message).slice(0, 2000)]); } catch (e) { /* ignore */ }
}

// ============================================================================
// Configuration
// ============================================================================
function lireConfig() {
  var cfg = {};
  lignesPartagees(ONGLETS.CONFIG).forEach(function (l) { if (l[0]) cfg[String(l[0])] = l[1]; });
  return cfg;
}

function ecrireConfig(cle, valeur) {
  var sh = onglet(ONGLETS.CONFIG);
  var data = lignes(ONGLETS.CONFIG);
  for (var i = 0; i < data.length; i++) {
    if (String(data[i][0]) === cle) { sh.getRange(i + 2, 2).setValue(valeur); oublier(ONGLETS.CONFIG); oublierPartage(ONGLETS.CONFIG); return; }
  }
  sh.appendRow([cle, valeur, ""]);
  oublier(ONGLETS.CONFIG); oublierPartage(ONGLETS.CONFIG);
}

function finSommatif(cfg) {
  if (!cfg.FinSommatif) return null;
  var fin = cfg.FinSommatif instanceof Date ? cfg.FinSommatif : new Date(cfg.FinSommatif);
  return isNaN(fin.getTime()) ? null : fin;
}

function sommatifEstOuvert(cfg) {
  if (String(cfg.EtatSommatif).toUpperCase() !== "OUVERT") return false;
  var fin = finSommatif(cfg);
  if (fin && new Date() > fin) return false;
  return true;
}

// Heure limite dépassée de plus que la tolérance : plus aucune copie « à l'heure » ne peut arriver.
function delaiEchu(cfg) {
  var fin = finSommatif(cfg);
  return !!fin && new Date().getTime() > fin.getTime() + TOLERANCE_MIN * 60000;
}

// ============================================================================
// Identification
// ============================================================================
function normaliserCode(code) {
  return String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function trouverUtilisateur(code) {
  var c = normaliserCode(code);
  if (c.length < 6) return null;
  var cfg = lireConfig();
  if (cfg.CodeProfesseur && normaliserCode(cfg.CodeProfesseur) === c) {
    return { role: "prof", code: c, prenom: "Professeur", nom: "", classe: "" };
  }
  var data = lignesPartagees(ONGLETS.ELEVES);
  for (var i = 0; i < data.length; i++) {
    if (normaliserCode(data[i][0]) === c && String(data[i][4]).toUpperCase() !== "NON") {
      return { role: "eleve", code: c, nom: String(data[i][1]), prenom: String(data[i][2]), classe: String(data[i][3]) };
    }
  }
  return null;
}

function identifier(req) {
  var c = cacheScript();
  var poste = "p_" + String(req.poste || "inconnu").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);
  if (c && Number(c.get(poste) || 0) >= ECHECS_MAX) {
    throw new ErreurUtilisateur("Trop de codes erronés depuis cet ordinateur. Attends " + BLOCAGE_MIN + " minutes ou demande ton code à ton professeur.");
  }
  var u = trouverUtilisateur(req.code);
  if (!u && c) {
    try {
      c.put(poste, String(Number(c.get(poste) || 0) + 1), BLOCAGE_MIN * 60);
      // Beaucoup d'échecs sur toute la plateforme : chaque nouvel échec est ralenti (devinette à grande échelle).
      var global = Number(c.get("echecs_global") || 0) + 1;
      c.put("echecs_global", String(global), 600);
      if (global > 100 && typeof Utilities !== "undefined") Utilities.sleep(2000);
    } catch (e) { /* ignore */ }
  }
  return u;
}

function exigerEleve(req) {
  var u = identifier(req);
  if (!u) throw new ErreurUtilisateur("Code inconnu. Vérifie ton code personnel.");
  return u;
}

function exigerProf(req) {
  var u = identifier(req);
  if (!u || u.role !== "prof") throw new ErreurUtilisateur("Accès réservé à l'enseignant.");
  return u;
}

function genererCode(longueur, existants) {
  for (;;) {
    var s = "";
    for (var i = 0; i < longueur; i++) s += ALPHABET_CODE.charAt(Math.floor(Math.random() * ALPHABET_CODE.length));
    if (!existants[s]) { existants[s] = true; return s; }
  }
}

function formaterCode(c) { return c.length === 8 ? c.slice(0, 4) + "-" + c.slice(4) : c; }

// ============================================================================
// Actions élève
// ============================================================================
function actionConnexion(req) {
  var u = exigerEleve(req);
  var reponse = { ok: true, role: u.role, prenom: u.prenom, nom: u.nom, classe: u.classe };
  if (u.role === "eleve") { reponse.progression = progressionFormatif(u.code); reponse.activites = progressionActivites(u.code); reponse.essaisMax = parseInt(lireConfig().EssaisMaxFormatif, 10) || 0; }
  return reponse;
}

function essaisPermis(cfg, code, exId, props) {
  var max = parseInt(cfg.EssaisMaxFormatif, 10);
  if (!(max > 0)) return 0;
  var bonus = Number((props || PropertiesService.getScriptProperties()).getProperty("bonus_" + exId + "_" + code) || 0);
  return max + bonus;
}

function progressionFormatif(code) {
  var p = {};
  lignes(ONGLETS.FORMATIF).forEach(function (l) {
    if (normaliserCode(l[1]) !== code) return;
    var ex = String(l[5]);
    var e = p[ex] || { score: 0, max: Number(l[8]) || 0, essais: 0, indice: false, valide: false };
    e.essais = Math.max(e.essais, Number(l[6]) || 0);
    e.score = Math.max(e.score, Number(l[7]) || 0);
    if (String(l[9]).toUpperCase() === "OUI") e.indice = true;
    if (String(l[10]).toUpperCase() === "OUI") e.valide = true;
    p[ex] = e;
  });
  var cfg = lireConfig();
  var props = PropertiesService.getScriptProperties();
  Object.keys(p).forEach(function (ex) { p[ex].essaisMax = essaisPermis(cfg, code, ex, props); });
  return p;
}

// Leçons vues et entraînements (sans enjeu) : meilleur état par activité
function progressionActivites(code) {
  var p = {};
  lignes(ONGLETS.PROGRESSION).forEach(function (l) {
    if (normaliserCode(l[1]) !== code) return;
    var id = String(l[5]);
    var e = p[id] || { type: String(l[6]), etat: "", score: 0, max: 0 };
    var etat = String(l[7]);
    if (etat === "reussi" || !e.etat || (e.etat === "vue" && etat !== "vue")) e.etat = e.etat === "reussi" ? "reussi" : etat;
    e.score = Math.max(e.score, Number(l[8]) || 0);
    e.max = Math.max(e.max, Number(l[9]) || 0);
    p[id] = e;
  });
  return p;
}

function actionProgressionEnregistrer(req) {
  var u = exigerEleve(req);
  var exId = String(req.exId || "");
  var type = String(req.type || "");
  var etat = String(req.etat || "");
  if (!/^[A-Za-z0-9-]{2,40}$/.test(exId) || ["lecon", "entrainement"].indexOf(type) < 0 || ["vue", "commence", "reussi"].indexOf(etat) < 0) {
    throw new ErreurUtilisateur("Progression invalide.");
  }
  if (u.role !== "eleve") return { ok: true, enregistre: false };
  var idEnvoi = idEnvoiPropre(req.idEnvoi);
  return avecVerrou(function () {
    if (!ligneEnvoi(ONGLETS.PROGRESSION, COL.PROGRESSION_ID, idEnvoi)) {
      ajouterLigne(ONGLETS.PROGRESSION, [new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, exId, type, etat,
        Math.max(0, Number(req.score) || 0), Math.max(0, Number(req.max) || 0), idEnvoi]);
    }
    return { ok: true, enregistre: true, activites: progressionActivites(u.code) };
  });
}

function nettoyerMiseEnForme(m) {
  // Instantané de la mise en forme envoyé par le navigateur (voir tableur.js lireMiseEnForme) : taille bornée.
  if (!m || typeof m !== "object") return {};
  var txt = JSON.stringify(m);
  if (txt.length > 60000) throw new ErreurUtilisateur("Mise en forme trop volumineuse.");
  return JSON.parse(txt);
}

function nettoyerReponses(reponses, taches) {
  var propres = {};
  taches.forEach(function (t) {
    if (!t.cell) return;
    var v = reponses && reponses[t.cell];
    propres[t.cell] = v === undefined || v === null ? "" : String(v).slice(0, 500);
  });
  return propres;
}

function actionFormatifSoumettre(req) {
  var u = exigerEleve(req);
  var ex = FORMATIFS[req.exId];
  if (!ex) throw new ErreurUtilisateur("Exercice inconnu.");
  var reponses = nettoyerReponses(req.reponses, ex.taches);
  var grille = CalcEngine.gridFromRows(ex.grille, ex.origine || "A1");
  var correction = CalcEngine.gradeAll(ex.taches, reponses, grille, { variants: 3, seed: graine(req.exId), format: nettoyerMiseEnForme(req.miseEnForme) });
  var idEnvoi = idEnvoiPropre(req.idEnvoi);

  return avecVerrou(function () {
    var deja = u.role === "eleve" ? ligneEnvoi(ONGLETS.FORMATIF, COL.FORMATIF_ID, idEnvoi) : null;
    if (deja) return reponseFormatif(correction, Number(deja[7]) || 0, String(deja[10]).toUpperCase() === "OUI", Number(deja[6]) || 1, 0);
    var prog = progressionFormatif(u.code)[req.exId] || { essais: 0, indice: false, valide: false, score: 0 };
    var cfg = lireConfig();
    var essaisMax = essaisPermis(cfg, u.code, req.exId);
    if (u.role === "eleve" && essaisMax && prog.essais >= essaisMax) {
      throw new ErreurUtilisateur("Tu as utilisé tes " + essaisMax + " essais pour ce formatif. Ton meilleur score est gardé. Si tu veux réessayer, demande à ton professeur.");
    }
    var penalite = prog.indice ? Number(String(cfg.PenaliteIndice || "0.5").replace(",", ".")) : 0;
    var valide = correction.total === correction.max;
    var score = Math.max(0, correction.total - (valide ? penalite : 0));
    if (!valide) score = correction.total; // tant que l'exercice n'est pas réussi, la pénalité n'est pas appliquée
    var essai = prog.essais + 1;
    if (u.role === "eleve") {
      ajouterLigne(ONGLETS.FORMATIF, [
        new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, req.exId, essai, score, correction.max,
        prog.indice ? "OUI" : "NON", valide ? "OUI" : "NON", detailCorrection(correction), idEnvoi,
      ]);
    }
    var rep = reponseFormatif(correction, score, valide, essai, valide ? penalite : 0);
    rep.essaisMax = essaisMax;
    return rep;
  });
}

function reponseFormatif(correction, score, valide, essai, penalite) {
  return {
    ok: true,
    enregistre: true,
    score: score,
    max: correction.max,
    valide: valide,
    essai: essai,
    penalite: penalite,
    resultats: correction.results.map(function (r) {
      return { id: r.id, cell: r.cell, ok: r.ok, points: r.points, max: r.max, valeur: r.value, conseils: r.conseils, type: r.type || "formule" };
    }),
  };
}

function actionFormatifIndice(req) {
  var u = exigerEleve(req);
  var ex = FORMATIFS[req.exId];
  if (!ex) throw new ErreurUtilisateur("Exercice inconnu.");
  if (u.role === "eleve") {
    avecVerrou(function () {
      var prog = progressionFormatif(u.code)[req.exId];
      if (!prog || !prog.indice) {
        ajouterLigne(ONGLETS.FORMATIF, [new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, req.exId, prog ? prog.essais : 0, prog ? prog.score : 0,
          ex.taches.reduce(function (s, t) { return s + (t.points || 2); }, 0), "OUI", "NON", "Indice débloqué"]);
      }
    });
  }
  return { ok: true, indice: ex.indice || "Relis la consigne attentivement." };
}

// Formatifs qui préparent un sommatif : liste explicite (preparation) ou déduite des tâches (formatif).
function formatifsDuSommatif(exId) {
  var s = SOMMATIFS[exId];
  if (!s) return [];
  var ids = (s.preparation || []).slice();
  s.taches.forEach(function (t) { if (t.formatif && ids.indexOf(t.formatif) < 0) ids.push(t.formatif); });
  return ids.filter(function (id) { return !!FORMATIFS[id]; });
}

function actionSommatifEtat(req) {
  var u = exigerEleve(req);
  var cfg = lireConfig();
  var exId = String(cfg.SommatifActif || "");
  return {
    ok: true,
    exId: exId,
    titre: SOMMATIFS[exId] ? SOMMATIFS[exId].titre : "",
    ouvert: sommatifEstOuvert(cfg),
    fin: finSommatif(cfg) ? finSommatif(cfg).toISOString() : "",
    maintenant: new Date().toISOString(),
    motDePasseRequis: !!cfg.MotDePasseSommatif,
    dejaRendu: u.role === "eleve" ? copieRendue(u.code, exId) : false,
    resultatsPublies: String(cfg.PublierResultats).toUpperCase() === "OUI",
    preparation: (function () {
      var prog = u.role === "eleve" ? progressionFormatif(u.code) : {};
      return formatifsDuSommatif(exId).map(function (id) {
        return { id: id, titre: FORMATIFS[id].titre, valide: !!(prog[id] && prog[id].valide) };
      });
    })(),
  };
}

function copieRendue(code, exId) {
  return lignes(ONGLETS.SOMMATIF).some(function (l) { return normaliserCode(l[1]) === code && String(l[5]) === exId; });
}

function actionSommatifOuvrir(req) {
  var u = exigerEleve(req);
  var cfg = lireConfig();
  var exId = String(cfg.SommatifActif || "");
  var s = SOMMATIFS[exId];
  if (!s) throw new ErreurUtilisateur("Aucune épreuve n'est programmée.");
  if (u.role === "eleve") {
    if (!sommatifEstOuvert(cfg)) throw new ErreurUtilisateur("L'épreuve n'est pas ouverte. Attends le signal de ton professeur.");
    if (cfg.MotDePasseSommatif && String(req.motDePasse || "").trim() !== String(cfg.MotDePasseSommatif).trim()) {
      throw new ErreurUtilisateur("Mot de passe incorrect.");
    }
    if (copieRendue(u.code, exId)) throw new ErreurUtilisateur("Tu as déjà rendu cette épreuve.");
    var props = PropertiesService.getScriptProperties();
    var cle = "debut_" + exId + "_" + u.code;
    if (!props.getProperty(cle)) props.setProperty(cle, new Date().toISOString());
  }
  // L'énoncé est envoyé SANS les formules de référence.
  return {
    ok: true,
    exId: exId,
    titre: s.titre,
    consigne: s.consigne,
    grille: grilleVersion(s, u.role === "eleve" ? versionPour(u.code, exId, s) : "A"),
    version: u.role === "eleve" ? versionPour(u.code, exId, s) : "A",
    origine: s.origine || "A1",
    mise_en_forme: s.mise_en_forme || {},
    largeurs: s.largeurs || {},
    taches: s.taches.map(function (t) { return { id: t.id, cell: t.cell, type: t.type || "formule", plage: t.plage, consigne: t.consigne, points: t.points || 2 }; }),
    brouillon: u.role === "eleve" ? lireBrouillon(u.code, exId) : null,
    fin: finSommatif(cfg) ? finSommatif(cfg).toISOString() : "",
    maintenant: new Date().toISOString(),
  };
}

function lireBrouillon(code, exId) {
  var data = lignes(ONGLETS.BROUILLONS);
  for (var i = 0; i < data.length; i++) {
    if (normaliserCode(data[i][0]) === code && String(data[i][1]) === exId) {
      try { return { reponses: JSON.parse(data[i][2] || "{}"), miseEnForme: JSON.parse(data[i][3] || "{}"), le: data[i][4] }; } catch (e) { return null; }
    }
  }
  return null;
}

// Sauvegarde régulière de la copie en cours dans le classeur (reprise après une coupure ou sur un autre PC).
function actionSommatifSauver(req) {
  var u = exigerEleve(req);
  var exId = String(req.exId || "");
  var s = SOMMATIFS[exId];
  if (!s) throw new ErreurUtilisateur("Épreuve inconnue.");
  if (u.role !== "eleve") return { ok: true, enregistre: false };
  if (copieRendue(u.code, exId)) return { ok: true, enregistre: false, dejaRendu: true };
  var limite = finSommatif(lireConfig());
  if (limite && new Date() > limite) return { ok: true, enregistre: false, delaiDepasse: true };
  var reponses = JSON.stringify(nettoyerReponses(req.reponses, s.taches));
  var mef = JSON.stringify(nettoyerMiseEnForme(req.miseEnForme));
  return avecVerrou(function () {
    var sh = onglet(ONGLETS.BROUILLONS);
    var data = lignes(ONGLETS.BROUILLONS);
    for (var i = 0; i < data.length; i++) {
      if (normaliserCode(data[i][0]) === u.code && String(data[i][1]) === exId) {
        sh.getRange(i + 2, 3, 1, 3).setValues([[reponses, mef, new Date()]]);
        return { ok: true, enregistre: true };
      }
    }
    ajouterLigne(ONGLETS.BROUILLONS, [formaterCode(u.code), exId, reponses, mef, new Date()]);
    return { ok: true, enregistre: true };
  });
}

// Versions A/B : deux élèves voisins n'ont pas forcément les mêmes données (même structure, mêmes tâches).
function versionPour(code, exId, s) {
  if (!s || !s.versions || !s.versions.B) return "A";
  var h = 0, t = String(code) + "|" + exId;
  for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 1000003;
  return h % 2 ? "B" : "A";
}
function grilleVersion(s, version) {
  return version !== "A" && s.versions && s.versions[version] && s.versions[version].grille ? s.versions[version].grille : s.grille;
}

function corrigerCopie(s, exId, reponses, miseEnForme, version) {
  var grille = CalcEngine.gridFromRows(grilleVersion(s, version || "A"), s.origine || "A1");
  return CalcEngine.gradeAll(s.taches, nettoyerReponses(reponses, s.taches), grille, { variants: 3, seed: graine(exId), format: nettoyerMiseEnForme(miseEnForme) });
}

function ligneCopie(u, exId, correction, debut, fin, journal, idEnvoi, remise, version) {
  var note20 = Math.round(correction.total / correction.max * 200) / 10;
  var note10 = Math.round(correction.total / correction.max * 100) / 10;
  return [
    new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, exId, correction.total, correction.max, note20, note10,
    debut, fin, Math.round((fin - debut) / 600) / 100, Number(journal.sortiesOnglet) || 0, Number(journal.collages) || 0,
    detailCorrection(correction), idEnvoi, remise, version || "A",
  ];
}

function actionSommatifRendre(req) {
  var u = exigerEleve(req);
  var cfg = lireConfig();
  var exId = String(req.exId || "");
  var s = SOMMATIFS[exId];
  if (!s) throw new ErreurUtilisateur("Épreuve inconnue.");
  if (u.role !== "eleve") return { ok: true, message: "Mode test enseignant : copie non enregistrée." };
  var props = PropertiesService.getScriptProperties();
  var debutIso = props.getProperty("debut_" + exId + "_" + u.code);
  if (!debutIso) throw new ErreurUtilisateur("Épreuve non commencée.");
  var version = versionPour(u.code, exId, s);
  var correction = corrigerCopie(s, exId, req.reponses, req.miseEnForme, version);
  var journal = req.journal || {};
  var idEnvoi = idEnvoiPropre(req.idEnvoi);
  var limite = finSommatif(cfg);
  return avecVerrou(function () {
    if (copieRendue(u.code, exId)) return { ok: true, enregistre: true, message: "Ta copie a bien été reçue par ton professeur." };
    var maintenant = new Date();
    // La copie part à l'heure limite ; une tolérance couvre le réseau. Au-delà, elle est gardée mais signalée au professeur.
    var remise = req.auto ? "Automatique (heure limite)" : "Élève";
    var fin = maintenant;
    if (limite && maintenant > limite) {
      var retard = Math.round((maintenant - limite) / 60000);
      if (retard > TOLERANCE_MIN) remise = "Hors délai (+" + retard + " min)";
      else fin = limite;
    }
    ajouterLigne(ONGLETS.SOMMATIF, ligneCopie(u, exId, correction, new Date(debutIso), fin, journal, idEnvoi, remise, version));
    // Aucun score n'est renvoyé à l'élève.
    return { ok: true, enregistre: true, message: "Ta copie a bien été reçue par ton professeur." };
  });
}

// Après l'heure limite (+ tolérance) : les élèves qui ont commencé sans que leur copie arrive (PC éteint, page fermée…)
// sont notés sur leur dernière sauvegarde dans le classeur. Appelé à l'ouverture du panneau enseignant et du bulletin.
function ramasserCopies(exId) {
  var cfg = lireConfig();
  exId = String(exId || cfg.SommatifActif || "");
  var s = SOMMATIFS[exId];
  if (!s || !delaiEchu(cfg)) return 0;
  var limite = finSommatif(cfg);
  var props = PropertiesService.getScriptProperties();
  var eleves = {};
  lignes(ONGLETS.ELEVES).forEach(function (l) { eleves[normaliserCode(l[0])] = { code: normaliserCode(l[0]), nom: String(l[1]), prenom: String(l[2]), classe: String(l[3]) }; });
  var n = 0;
  avecVerrou(function () {
    lignes(ONGLETS.BROUILLONS).forEach(function (b) {
      var code = normaliserCode(b[0]);
      if (String(b[1]) !== exId || !eleves[code] || copieRendue(code, exId)) return;
      var debutIso = props.getProperty("debut_" + exId + "_" + code);
      if (!debutIso) return;
      var reponses = {}, mef = {};
      try { reponses = JSON.parse(b[2] || "{}"); mef = JSON.parse(b[3] || "{}"); } catch (e) { /* brouillon illisible : copie vide */ }
      var version = versionPour(code, exId, s);
      var correction = corrigerCopie(s, exId, reponses, mef, version);
      var sauveLe = b[4] ? new Date(b[4]) : limite;
      ajouterLigne(ONGLETS.SOMMATIF, ligneCopie(eleves[code], exId, correction, new Date(debutIso), sauveLe < limite ? sauveLe : limite, {}, "ramassage-" + code, "Ramassée (dernière sauvegarde)", version));
      n++;
    });
  });
  return n;
}

// Déclencheur horaire (installé par initialiserClasseur) : ramasse les copies même si personne n'ouvre le panneau.
function ramasserAuto() {
  try { oublier(); ramasserCopies(); } catch (e) { journaliser("ramassage.auto", "", String(e && e.message || e)); }
}

function installerDeclencheurs() {
  if (typeof ScriptApp === "undefined") return false;
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "ramasserAuto") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("ramasserAuto").timeBased().everyMinutes(5).create();
  return true;
}

// Modification à la main des onglets Configuration ou Élèves : prise en compte immédiate (le cache de 30 s est vidé).
function onEdit(e) {
  try {
    var nom = e && e.range ? e.range.getSheet().getName() : "";
    if (nom === ONGLETS.CONFIG || nom === ONGLETS.ELEVES) oublierPartage(nom);
  } catch (err) { /* ignore */ }
}

function ramasserCopiesMaintenant() {
  var n = ramasserCopies();
  SpreadsheetApp.getUi().alert(n ? n + " copie(s) ramassée(s) depuis la dernière sauvegarde." : "Aucune copie à ramasser (heure limite pas encore dépassée de " + TOLERANCE_MIN + " minutes, ou tout le monde a rendu).");
}

function actionResultats(req) {
  var u = exigerEleve(req);
  var cfg = lireConfig();
  var publies = String(cfg.PublierResultats).toUpperCase() === "OUI";
  var rep = { ok: true, publies: publies, formatif: progressionFormatif(u.code), activites: progressionActivites(u.code), sommatif: [], competences: competencesFormatifEleve(u.code) };
  if (!publies) return rep;
  lignes(ONGLETS.SOMMATIF).forEach(function (l) {
    if (normaliserCode(l[1]) !== u.code) return;
    var s = SOMMATIFS[String(l[5])];
    var detail = [];
    try { detail = JSON.parse(l[15]); } catch (e) { detail = []; }
    rep.sommatif.push({
      exId: String(l[5]), titre: s ? s.titre : String(l[5]), score: l[6], max: l[7], note20: l[8], note10: l[9],
      competences: competencesDeLigne(String(l[5]), l[15], {}),
      details: detail.map(function (d) {
        var t = s ? s.taches.filter(function (x) { return x.cell === d.c; })[0] : null;
        return { cell: d.c, ok: d.ok, formule: d.f, valeur: d.v, corrige: t ? (t.ref || t.corrige || "") : "" };
      }),
    });
  });
  return rep;
}

// ============================================================================
// Actions enseignant
// ============================================================================
function actionAdminEtat(req) {
  exigerProf(req);
  var ramassees = ramasserCopies();
  var cfg = lireConfig();
  var eleves = lignes(ONGLETS.ELEVES);
  var copies = lignes(ONGLETS.SOMMATIF).filter(function (l) { return String(l[5]) === String(cfg.SommatifActif); });
  var classes = {};
  eleves.forEach(function (l) { classes[String(l[3])] = (classes[String(l[3])] || 0) + 1; });
  return {
    ok: true,
    config: {
      SommatifActif: String(cfg.SommatifActif || ""),
      EtatSommatif: String(cfg.EtatSommatif || "FERME"),
      FinSommatif: finSommatif(cfg) ? finSommatif(cfg).toISOString() : "",
      MotDePasseSommatif: String(cfg.MotDePasseSommatif || ""),
      PublierResultats: String(cfg.PublierResultats || "NON"),
      UrlSite: String(cfg.UrlSite || ""),
      EssaisMaxFormatif: String(cfg.EssaisMaxFormatif === undefined ? "5" : cfg.EssaisMaxFormatif),
    },
    formatifs: Object.keys(FORMATIFS).map(function (k) { return { id: k, titre: FORMATIFS[k].titre }; }),
    ouvert: sommatifEstOuvert(cfg),
    maintenant: new Date().toISOString(),
    ramassees: ramassees,
    sommatifs: Object.keys(SOMMATIFS).map(function (k) { return { id: k, titre: SOMMATIFS[k].titre }; }),
    nbEleves: eleves.length,
    classes: classes,
    copiesRendues: copies.length,
    preparation: preparationClasse(String(cfg.SommatifActif || ""), eleves),
    suivi: suiviSommatif(String(cfg.SommatifActif || ""), eleves),
  };
}

// Pour chaque formatif qui prépare le sommatif actif : combien d'élèves l'ont commencé / réussi.
function preparationClasse(exId, eleves) {
  var ids = formatifsDuSommatif(exId);
  var parEleve = {};
  lignes(ONGLETS.FORMATIF).forEach(function (l) {
    var code = normaliserCode(l[1]), ex = String(l[5]);
    if (ids.indexOf(ex) < 0) return;
    var e = parEleve[code] || (parEleve[code] = {});
    var f = e[ex] || (e[ex] = { commence: true, valide: false });
    if (String(l[10]).toUpperCase() === "OUI") f.valide = true;
  });
  var codes = eleves.map(function (l) { return normaliserCode(l[0]); });
  var formatifs = ids.map(function (id) {
    var commences = 0, valides = 0;
    codes.forEach(function (c) { var f = parEleve[c] && parEleve[c][id]; if (f) { commences++; if (f.valide) valides++; } });
    return { id: id, titre: FORMATIFS[id].titre, commences: commences, valides: valides };
  });
  var prets = codes.filter(function (c) { return ids.every(function (id) { return parEleve[c] && parEleve[c][id] && parEleve[c][id].valide; }); }).length;
  var taches = (SOMMATIFS[exId] ? SOMMATIFS[exId].taches : []).map(function (t) {
    return { cell: t.cell, points: t.points || 1, formatif: t.formatif || "", titreFormatif: t.formatif && FORMATIFS[t.formatif] ? FORMATIFS[t.formatif].titre : "" };
  });
  return { formatifs: formatifs, elevesPrets: prets, taches: taches };
}

// Suivi en direct du sommatif actif : élèves qui ont commencé sans avoir rendu, avec l'heure de leur dernière sauvegarde.
function suiviSommatif(exId, eleves) {
  var props = PropertiesService.getScriptProperties().getProperties();
  var prefixe = "debut_" + exId + "_";
  var parCode = {};
  eleves.forEach(function (l) { parCode[normaliserCode(l[0])] = l; });
  var sauvegardes = {};
  lignes(ONGLETS.BROUILLONS).forEach(function (b) { if (String(b[1]) === exId) sauvegardes[normaliserCode(b[0])] = b[4]; });
  var copies = lignes(ONGLETS.SOMMATIF).filter(function (l) { return String(l[5]) === exId; });
  var rendus = {};
  copies.forEach(function (l) { rendus[normaliserCode(l[1])] = true; });
  var maintenant = new Date().getTime();
  var enCours = Object.keys(props).filter(function (k) { return k.indexOf(prefixe) === 0; }).map(function (k) {
    var code = k.slice(prefixe.length);
    var l = parCode[code];
    if (!l || rendus[code]) return null;
    var sauve = sauvegardes[code] ? new Date(sauvegardes[code]) : null;
    var reference = sauve || new Date(props[k]);
    return {
      code: formaterCode(code), nom: String(l[1]), prenom: String(l[2]), classe: String(l[3]),
      debut: new Date(props[k]).toISOString(), sauvegarde: sauve ? sauve.toISOString() : "",
      silenceMin: Math.round((maintenant - reference.getTime()) / 60000),
    };
  }).filter(Boolean);
  return {
    enCours: enCours,
    copies: copies.map(function (l) {
      return { code: String(l[1]), nom: String(l[2]), prenom: String(l[3]), classe: String(l[4]), note20: l[8], remise: String(l[17] || "Élève"), version: String(l[18] || "A") };
    }),
  };
}

// « Autoriser à recommencer » : sommatif → la copie et la sauvegarde sont retirées (l'élève repasse l'épreuve) ;
// formatif → l'élève reçoit 2 essais de plus.
function actionAdminRecommencer(req) {
  exigerProf(req);
  var code = normaliserCode(req.cible);
  var exId = String(req.exId || "");
  if (!code) throw new ErreurUtilisateur("Élève manquant.");
  var props = PropertiesService.getScriptProperties();
  if (FORMATIFS[exId]) {
    var cle = "bonus_" + exId + "_" + code;
    props.setProperty(cle, String(Number(props.getProperty(cle) || 0) + 2));
    return { ok: true, message: "2 essais de plus accordés." };
  }
  if (!SOMMATIFS[exId]) throw new ErreurUtilisateur("Épreuve inconnue.");
  var retirees = 0;
  avecVerrou(function () {
    [ONGLETS.SOMMATIF, ONGLETS.BROUILLONS].forEach(function (nom) {
      var colCode = nom === ONGLETS.SOMMATIF ? 1 : 0, colEx = nom === ONGLETS.SOMMATIF ? 5 : 1;
      var data = lignes(nom), sh = onglet(nom);
      for (var i = data.length - 1; i >= 0; i--) {
        if (normaliserCode(data[i][colCode]) === code && String(data[i][colEx]) === exId) { sh.deleteRow(i + 2); if (nom === ONGLETS.SOMMATIF) retirees++; }
      }
      oublier(nom);
    });
    props.deleteProperty("debut_" + exId + "_" + code);
  });
  journaliser("admin.recommencer", code, exId + " : " + retirees + " copie(s) retirée(s)");
  return { ok: true, message: retirees ? "Copie retirée : l'élève peut repasser l'épreuve." : "L'élève peut recommencer l'épreuve." };
}

// Compétences : pour chaque élève, part des tâches réussies par compétence (meilleur essai de chaque formatif + sommatifs).
function tachesDe(exId) { return (FORMATIFS[exId] || SOMMATIFS[exId] || { taches: [] }).taches; }

function competencesDeLigne(exId, detailJson, cumul) {
  var detail;
  try { detail = JSON.parse(detailJson || "[]"); } catch (e) { return cumul; }
  if (!detail || !detail.length || !detail.map) return cumul;
  var taches = tachesDe(exId);
  detail.forEach(function (d) {
    var t = taches.filter(function (x) { return (d.i && x.id === d.i) || (!d.i && (x.cell === d.c || x.plage === d.c)); })[0];
    if (!t) return;
    var k = CalcEngine.competence(t);
    var c = cumul[k] || (cumul[k] = { ok: 0, total: 0 });
    c.total++;
    if (d.ok) c.ok++;
  });
  return cumul;
}

function competencesEleves(classe) {
  var eleves = lignes(ONGLETS.ELEVES).filter(function (l) { return !classe || String(l[3]) === classe; });
  var meilleur = {}; // code|ex -> ligne du meilleur essai
  lignes(ONGLETS.FORMATIF).forEach(function (l) {
    if (!l[11] || String(l[11]).charAt(0) !== "[") return;
    var k = normaliserCode(l[1]) + "|" + l[5];
    if (!meilleur[k] || Number(l[7]) >= Number(meilleur[k][7])) meilleur[k] = l;
  });
  var parCode = {};
  Object.keys(meilleur).forEach(function (k) {
    var code = k.split("|")[0];
    parCode[code] = competencesDeLigne(String(meilleur[k][5]), meilleur[k][11], parCode[code] || {});
  });
  lignes(ONGLETS.SOMMATIF).forEach(function (l) {
    var code = normaliserCode(l[1]);
    parCode[code] = competencesDeLigne(String(l[5]), l[15], parCode[code] || {});
  });
  var toutes = {};
  Object.keys(parCode).forEach(function (c) { Object.keys(parCode[c]).forEach(function (k) { toutes[k] = true; }); });
  var ordre = ["SOMME", "MOYENNE", "PRODUIT", "MIN, MAX, NB", "Calculs", "Références absolues", "Fonction SI", "Concaténation", "Mise en forme", "Bordures", "Largeurs et hauteurs", "Mise en forme conditionnelle", "Mise en page"];
  var competences = Object.keys(toutes).sort(function (a, b) { return (ordre.indexOf(a) + 1 || 99) - (ordre.indexOf(b) + 1 || 99); });
  return {
    competences: competences,
    eleves: eleves.map(function (l) {
      var code = normaliserCode(l[0]);
      return { code: formaterCode(code), nom: String(l[1]), prenom: String(l[2]), classe: String(l[3]), parCompetence: parCode[code] || {} };
    }),
  };
}

function competencesFormatifEleve(code) {
  var meilleur = {};
  lignes(ONGLETS.FORMATIF).forEach(function (l) {
    if (normaliserCode(l[1]) !== code || String(l[11]).charAt(0) !== "[") return;
    if (!meilleur[l[5]] || Number(l[7]) >= Number(meilleur[l[5]][7])) meilleur[l[5]] = l;
  });
  var cumul = {};
  Object.keys(meilleur).forEach(function (ex) { competencesDeLigne(ex, meilleur[ex][11], cumul); });
  return cumul;
}

// Efface les élèves fictifs du test de charge (classe TEST-CHARGE uniquement) et tout ce qui les concerne.
function actionAdminTestNettoyer(req) {
  exigerProf(req);
  if (String(req.classe) !== "TEST-CHARGE") throw new ErreurUtilisateur("Seule la classe TEST-CHARGE peut être effacée ainsi.");
  var codes = {}, n = 0;
  lignes(ONGLETS.ELEVES).forEach(function (l) { if (String(l[3]) === "TEST-CHARGE") codes[normaliserCode(l[0])] = true; });
  var props = PropertiesService.getScriptProperties();
  avecVerrou(function () {
    [[ONGLETS.ELEVES, 0], [ONGLETS.SOMMATIF, 1], [ONGLETS.BROUILLONS, 0], [ONGLETS.FORMATIF, 1], [ONGLETS.PROGRESSION, 1]].forEach(function (x) {
      var data = lignes(x[0]), sh = onglet(x[0]);
      for (var i = data.length - 1; i >= 0; i--) if (codes[normaliserCode(data[i][x[1]])]) { sh.deleteRow(i + 2); n++; }
      oublier(x[0]);
    });
    var toutes = props.getProperties();
    Object.keys(toutes).forEach(function (k) { var m = /^(debut|bonus)_.+_([A-Z0-9]+)$/.exec(k); if (m && codes[m[2]]) props.deleteProperty(k); });
  });
  oublierPartage(ONGLETS.ELEVES);
  return { ok: true, lignes: n };
}

function actionAdminSuivi(req) {
  exigerProf(req);
  var r = competencesEleves(String(req.classe || "").trim());
  r.ok = true;
  return r;
}

// Fin d'année (données personnelles) : vide les résultats, les sauvegardes, le journal et la liste des élèves.
// Menu Plateforme › Purger l'année scolaire. Conseil affiché : faire d'abord Fichier › Créer une copie pour archiver.
function purgerAnneeScolaire() {
  var ui = SpreadsheetApp.getUi();
  var rep = ui.alert("Purger l'année scolaire ?",
    "Les onglets Élèves, Formatif, Sommatif, Progression, Brouillons, Bulletin et Journal seront vidés (les en-têtes restent). " +
    "Pense à faire d'abord Fichier › Créer une copie si tu dois archiver les notes. Continuer ?", ui.ButtonSet.YES_NO);
  if (rep !== ui.Button.YES) return;
  purgerDonnees();
  ui.alert("Année purgée. Importe la nouvelle liste d'élèves depuis le panneau enseignant.");
}

function purgerDonnees() {
  avecVerrou(function () {
    [ONGLETS.ELEVES, ONGLETS.FORMATIF, ONGLETS.SOMMATIF, ONGLETS.PROGRESSION, ONGLETS.BROUILLONS, ONGLETS.BULLETIN, ONGLETS.JOURNAL].forEach(function (nom) {
      var sh = classeur().getSheetByName(nom);
      if (!sh) return;
      var n = sh.getLastRow();
      if (n > 1) sh.getRange(2, 1, n - 1, Math.max(1, sh.getLastColumn())).clearContent();
      oublier(nom);
    });
    var props = PropertiesService.getScriptProperties();
    var toutes = props.getProperties();
    Object.keys(toutes).forEach(function (k) { if (/^(debut_|bonus_)/.test(k)) props.deleteProperty(k); });
  });
  oublierPartage(ONGLETS.ELEVES);
}

function actionAdminConfig(req) {
  exigerProf(req);
  var permis = { SommatifActif: 1, EtatSommatif: 1, FinSommatif: 1, MotDePasseSommatif: 1, PublierResultats: 1, UrlSite: 1, EssaisMaxFormatif: 1 };
  var changements = req.changements || {};
  var cfg = lireConfig();
  var ouvrir = changements.EtatSommatif !== undefined && String(changements.EtatSommatif).toUpperCase() === "OUVERT";
  var fermer = changements.EtatSommatif !== undefined && !ouvrir;
  var finVoulue = changements.FinSommatif !== undefined ? (changements.FinSommatif ? new Date(changements.FinSommatif) : null) : finSommatif(cfg);
  if (finVoulue && isNaN(finVoulue.getTime())) throw new ErreurUtilisateur("Heure limite illisible.");
  var ouvertApres = ouvrir || (!fermer && String(cfg.EtatSommatif).toUpperCase() === "OUVERT");
  if (ouvrir && (!finVoulue || finVoulue <= new Date())) throw new ErreurUtilisateur("Indique d'abord l'heure limite de l'épreuve (dans le futur).");
  if (ouvertApres && changements.FinSommatif !== undefined && (!finVoulue || finVoulue <= new Date())) throw new ErreurUtilisateur("L'heure limite doit être dans le futur tant que l'épreuve est ouverte.");
  // Fermeture à la main avant l'heure prévue : l'heure limite devient « maintenant » (les copies en cours partent).
  if (fermer && String(cfg.EtatSommatif).toUpperCase() === "OUVERT" && (!finVoulue || finVoulue > new Date())) changements.FinSommatif = new Date().toISOString();
  avecVerrou(function () {
    Object.keys(changements).forEach(function (k) {
      if (!permis[k]) return;
      var v = changements[k];
      if (k === "EtatSommatif") v = String(v).toUpperCase() === "OUVERT" ? "OUVERT" : "FERME";
      if (k === "PublierResultats") v = String(v).toUpperCase() === "OUI" ? "OUI" : "NON";
      if (k === "SommatifActif" && !SOMMATIFS[v]) throw new ErreurUtilisateur("Épreuve inconnue : " + v);
      if (k === "FinSommatif") v = v ? new Date(v) : "";
      if (k === "EssaisMaxFormatif") v = String(Math.max(0, Math.min(50, parseInt(v, 10) || 0)));
      ecrireConfig(k, v);
    });
  });
  return actionAdminEtat(req);
}

function actionAdminElevesImporter(req) {
  exigerProf(req);
  var texte = String(req.liste || "");
  var classeParDefaut = String(req.classe || "").trim();
  var nouveaux = [];
  avecVerrou(function () {
    var existants = {};
    var dejaLa = {};
    lignes(ONGLETS.ELEVES).forEach(function (l) {
      existants[normaliserCode(l[0])] = true;
      dejaLa[(String(l[1]) + "|" + String(l[2]) + "|" + String(l[3])).toLowerCase()] = true;
    });
    texte.split(/\r?\n/).forEach(function (ligne) {
      var brut = ligne.trim();
      if (!brut) return;
      var parts = brut.split(/\t|;/).map(function (x) { return x.trim(); });
      if (parts.length < 2) parts = brut.split(/\s+/);
      var nom = parts[0], prenom = parts[1] || "", classe = parts[2] || classeParDefaut;
      if (!nom || /^nom$/i.test(nom)) return;
      var cle = (nom + "|" + prenom + "|" + classe).toLowerCase();
      if (dejaLa[cle]) return;
      dejaLa[cle] = true;
      var code = genererCode(8, existants);
      ajouterLigne(ONGLETS.ELEVES, [formaterCode(code), nom, prenom, classe, "OUI", new Date()]);
      nouveaux.push({ code: formaterCode(code), nom: nom, prenom: prenom, classe: classe });
    });
  });
  oublierPartage(ONGLETS.ELEVES);
  return { ok: true, ajoutes: nouveaux.length, messages: messagesPour(nouveaux) };
}

function actionAdminElevesMessages(req) {
  exigerProf(req);
  var filtre = String(req.classe || "").trim().toLowerCase();
  var liste = lignes(ONGLETS.ELEVES)
    .filter(function (l) { return !filtre || String(l[3]).toLowerCase() === filtre; })
    .map(function (l) { return { code: String(l[0]), nom: String(l[1]), prenom: String(l[2]), classe: String(l[3]) }; });
  return { ok: true, messages: messagesPour(liste) };
}

function messagesPour(liste) {
  var url = String(lireConfig().UrlSite || "");
  return liste.map(function (e) {
    return {
      code: e.code, nom: e.nom, prenom: e.prenom, classe: e.classe,
      texte: "Bonjour " + e.prenom + ",\n\n" +
        "Voici ton accès à la plateforme d'exercices de tableur :\n" +
        "• Adresse : " + url + "\n" +
        "• Ton code personnel : " + e.code + "\n\n" +
        "Ce code est personnel : ne le partage pas, il sert à enregistrer tes résultats.\n" +
        "Bon travail !",
    };
  });
}


// ============================================================================
// Export pour le bulletin
// ============================================================================
// Formatif d'une période : pour chaque classe, les formatifs « travaillés » pendant la période sont ceux
// qu'au moins un élève de la classe a envoyés entre Début et Fin. Pour chacun, on garde le meilleur score
// de l'élève dans la période (0 s'il n'a rien envoyé). Résultat = total des meilleurs scores / total des max.
// Sommatif : note /20 de chaque épreuve rendue, puis la moyenne des épreuves.
function lirePeriodes() {
  return lignes(ONGLETS.PERIODES).filter(function (l) { return l[0] && l[1] && l[2]; }).map(function (l) {
    var debut = l[1] instanceof Date ? l[1] : new Date(l[1]);
    var fin = l[2] instanceof Date ? l[2] : new Date(l[2]);
    fin = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate(), 23, 59, 59);
    return { nom: String(l[0]), debut: debut, fin: fin };
  });
}

function calculerBulletin(filtreClasse) {
  var periodes = lirePeriodes();
  var eleves = lignes(ONGLETS.ELEVES).filter(function (l) {
    return String(l[4]).toUpperCase() !== "NON" && (!filtreClasse || String(l[3]).toLowerCase() === String(filtreClasse).toLowerCase());
  });
  var formatif = lignes(ONGLETS.FORMATIF);
  var sommatif = lignes(ONGLETS.SOMMATIF);
  var epreuves = [];
  sommatif.forEach(function (l) { var id = String(l[5]); if (epreuves.indexOf(id) < 0) epreuves.push(id); });
  epreuves.sort();

  // meilleur[période][code][exId] = { score, max } ; travailles[période][classe][exId] = max
  var meilleur = {}, travailles = {};
  formatif.forEach(function (l) {
    var t = l[0] instanceof Date ? l[0] : new Date(l[0]);
    var code = normaliserCode(l[1]), classe = String(l[4]), ex = String(l[5]);
    periodes.forEach(function (p) {
      if (t < p.debut || t > p.fin) return;
      var m = meilleur[p.nom] || (meilleur[p.nom] = {});
      var e = m[code] || (m[code] = {});
      var sc = Number(l[7]) || 0, mx = Number(l[8]) || 0;
      if (!e[ex] || sc > e[ex].score) e[ex] = { score: sc, max: mx };
      var tc = travailles[p.nom] || (travailles[p.nom] = {});
      var c = tc[classe] || (tc[classe] = {});
      c[ex] = Math.max(c[ex] || 0, mx);
    });
  });

  var entetes = ["Classe", "Nom", "Prénom", "Code"];
  periodes.forEach(function (p) { entetes.push(p.nom + " formatif (%)", p.nom + " exercices faits"); });
  epreuves.forEach(function (id) { entetes.push((SOMMATIFS[id] ? SOMMATIFS[id].titre : id) + " (/20)"); });
  entetes.push("Moyenne sommatif (/20)");

  var lignesB = eleves.map(function (l) {
    var code = normaliserCode(l[0]), classe = String(l[3]);
    var ligne = [classe, String(l[1]), String(l[2]), formaterCode(code)];
    periodes.forEach(function (p) {
      var exos = (travailles[p.nom] || {})[classe] || {};
      var ids = Object.keys(exos);
      if (!ids.length) { ligne.push("", ""); return; }
      var tot = 0, mx = 0, faits = 0;
      ids.forEach(function (id) {
        var e = ((meilleur[p.nom] || {})[code] || {})[id];
        mx += exos[id];
        if (e) { tot += e.score; faits++; }
      });
      ligne.push(mx ? Math.round(tot / mx * 1000) / 10 : "", faits + " / " + ids.length);
    });
    var notes = [];
    epreuves.forEach(function (id) {
      var copie = sommatif.filter(function (s) { return normaliserCode(s[1]) === code && String(s[5]) === id; })[0];
      var n = copie ? Number(copie[8]) : "";
      ligne.push(n);
      if (copie) notes.push(n);
    });
    ligne.push(notes.length ? Math.round(notes.reduce(function (a, b) { return a + b; }, 0) / notes.length * 10) / 10 : "");
    return ligne;
  });
  lignesB.sort(function (a, b) { return (a[0] + a[1] + a[2]).localeCompare(b[0] + b[1] + b[2], "fr"); });
  return { entetes: entetes, lignes: lignesB, periodes: periodes.map(function (p) { return p.nom; }) };
}

function actionAdminBulletin(req) {
  exigerProf(req);
  ramasserCopies();
  var b = calculerBulletin(req.classe || "");
  return { ok: true, entetes: b.entetes, lignes: b.lignes, periodes: b.periodes };
}

/** Écrit l'export dans l'onglet « Bulletin » (menu Plateforme › Générer l'export bulletin). */
function genererBulletin() {
  var b = calculerBulletin("");
  var sh = onglet(ONGLETS.BULLETIN);
  sh.clear();
  sh.getRange(1, 1, 1, b.entetes.length).setValues([b.entetes]).setFontWeight("bold");
  if (b.lignes.length) sh.getRange(2, 1, b.lignes.length, b.entetes.length).setValues(b.lignes);
  sh.setFrozenRows(1);
  return b.lignes.length;
}

function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu("Plateforme")
      .addItem("Générer l'export bulletin", "genererBulletin")
      .addItem("Ramasser les copies après l'heure limite", "ramasserCopiesMaintenant")
      .addSeparator()
      .addItem("Purger l'année scolaire (données personnelles)", "purgerAnneeScolaire")
      .addItem("Mettre à jour la synthèse", "creerSynthese")
      .addItem("Initialiser / réparer le classeur", "initialiserClasseur")
      .addToUi();
  } catch (e) { /* hors classeur */ }
}

function periodesParDefaut() {
  var auj = new Date();
  var a = auj.getMonth() >= 7 ? auj.getFullYear() : auj.getFullYear() - 1; // année scolaire commençant fin août
  return [
    ["P1", new Date(a, 7, 25), new Date(a, 9, 31)],
    ["P2", new Date(a, 10, 1), new Date(a, 11, 31)],
    ["P3", new Date(a + 1, 0, 1), new Date(a + 1, 2, 31)],
    ["P4", new Date(a + 1, 3, 1), new Date(a + 1, 6, 10)],
  ];
}

// ============================================================================
// Utilitaires
// ============================================================================
function graine(texte) {
  var h = 2166136261;
  String(texte).split("").forEach(function (c) { h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; });
  return h;
}

function detailCorrection(correction) {
  return JSON.stringify(correction.results.map(function (r) {
    return { i: r.id, c: r.cell, ok: r.ok, f: r.formula !== undefined ? r.formula : (r.resume || ""), v: r.value !== undefined ? r.value : "" };
  }));
}

// ============================================================================
// Installation (à lancer une fois depuis l'éditeur Apps Script : menu Exécuter)
// ============================================================================
function initialiserClasseur() {
  var ss = classeur();
  [ONGLETS.CONFIG, ONGLETS.ELEVES, ONGLETS.FORMATIF, ONGLETS.SOMMATIF, ONGLETS.PROGRESSION, ONGLETS.BROUILLONS, ONGLETS.PERIODES, ONGLETS.JOURNAL].forEach(onglet);
  if (!lignes(ONGLETS.PERIODES).length) periodesParDefaut().forEach(function (p) { ajouterLigne(ONGLETS.PERIODES, p); });
  var cfg = lireConfig();
  CONFIG_DEFAUT.forEach(function (l) {
    if (cfg[l[0]] === undefined) onglet(ONGLETS.CONFIG).appendRow(l);
  });
  oublier(); oublierPartage(ONGLETS.CONFIG); oublierPartage(ONGLETS.ELEVES);
  cfg = lireConfig();
  if (!cfg.CodeProfesseur) {
    var code = genererCode(12, {});
    ecrireConfig("CodeProfesseur", code.slice(0, 4) + "-" + code.slice(4, 8) + "-" + code.slice(8));
  }
  creerSynthese();
  try { installerDeclencheurs(); } catch (e) { Logger.log("Déclencheur de ramassage non installé : " + e); }
  Logger.log("Classeur prêt. Code professeur : " + lireConfig().CodeProfesseur);
}

// Remarque : setFormula attend la syntaxe anglaise (virgules), quelle que soit la langue du classeur.
function creerSynthese() {
  var sh = onglet(ONGLETS.SYNTHESE);
  sh.clear();
  sh.getRange("A1").setValue("Synthèse formatif (meilleur score par élève et par exercice)").setFontWeight("bold");
  sh.getRange("A2").setFormula(
    "=IFERROR(QUERY(Formatif!B:L,\"select B, C, D, E, F, max(H), max(I), max(G) where B is not null group by B, C, D, E, F label max(H) 'Score', max(I) 'Max', max(G) 'Essais'\",1),\"Pas encore de données\")"
  );
  sh.getRange("K1").setValue("Synthèse sommatif").setFontWeight("bold");
  sh.getRange("K2").setFormula(
    "=IFERROR(QUERY(Sommatif!B:J,\"select B, C, D, E, F, G, H, I, J where B is not null\",1),\"Pas encore de copies\")"
  );
}
