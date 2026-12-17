// Engine.gs — COPIE AUTOMATIQUE de modules/tableur/js/moteur/calc-engine.js (ne pas modifier ici : lancer tools/sync-engine.js)
/*
 * calc-engine.js — Moteur de formules « façon LibreOffice Calc » (syntaxe française).
 *
 * Ce fichier est PARTAGÉ entre :
 *   - le site (chargé par <script src="modules/tableur/js/moteur/calc-engine.js">) ;
 *   - Google Apps Script (copie identique dans apps-script/tableur/Engine.gs).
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
  // ---------------------------------------------------------------------------
  // Grilles « frontière » des SI : pour chaque condition A op B de la formule de référence, la cellule de données
  // d'un des côtés reçoit la valeur de l'autre côté, puis un peu plus et un peu moins. Une condition fausse
  // (mauvaise cellule, seuil recopié, > au lieu de >=, SI(VRAI;…)) donne alors un autre résultat que la référence,
  // quelles que soient les données tirées au hasard (même traitement pour les versions A et B).
  // ---------------------------------------------------------------------------
  function argumentsSI(texte) {
    var out = [], re = /(^|[^A-Z0-9_.])SI\(/gi, m;
    while ((m = re.exec(texte))) {
      var i = m.index + m[0].length, prof = 0, guill = false, debut = i, args = [];
      for (; i < texte.length; i++) {
        var c = texte.charAt(i);
        if (c === '"') guill = !guill;
        if (guill) continue;
        if (c === "(") prof++;
        else if (c === ")") { if (prof === 0) { args.push(texte.slice(debut, i)); break; } prof--; }
        else if (c === ";" && prof === 0) { args.push(texte.slice(debut, i)); debut = i + 1; }
      }
      if (args.length) out.push(args[0]);
    }
    return out;
  }
  function couperComparaison(cond) {
    var prof = 0, guill = false, trouve = null;
    for (var i = 0; i < cond.length; i++) {
      var c = cond.charAt(i);
      if (c === '"') guill = !guill;
      if (guill) continue;
      if (c === "(") prof++; else if (c === ")") prof--;
      else if (prof === 0 && (c === "<" || c === ">" || c === "=")) {
        if (trouve) return null; // plusieurs comparaisons : on ne sait pas faire
        var op = cond.substr(i, 2);
        var l = op === "<=" || op === ">=" || op === "<>" ? 2 : 1;
        trouve = { gauche: cond.slice(0, i).trim(), droite: cond.slice(i + l).trim() };
        i += l - 1;
      }
    }
    return trouve;
  }
  function grillesFrontiere(t, grille, cellulesTaches, gelees, options) {
    var out = [];
    argumentsSI(String(t.ref || "")).forEach(function (cond) {
      var cmp = couperComparaison(cond);
      if (!cmp) return;
      var estDonnee = function (cote) {
        var m = /^\$?([A-Z]{1,3})\$?(\d+)$/i.exec(cote);
        if (!m) return null;
        var nom = (m[1] + m[2]).toUpperCase();
        return typeof grille[nom] === "number" && cellulesTaches.indexOf(nom) < 0 && gelees.indexOf(nom) < 0 ? nom : null;
      };
      [[cmp.droite, cmp.gauche], [cmp.gauche, cmp.droite]].some(function (paire) {
        var cible = estDonnee(paire[0]);
        if (!cible) return false;
        var autre = paire[1];
        if (new RegExp("(^|[^A-Z$])\\$?" + cible.replace(/(\d+)$/, "\\$?$1") + "(?![0-9])", "i").test(autre)) return false;
        var v = evaluate("=" + autre, grille, options);
        if (typeof v !== "number" || !isFinite(v)) return false;
        var a = Math.abs(v), delta = a >= 20 ? Math.round(a * 0.05 * 100) / 100 : a >= 1 ? 1 : 0.05;
        [v, v + delta, v - delta].forEach(function (nv) {
          var g = {};
          Object.keys(grille).forEach(function (k) { g[k] = grille[k]; });
          g[cible] = nv; // valeur exacte : pile sur le seuil, sans arrondi
          out.push(g);
        });
        return true;
      });
    });
    return out;
  }

  // ---------------------------------------------------------------------------
  // Fonction imposée « décorative » : =SOMME(0)+B1+B2+B3 contient le mot SOMME sans s'en servir.
  // Chaque appel de la fonction est remplacé par son élément neutre (0 pour SOMME et MOYENNE, 1 pour PRODUIT) :
  // si la formule donne encore le bon résultat partout, la fonction ne sert à rien. La fonction doit aussi porter
  // sur des cellules, et sur une plage (A1:B5) ou plusieurs cellules quand la référence utilise une plage.
  // ---------------------------------------------------------------------------
  var NEUTRE_FONCTION = { SOMME: "0", MOYENNE: "0", PRODUIT: "1" };
  function appelsFonction(texte, nom) {
    var out = [], re = new RegExp("(^|[^A-Z0-9_.])" + nom + "\\(", "gi"), m;
    while ((m = re.exec(texte))) {
      var debut = m.index + m[1].length, i = m.index + m[0].length, prof = 0, guill = false;
      for (; i < texte.length; i++) {
        var c = texte.charAt(i);
        if (c === '"') guill = !guill;
        if (guill) continue;
        if (c === "(") prof++;
        else if (c === ")") { if (prof === 0) { out.push({ debut: debut, fin: i + 1, args: texte.slice(m.index + m[0].length, i) }); break; } prof--; }
      }
    }
    return out;
  }
  function sansAppels(texte, nom) {
    var appels = appelsFonction(texte, nom);
    for (var k = appels.length - 1; k >= 0; k--) texte = texte.slice(0, appels[k].debut) + NEUTRE_FONCTION[nom] + texte.slice(appels[k].fin);
    return texte;
  }
  var RE_REFS = /\$?[A-Z]{1,3}\$?\d+/gi;
  var RE_REF = /\$?[A-Z]{1,3}\$?\d+/i, RE_PLAGE = /\$?[A-Z]{1,3}\$?\d+\s*:\s*\$?[A-Z]{1,3}\$?\d+/i;
  function fonctionsDecoratives(t, formula, grids, options) {
    var out = [];
    (t.mustUse || []).forEach(function (nomBrut) {
      var nom = String(nomBrut).toUpperCase();
      if (!NEUTRE_FONCTION[nom]) return;
      var f = String(formula), appels = appelsFonction(f, nom);
      if (!appels.length) return; // absente : signalé par FONCTION_IMPOSEE
      var refPlage = appelsFonction(String(t.ref || ""), nom).some(function (a) { return RE_PLAGE.test(a.args); });
      var utile = appels.some(function (a) { return refPlage ? RE_PLAGE.test(a.args) || (a.args.match(RE_REFS) || []).length >= 2 : RE_REF.test(a.args); });
      if (utile) {
        var sans = sansAppels(f, nom);
        utile = grids.some(function (g0) {
          var g = {};
          Object.keys(g0).forEach(function (k) { g[k] = g0[k]; });
          return !sameValue(evaluate(sans, g, options), evaluate(t.ref, g, options));
        });
      }
      if (!utile) out.push(nom);
    });
    return out;
  }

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
      var cellulesTaches = tasks.map(function (x) { return x.cell; });
      var grillesT = /SI\(/i.test(String(t.ref || "")) ? grids.concat(grillesFrontiere(t, studentGrid, cellulesTaches, frozen, options)) : grids;
      for (var i = 0; i < grillesT.length; i++) {
        var g = {};
        Object.keys(grillesT[i]).forEach(function (k) { g[k] = grillesT[i][k]; });
        var sv = evaluate(formula, g, options);
        var rv = evaluate(t.ref, g, options);
        if (i === 0) { firstStudent = sv; firstRef = rv; }
        if (!sameValue(sv, rv)) { ok = false; break; }
      }
      res.value = displayValue(firstStudent);
      var decoratives = ok && missing.length === 0 ? fonctionsDecoratives(t, formula, grids, options) : [];
      if (ok && decoratives.length) {
        res.reasons.push("FONCTION_DECORATIVE");
        res.conseils.push("Le résultat est juste, mais " + decoratives.join(", ") + " ne fait pas le calcul : la fonction doit porter sur " + (decoratives.length > 1 ? "les cellules" : "la plage de cellules") + " (par exemple B2:B6), sans additionner ou multiplier les cellules à côté.");
      } else if (ok && missing.length === 0) {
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
  // ---------------------------------------------------------------------------
  // Recopie (tâche type "recopie", plage "C2:C7") : le geste lui-même est noté. Chaque cellule de la plage doit contenir
  // la formule de la première cellule recopiée (références relatives décalées, références avec $ gardées), comme le fait
  // la poignée de recopie. Retaper une autre formule qui donne le même résultat ne compte pas pour cette tâche.
  // ---------------------------------------------------------------------------
  function decalerFormule(f, dl, dc) {
    var out = "", guill = false, texte = String(f);
    var re = /(^|[^A-Z0-9_$.])(\$?)([A-Z]{1,3})(\$?)([0-9]{1,7})(?![A-Z0-9_(])/gi;
    // Les morceaux entre guillemets ne sont jamais modifiés.
    var morceaux = texte.split('"');
    for (var i = 0; i < morceaux.length; i++) {
      guill = i % 2 === 1;
      out += (i ? '"' : "") + (guill ? morceaux[i] : morceaux[i].replace(re, function (m, avant, dCol, col, dLig, lig) {
        var c = dCol ? col.toUpperCase() : indexToCol(Math.max(0, colToIndex(col.toUpperCase()) + dc));
        var l = dLig ? lig : String(Math.max(1, parseInt(lig, 10) + dl));
        return avant + dCol + c + dLig + l;
      }));
    }
    return out;
  }
  function normaliserFormule(f) {
    return String(f || "").split('"').map(function (m, i) { return i % 2 ? m : m.replace(/\s+/g, "").toUpperCase(); }).join('"');
  }
  function noterRecopie(t, answers) {
    var pts = t.points === undefined ? 1 : t.points;
    var cellules = [].concat.apply([], rangeCells(t.plage));
    var premiere = cellules[0], f0 = String(answers[premiere] || "").trim();
    var base = parseRef(premiere), conseils = [];
    if (f0.charAt(0) !== "=") conseils.push("Écris d'abord la formule en " + premiere + ", puis recopie-la jusqu'en " + cellules[cellules.length - 1] + " avec la poignée de recopie.");
    else {
      var fausses = cellules.slice(1).filter(function (ref) {
        var p = parseRef(ref);
        return normaliserFormule(answers[ref]) !== normaliserFormule(decalerFormule(f0, p.row - base.row, p.col - base.col));
      });
      if (fausses.length) conseils.push((fausses.length > 1 ? fausses.join(", ") + " ne contiennent" : fausses[0] + " ne contient") + " pas la recopie de " + premiere + ". Sélectionne " + premiere + ", puis tire la poignée de recopie (le petit carré en bas à droite) jusqu'en " + cellules[cellules.length - 1] + " : Calc adapte les références tout seul.");
    }
    var ok = conseils.length === 0;
    return { id: t.id, type: "recopie", cell: t.plage, ok: ok, points: ok ? pts : 0, max: pts, reasons: ok ? [] : ["RECOPIE"], conseils: conseils, resume: t.consigne || "Recopie vers le bas", value: ok ? "✔" : "✘" };
  }

  // Saisie (tâche type "saisie", cell "B2", attendu: "Lundi" ou 12,5) : l'élève tape une donnée, pas une formule.
  // Texte : comparé sans tenir compte des majuscules ni des espaces autour. Nombre : la virgule décimale est acceptée.
  function noterSaisie(t, answers) {
    var pts = t.points === undefined ? 1 : t.points;
    var brut = answers[t.cell] === undefined || answers[t.cell] === null ? "" : String(answers[t.cell]).trim();
    var attendu = t.attendu, conseils = [], ok = false;
    if (brut === "") conseils.push("La cellule " + t.cell + " est vide : clique dessus, tape la donnée puis appuie sur Entrée.");
    else if (brut.charAt(0) === "=") conseils.push("En " + t.cell + ", on attend une donnée tapée telle quelle, pas une formule : n'écris pas de signe =.");
    else if (typeof attendu === "number") {
      var n = /\./.test(brut) ? NaN : Number(brut.replace(/\s/g, "").replace(",", "."));
      ok = !isNaN(n) && Math.abs(n - attendu) < 1e-9;
      if (!ok) conseils.push(/\./.test(brut) ? "En " + t.cell + ", tu as écrit un point : en français, les décimales s'écrivent avec une virgule (12,5), sinon le tableur ne reconnaît pas un nombre." : isNaN(n) ? "En " + t.cell + ", on attend un nombre. Les nombres décimaux s'écrivent avec une virgule (12,5), sans unité." : "En " + t.cell + ", le nombre tapé (" + brut + ") n'est pas le bon. Relis la consigne et vérifie la virgule décimale (12,5 et non 12.5).");
    } else {
      ok = brut.toLowerCase() === String(attendu).trim().toLowerCase();
      if (!ok) conseils.push("En " + t.cell + ", le texte tapé (« " + brut + " ») n'est pas celui demandé. Vérifie l'orthographe et les accents.");
    }
    return { id: t.id, type: "saisie", cell: t.cell, formula: brut, ok: ok, points: ok ? pts : 0, max: pts, reasons: ok ? [] : ["SAISIE"], conseils: conseils, resume: t.consigne || "Saisie", value: brut };
  }

  // Maj+F4 (comme dans Calc) : fait tourner la référence sous le curseur entre A1 → $A$1 → A$1 → $A1 → A1.
  // Sur une plage (B2:B5), les deux bouts changent ensemble. Les textes entre guillemets sont ignorés.
  // Renvoie { texte, pos } (pos = curseur placé juste après la référence modifiée), ou null s'il n'y a pas de référence.
  function basculerAbsolu(texte, pos) {
    texte = String(texte || "");
    if (pos === undefined || pos === null) pos = texte.length;
    var re = /(\$?)([A-Z]{1,3})(\$?)([0-9]+)(?::(\$?)([A-Z]{1,3})(\$?)([0-9]+))?/gi, m, choisie = null, derniere = null;
    var dansTexte = function (i) { return (texte.slice(0, i).split('"').length - 1) % 2 === 1; };
    while ((m = re.exec(texte))) {
      var avant = m.index > 0 ? texte.charAt(m.index - 1) : "";
      if (/[A-Za-z0-9_.À-ÿ]/.test(avant) || dansTexte(m.index)) continue;
      var apres = texte.charAt(m.index + m[0].length);
      if (apres === "(" || /[A-Za-z0-9_À-ÿ]/.test(apres)) continue; // un nom de fonction, pas une référence
      if (m.index <= pos) derniere = m;
      if (m.index <= pos && pos <= m.index + m[0].length) { choisie = m; break; }
    }
    m = choisie || derniere;
    if (!m) return null;
    var etat = (m[1] ? 1 : 0) * 2 + (m[3] ? 1 : 0); // 0 = A1, 3 = $A$1, 1 = A$1, 2 = $A1
    var suivant = { 0: 3, 3: 1, 1: 2, 2: 0 }[etat];
    var col = suivant >= 2 ? "$" : "", lig = suivant % 2 ? "$" : "";
    var ref = col + m[2].toUpperCase() + lig + m[4];
    if (m[6]) ref += ":" + col + m[6].toUpperCase() + lig + m[8];
    var nouveau = texte.slice(0, m.index) + ref + texte.slice(m.index + m[0].length);
    return { texte: nouveau, pos: m.index + ref.length };
  }

  function gradeAll(tasks, answers, baseGrid, options) {
    options = options || {};
    var ordre = tasks; // résultats rendus dans l'ordre des tâches
    var recopies = tasks.filter(function (t) { return t.type === "recopie"; });
    var saisies = tasks.filter(function (t) { return t.type === "saisie"; });
    var formules = tasks.filter(function (t) { return t.type !== "format" && t.type !== "recopie" && t.type !== "saisie"; });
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
    saisies.forEach(function (t) {
      var r = noterSaisie(t, answers || {});
      max += r.max; total += r.points;
      parId[t.id] = r;
    });
    recopies.forEach(function (t) {
      var r = noterRecopie(t, answers || {});
      max += r.max; total += r.points;
      parId[t.id] = r;
    });
    return { total: total, max: max, results: ordre.map(function (t) { return parId[t.id]; }) };
  }

  // Compétence travaillée par une tâche (pour le retour par compétence et le suivi du professeur).
  // Une tâche peut l'indiquer elle-même (competence: "…"), sinon elle est déduite de la formule ou de la mise en forme attendue.
  function competence(t) {
    if (!t) return "Calculs";
    if (t.competence) return String(t.competence);
    if (t.type === "recopie") return "Recopie";
    if (t.type === "saisie") return "Saisie des données";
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

  // ---------------------------------------------------------------------------
  // Données variables des entraînements : à chaque essai, de nouvelles valeurs sont tirées.
  // Même graine = mêmes valeurs : le serveur recorrige exactement la grille que l'élève a eue.
  // ex.variables = liste de règles, appliquées dans l'ordre :
  //   { plage: "B2:B5", min: 800, max: 2500, pas: 10 }   nombre tiré entre min et max, multiple de pas
  //   { plage: "A2:A7", liste: ["Alex", …], unique: true } valeur tirée dans la liste (sans doublon si unique)
  //   { cellule: "B3", egal: "F1" }                       recopie la valeur (déjà tirée) d'une autre cellule
  // Dans les textes (consigne, astuces), {{B2}} affiche la valeur tirée et {{G1|%}} l'affiche en pourcentage.
  // ---------------------------------------------------------------------------
  function aleaGraine(graine) {
    var a = (Math.abs(Math.floor(Number(graine) || 0)) >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function aDonneesVariables(ex) { return !!(ex && ex.variables && ex.variables.length); }

  function genererGrille(ex, graine) {
    var rows = JSON.parse(JSON.stringify((ex && ex.grille) || []));
    if (!aDonneesVariables(ex) || graine === undefined || graine === null || graine === "") return rows;
    var o = parseRef(ex.origine || "A1"), alea = aleaGraine(graine);
    var position = function (ref) { var p = parseRef(ref); return p ? { r: p.row - o.row, c: p.col - o.col } : null; };
    var ecrire = function (ref, v) {
      var p = position(ref);
      if (!p || p.r < 0 || p.c < 0) return;
      while (rows.length <= p.r) rows.push([]);
      while (rows[p.r].length <= p.c) rows[p.r].push("");
      rows[p.r][p.c] = v;
    };
    var lire = function (ref) { var p = position(ref); var l = p && rows[p.r]; var v = l ? l[p.c] : ""; return v === undefined ? "" : v; };
    ex.variables.forEach(function (d) {
      var cells = [];
      rangeCells(d.plage || d.cellule).forEach(function (l) { cells = cells.concat(l); });
      if (d.egal) { cells.forEach(function (c) { ecrire(c, lire(d.egal)); }); return; }
      var deja = {};
      cells.forEach(function (c) {
        var v, essais = 0;
        do {
          if (d.liste) v = d.liste[Math.floor(alea() * d.liste.length)];
          else {
            var pas = Number(d.pas) || 1;
            var n = Math.floor((Number(d.max) - Number(d.min)) / pas + 1e-9) + 1;
            v = Math.round((Number(d.min) + Math.floor(alea() * n) * pas) * 1e6) / 1e6;
          }
          essais++;
        } while (d.unique && deja[String(v)] && essais < 60);
        deja[String(v)] = true;
        ecrire(c, v);
      });
    });
    return rows;
  }

  function texteValeur(v, pourcent) {
    if (typeof v !== "number") return String(v === undefined || v === null ? "" : v);
    if (pourcent) return String(Math.round(v * 10000) / 100).replace(".", ",") + " %";
    return String(v).replace(".", ",");
  }

  function remplirTexte(texte, rows, origine) {
    if (!texte || String(texte).indexOf("{{") < 0) return texte;
    var g = gridFromRows(rows || [], origine || "A1");
    return String(texte).replace(/\{\{\s*([A-Z]+[0-9]+)\s*(\|\s*%)?\s*\}\}/g, function (m, ref, pc) { return texteValeur(g[ref], !!pc); });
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
    basculerAbsolu: basculerAbsolu,
    decalerFormule: decalerFormule,
    checkFormat: checkFormat,
    classerFormat: classerFormat,
    decimalesFormat: decimalesFormat,
    famille: famille,
    rangeCells: rangeCells,
    competence: competence,
    aDonneesVariables: aDonneesVariables,
    genererGrille: genererGrille,
    remplirTexte: remplirTexte,
    functionNames: function () { return Object.keys(FUNCS); },
  };

  root.CalcEngine = CalcEngine;
  if (typeof module !== "undefined" && module.exports) module.exports = CalcEngine;
})(typeof globalThis !== "undefined" ? globalThis : this);
