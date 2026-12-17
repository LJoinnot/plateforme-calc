// Plateforme-tout-en-un.gs — À COLLER TEL QUEL dans Apps Script (fichier Code.gs). Généré par tools/sync-engine.js.
// Les vraies épreuves et leurs corrigés vivent dans les onglets cachés « … - Corrigés » du classeur (Tableur, Web, Matériel, Logiciels, Clavier, Texte, Diapo) (jamais ici) :
// ce fichier peut donc être recollé à chaque mise à jour sans rien perdre. Les exercices ci-dessous sont des exemples publics,
// utilisés seulement tant que l'onglet Corrigés est vide (le panneau enseignant le signale).

// ===== Engine.gs =====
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


// ===== Exercices.exemple.gs =====
/**
 * Exercices.exemple.gs — SQUELETTES PUBLICS (aucune réponse). Généré par tools/corriges.js : ne pas modifier à la main.
 *
 * Le dépôt est public : les formules de référence, les indices et les critères de mise en forme n'y figurent JAMAIS.
 * Les vrais exercices et leurs corrigés vivent dans l'onglet caché « Tableur - Corrigés » du classeur
 * (fichier privé Import-corriges.gs, exécuté une fois dans Apps Script puis supprimé).
 * Tant que cet onglet est vide, le serveur refuse de corriger (message « corrigés non importés »).
 *
 * Format d'un exercice (identique dans l'onglet Corrigés) : { titre, grille, taches: [{ id, cell, ref, mustUse, points,
 * consigne, formatif }], indice } ; tâche de mise en forme : { id, type: "format", plage, attendu: {…}, points, consigne }.
 * Clés de attendu : gras, italique, souligne, alignement, format, decimales, remplissage, couleurTexte, fusion, bordures,
 * exterieurEpais, largeurMin, hauteurMin, renvoi, mfc, page { orientation, centrerH, centrerV, enTete, piedPage,
 * ajusterLargeur, grille, margesMax }. SOMMATIFS : preparation (formatifs à réussir avant), versions: { B: { grille } }.
 */

var FORMATIFS = {
  "calc-01-f1": {"titre":"Budget de la classe verte","grille":[["Poste","Montant (€)","","Nombre d'élèves",24],["Transport",450,"","Nombre de classes",2],["Hébergement",1280],["Repas",960],["Activités",540],["Assurance",85],["Total",""],["Moyenne par poste",""],["Coût pour toutes les classes",""],["Coût par élève",""]],"taches":[{"id":"total","cell":"B7","mustUse":["SOMME"],"points":2},{"id":"moyenne","cell":"B8","mustUse":["MOYENNE"],"points":2},{"id":"classes","cell":"B9","mustUse":["PRODUIT"],"points":2},{"id":"parEleve","cell":"B10","mustUse":[],"points":2}]},
  "calc-01-f2": {"titre":"Gestion du stock","grille":[["Article","Stock","Seuil","Action"],["Clés USB",42,20,""],["Souris",8,15,""],["Claviers",12,10,""],["Câbles HDMI",3,10,""],["Casques",25,12,""],["","","",""],["Stock total","","",""]],"taches":[{"id":"d2","cell":"D2","mustUse":["SI"],"points":1},{"id":"d3","cell":"D3","mustUse":["SI"],"points":1},{"id":"d4","cell":"D4","mustUse":["SI"],"points":1},{"id":"d5","cell":"D5","mustUse":["SI"],"points":1},{"id":"d6","cell":"D6","mustUse":["SI"],"points":1},{"id":"recopie","type":"recopie","plage":"D2:D6","consigne":"La formule de D2 recopiée jusqu'en D6 (poignée de recopie)","points":1},{"id":"total","cell":"B8","mustUse":["SOMME"],"points":2}]},
  "calc-01-f3": {"titre":"Bon de commande de fournitures","grille":[["Article","Prix unitaire (€)","Quantité","Total (€)","","Taux de TVA",0.21],["Classeurs",3.2,25,""],["Stylos",0.85,120,""],["Cahiers",1.6,60,""],["Calculatrices",12.5,8,""],["Total HT","","",""],["TVA","","",""],["Total TTC","","",""]],"taches":[{"id":"d2","cell":"D2","points":1},{"id":"d3","cell":"D3","points":1},{"id":"d4","cell":"D4","points":1},{"id":"d5","cell":"D5","points":1},{"id":"d6","cell":"D6","mustUse":["SOMME"],"points":2},{"id":"d7","cell":"D7","points":2},{"id":"d8","cell":"D8","points":2}]},
  "calc-01-f4": {"titre":"Primes des vendeurs","grille":[["Vendeur","Ventes (€)","Prime (€)","","Objectif (€)",2000],["Nadia",2450,"","","Taux de prime",0.05],["Hugo",1800,""],["Inès",3100,""],["Tom",1950,""],["Zoé",2000,""],["","",""],["Total des primes","",""]],"taches":[{"id":"c2","cell":"C2","mustUse":["SI"],"points":1},{"id":"c3","cell":"C3","mustUse":["SI"],"points":1},{"id":"c4","cell":"C4","mustUse":["SI"],"points":1},{"id":"c5","cell":"C5","mustUse":["SI"],"points":1},{"id":"c6","cell":"C6","mustUse":["SI"],"points":1},{"id":"total","cell":"C8","mustUse":["SOMME"],"points":2}]},
  "calc-02-f1": {"titre":"Relevé de notes mis en page","grille":[["Relevé de notes — Bureautique","","","",""],["Élève","Test 1","Test 2","Test 3","Moyenne"],["Alex Martin",14,12.5,16,""],["Bilal Haddad",9,11,8.5,""],["Chloé Lambert",17,15.5,18,""],["Dylan Petit",11.5,9,12,""],["Moyenne de la classe","","","",""]],"taches":[{"id":"e3","cell":"E3","consigne":"Moyenne de l'élève (MOYENNE).","points":1,"mustUse":["MOYENNE"]},{"id":"e4","cell":"E4","points":1,"mustUse":["MOYENNE"]},{"id":"e5","cell":"E5","points":1,"mustUse":["MOYENNE"]},{"id":"e6","cell":"E6","points":1,"mustUse":["MOYENNE"]},{"id":"b7","cell":"B7","consigne":"Moyenne de la classe pour ce test.","points":1,"mustUse":["MOYENNE"]},{"id":"c7","cell":"C7","points":1,"mustUse":["MOYENNE"]},{"id":"d7","cell":"D7","points":1,"mustUse":["MOYENNE"]},{"id":"titre","type":"format","plage":"A1:E1","consigne":"Titre fusionné et centré sur A1:E1.","points":1},{"id":"entetes","type":"format","plage":"A2:E2","consigne":"En-têtes en gras, centrés, avec une couleur d'arrière-plan.","points":1},{"id":"decimales","type":"format","plage":"B3:E7","consigne":"Notes et moyennes avec exactement 1 décimale.","points":2},{"id":"quadrillage","type":"format","plage":"A2:E7","consigne":"Toutes les bordures sur A2:E7.","points":1},{"id":"contour","type":"format","plage":"A2:E7","consigne":"Contour épais autour de A2:E7.","points":1},{"id":"largeur","type":"format","plage":"A2:A7","consigne":"Colonne A assez large.","points":1}]},
  "calc-03-f1": {"titre":"Résultats de l'interrogation","grille":[["Prénom","Nom","Note /20","Résultat","Message"],["Alex","Martin",14,"",""],["Bilal","Haddad",8,"",""],["Chloé","Lambert",11,"",""],["Dylan","Petit",9.5,"",""],["Emma","Renard",10,"",""]],"taches":[{"id":"d2","cell":"D2","consigne":"Résultat (SI) : Réussi à partir de 10.","points":1,"mustUse":["SI"]},{"id":"d3","cell":"D3","points":1,"mustUse":["SI"]},{"id":"d4","cell":"D4","points":1,"mustUse":["SI"]},{"id":"d5","cell":"D5","points":1,"mustUse":["SI"]},{"id":"d6","cell":"D6","points":1,"mustUse":["SI"]},{"id":"e2","cell":"E2","consigne":"Message : « Alex : Réussi ».","points":1},{"id":"e3","cell":"E3","points":1},{"id":"e4","cell":"E4","points":1},{"id":"e5","cell":"E5","points":1},{"id":"e6","cell":"E6","points":1},{"id":"echecs","type":"format","plage":"D2:D6","consigne":"Les « Échec » en rouge (mise en forme conditionnelle).","points":2},{"id":"notes","type":"format","plage":"C2:C6","consigne":"Les notes d'au moins 10 en vert (mise en forme conditionnelle).","points":2}]},
  "calc-01-f5": {"titre":"Répétition générale : devis BureauPlus","grille":[["Article","Prix unitaire (€)","Quantité","Total (€)","","Paramètres",""],["Chaise de bureau",89,4,"","","Seuil de remise (€)",600],["Lampe LED",24.5,6,"","","Taux de remise",0.08],["Caisson à tiroirs",119,1,"","","Taux de TVA",0.21],["Repose-pieds",32,5,"","","",""],["Total HT","","","","","",""],["Remise","","","","","",""],["TVA","","","","","",""],["Total TTC","","","","","",""],["Prix unitaire moyen","","","","","",""]],"taches":[{"id":"d2","cell":"D2","consigne":"Total de la ligne avec la fonction PRODUIT.","points":1,"mustUse":["PRODUIT"]},{"id":"d3","cell":"D3","consigne":"Total de la ligne (PRODUIT).","points":1,"mustUse":["PRODUIT"]},{"id":"d4","cell":"D4","consigne":"Total de la ligne (PRODUIT).","points":1,"mustUse":["PRODUIT"]},{"id":"d5","cell":"D5","consigne":"Total de la ligne (PRODUIT).","points":1,"mustUse":["PRODUIT"]},{"id":"d6","cell":"D6","mustUse":["SOMME"],"consigne":"Total HT avec SOMME.","points":2},{"id":"d7","cell":"D7","mustUse":["SI"],"consigne":"Remise : si le total HT atteint le seuil (G2), total HT × taux (G3), sinon 0.","points":3},{"id":"d8","cell":"D8","consigne":"TVA sur le total HT après remise.","points":2},{"id":"d9","cell":"D9","consigne":"Total TTC.","points":2},{"id":"d10","cell":"D10","mustUse":["MOYENNE"],"consigne":"Prix unitaire moyen des articles (MOYENNE).","points":2}]},
  "calc-03-f2": {"titre":"Répétition générale : bulletin de la classe","grille":[["Bulletin — 2e période","","","","","","",""],["Prénom","Nom","Français","Math","Sciences","Moyenne","Résultat","Élève","","Seuil de réussite",12],["Lina","Collin",13,11,14.5,"","",""],["Malik","Bernard",10,9.5,12,"","",""],["Nora","Simon",16,17,15,"","",""],["Oscar","Leroy",8,11.5,10,"","",""],["Moyenne de la classe","","","","","","",""]],"taches":[{"id":"f3","cell":"F3","mustUse":["MOYENNE"],"consigne":"Moyenne de l'élève (MOYENNE).","points":1},{"id":"f4","cell":"F4","mustUse":["MOYENNE"],"consigne":"Moyenne de l'élève.","points":1},{"id":"f5","cell":"F5","mustUse":["MOYENNE"],"consigne":"Moyenne de l'élève.","points":1},{"id":"f6","cell":"F6","mustUse":["MOYENNE"],"consigne":"Moyenne de l'élève.","points":1},{"id":"g3","cell":"G3","mustUse":["SI"],"consigne":"« Réussi » si la moyenne atteint le seuil (K2), sinon « Échec ».","points":1},{"id":"g4","cell":"G4","mustUse":["SI"],"consigne":"Résultat.","points":1},{"id":"g5","cell":"G5","mustUse":["SI"],"consigne":"Résultat.","points":1},{"id":"g6","cell":"G6","mustUse":["SI"],"consigne":"Résultat.","points":1},{"id":"h3","cell":"H3","consigne":"Prénom et nom séparés par un espace.","points":1},{"id":"h4","cell":"H4","consigne":"Prénom et nom.","points":1},{"id":"h5","cell":"H5","consigne":"Prénom et nom.","points":1},{"id":"h6","cell":"H6","consigne":"Prénom et nom.","points":1},{"id":"f7","cell":"F7","mustUse":["MOYENNE"],"consigne":"Moyenne de la classe.","points":1},{"id":"titre","type":"format","plage":"A1:H1","consigne":"Titre fusionné et centré sur A1:H1, en gras.","points":1},{"id":"decimales","type":"format","plage":"C3:F7","consigne":"Notes et moyennes (C3:F7) avec une décimale.","points":1},{"id":"contour","type":"format","plage":"A2:H7","consigne":"Toutes les bordures sur A2:H7, contour épais.","points":2},{"id":"echecs","type":"format","plage":"G3:G6","consigne":"Mise en forme conditionnelle : les « Échec » en rouge.","points":2},{"id":"page","type":"format","plage":"A1:H7","consigne":"Mise en page : paysage, tableau centré horizontalement, ton prénom et ton nom dans l'en-tête (Format › Page…). Vérifie avec Fichier › Aperçu.","points":2}]},
};

var SOMMATIFS = {
  "S1": {"titre":"Exemple : facture de matériel","preparation":["calc-01-f1","calc-01-f2","calc-01-f3","calc-01-f4","calc-01-f5"],"consigne":"Complète la facture de la société (exemple public, pas une vraie épreuve). Utilise toujours des références de cellules (jamais de nombres recopiés) : les paramètres de la colonne G doivent pouvoir changer sans que tu doives modifier tes formules.","grille":[["Article","Prix unitaire (€)","Quantité","Total (€)","","Paramètres",""],["Écran 24 pouces",149.9,2,"","","Seuil de remise (€)",500],["Clavier sans fil",39.5,6,"","","Taux de remise",0.1],["Webcam HD",59,3,"","","Taux de TVA",0.21],["Station d'accueil",129,1,"","","",""],["Total HT","","","","","",""],["Remise","","","","","",""],["TVA","","","","","",""],["Total TTC","","","","","",""],["Lignes avec quantité ≥ 5","","","","","",""]],"versions":{"B":{"grille":[["Article","Prix unitaire (€)","Quantité","Total (€)","","Paramètres",""],["Imprimante laser",189,1,"","","Seuil de remise (€)",400],["Souris ergonomique",24.9,8,"","","Taux de remise",0.05],["Casque audio",45,2,"","","Taux de TVA",0.21],["Disque SSD 1 To",79.5,5,"","","",""],["Total HT","","","","","",""],["Remise","","","","","",""],["TVA","","","","","",""],["Total TTC","","","","","",""],["Lignes avec quantité ≥ 5","","","","","",""]]}},"largeurs":{"A":190,"B":120,"C":80,"D":110,"F":150,"G":80},"mise_en_forme":{"gras":["A1:G1","A6:A10"],"monetaire":["B2:B5","D2:D9"],"pourcent":["G3:G4"]},"taches":[{"id":"d2","cell":"D2","formatif":"calc-01-f3","consigne":"Total de la ligne (prix × quantité).","points":1},{"id":"d3","cell":"D3","formatif":"calc-01-f3","consigne":"Total de la ligne.","points":1},{"id":"d4","cell":"D4","formatif":"calc-01-f3","consigne":"Total de la ligne.","points":1},{"id":"d5","cell":"D5","formatif":"calc-01-f3","consigne":"Total de la ligne.","points":1},{"id":"d6","cell":"D6","formatif":"calc-01-f1","mustUse":["SOMME"],"consigne":"Total HT avec la fonction SOMME.","points":2},{"id":"d7","cell":"D7","formatif":"calc-01-f4","mustUse":["SI"],"consigne":"Remise : si le total HT atteint le seuil (G2), la remise vaut total HT × taux (G3), sinon 0.","points":3},{"id":"d8","cell":"D8","formatif":"calc-01-f3","consigne":"TVA calculée sur le total HT après remise.","points":2},{"id":"d9","cell":"D9","formatif":"calc-01-f3","consigne":"Total TTC.","points":2},{"id":"d10","cell":"D10","formatif":"calc-01-f2","mustUse":["NB.SI"],"consigne":"Nombre de lignes dont la quantité est d'au moins 5 (NB.SI).","points":2}]},
  "S2": {"titre":"Bulletin de la classe","consigne":"Complète et mets en page le bulletin (mise en page d'impression comprise : Format › Page…). Utilise des références de cellules (le seuil de réussite est en K2) : jamais de nombres ni de noms recopiés.","preparation":["calc-02-f1","calc-03-f1","calc-01-f4","calc-03-f2"],"grille":[["Bulletin — 3e période","","","","","","",""],["Prénom","Nom","Français","Math","Sciences","Moyenne","Résultat","Élève","","Seuil de réussite",10],["Alex","Martin",14,12.5,16,"","",""],["Bilal","Haddad",9,11,8.5,"","",""],["Chloé","Lambert",17,15.5,18,"","",""],["Dylan","Petit",11.5,9,8,"","",""],["Emma","Renard",10,12,9,"","",""],["Moyenne de la classe","","","","","","",""]],"versions":{"B":{"grille":[["Bulletin — 3e période","","","","","","",""],["Prénom","Nom","Français","Math","Sciences","Moyenne","Résultat","Élève","","Seuil de réussite",10],["Farah","Benali",12,8.5,11,"","",""],["Gaël","Dubois",15,16.5,14,"","",""],["Hugo","Lemaire",7.5,10,9,"","",""],["Inès","Moreau",13,11.5,12,"","",""],["Jules","Fontaine",9.5,8,11,"","",""],["Moyenne de la classe","","","","","","",""]]}},"largeurs":{"A":90,"B":90,"J":120},"mise_en_forme":{"gras":[]},"taches":[{"id":"f3","cell":"F3","consigne":"Moyenne de l'élève (MOYENNE).","points":1,"mustUse":["MOYENNE"],"formatif":"calc-02-f1"},{"id":"f4","cell":"F4","consigne":"Moyenne de l'élève.","points":1,"mustUse":["MOYENNE"],"formatif":"calc-02-f1"},{"id":"f5","cell":"F5","consigne":"Moyenne de l'élève.","points":1,"mustUse":["MOYENNE"],"formatif":"calc-02-f1"},{"id":"f6","cell":"F6","consigne":"Moyenne de l'élève.","points":1,"mustUse":["MOYENNE"],"formatif":"calc-02-f1"},{"id":"f7","cell":"F7","consigne":"Moyenne de l'élève.","points":1,"mustUse":["MOYENNE"],"formatif":"calc-02-f1"},{"id":"g3","cell":"G3","consigne":"« Réussi » si la moyenne atteint le seuil (K2), sinon « Échec ».","points":1,"mustUse":["SI"],"formatif":"calc-03-f1"},{"id":"g4","cell":"G4","consigne":"Résultat.","points":1,"mustUse":["SI"],"formatif":"calc-03-f1"},{"id":"g5","cell":"G5","consigne":"Résultat.","points":1,"mustUse":["SI"],"formatif":"calc-03-f1"},{"id":"g6","cell":"G6","consigne":"Résultat.","points":1,"mustUse":["SI"],"formatif":"calc-03-f1"},{"id":"g7","cell":"G7","consigne":"Résultat.","points":1,"mustUse":["SI"],"formatif":"calc-03-f1"},{"id":"h3","cell":"H3","consigne":"Prénom et nom séparés par un espace.","points":1,"formatif":"calc-03-f1"},{"id":"h4","cell":"H4","consigne":"Prénom et nom.","points":1,"formatif":"calc-03-f1"},{"id":"h5","cell":"H5","consigne":"Prénom et nom.","points":1,"formatif":"calc-03-f1"},{"id":"h6","cell":"H6","consigne":"Prénom et nom.","points":1,"formatif":"calc-03-f1"},{"id":"h7","cell":"H7","consigne":"Prénom et nom.","points":1,"formatif":"calc-03-f1"},{"id":"c8","cell":"C8","consigne":"Moyenne de la classe.","points":1,"mustUse":["MOYENNE"],"formatif":"calc-02-f1"},{"id":"d8","cell":"D8","consigne":"Moyenne de la classe.","points":1,"mustUse":["MOYENNE"],"formatif":"calc-02-f1"},{"id":"e8","cell":"E8","consigne":"Moyenne de la classe.","points":1,"mustUse":["MOYENNE"],"formatif":"calc-02-f1"},{"id":"f8","cell":"F8","consigne":"Moyenne de la classe.","points":1,"mustUse":["MOYENNE"],"formatif":"calc-02-f1"},{"id":"titre","type":"format","plage":"A1:H1","consigne":"Titre fusionné et centré sur A1:H1, en gras.","points":1,"formatif":"calc-02-f1"},{"id":"entetes","type":"format","plage":"A2:H2","consigne":"En-têtes A2:H2 en gras et centrés.","points":1,"formatif":"calc-02-f1"},{"id":"decimales","type":"format","plage":"C3:F8","consigne":"Notes et moyennes (C3:F8) avec une décimale.","points":2,"formatif":"calc-02-f1"},{"id":"quadrillage","type":"format","plage":"A2:H8","consigne":"Toutes les bordures sur A2:H8.","points":1,"formatif":"calc-02-f1"},{"id":"contour","type":"format","plage":"A2:H8","consigne":"Contour épais autour de A2:H8.","points":1,"formatif":"calc-02-f1"},{"id":"echecs","type":"format","plage":"G3:G7","consigne":"Mise en forme conditionnelle : les « Échec » en rouge.","points":2,"formatif":"calc-03-f1"},{"id":"moyennes","type":"format","plage":"F3:F7","consigne":"Mise en forme conditionnelle : les moyennes inférieures à 10 en rouge.","points":2,"formatif":"calc-03-f1"},{"id":"largeur","type":"format","plage":"H2:H8","consigne":"Colonne H assez large pour lire les noms.","points":1,"formatif":"calc-02-f1"},{"id":"page","type":"format","plage":"A1:H8","consigne":"Mise en page : paysage, tableau centré horizontalement, ton prénom et ton nom dans l'en-tête (Format › Page…).","points":2,"formatif":"calc-03-f2"}]},
};


// ===== Entrainements.gs =====
// Entrainements.gs — COPIE AUTOMATIQUE des entraînements publics (modules/tableur/contenu). Ne pas modifier : lancer node tools/sync-engine.js
// Le serveur les recorrige pour décider qu'un entraînement est réussi (et donc qu'il rapporte un booster).
var ENTRAINEMENTS = {
 "calc-01-e0": {
  "titre": "Remplir un tableau",
  "module": "calc-01",
  "grille": [
   [
    "Article",
    "Quantité",
    "Prix (€)"
   ],
   [
    "Appareil photo",
    1,
    189
   ],
   [
    "Sac de transport",
    1,
    35.5
   ],
   [
    "",
    "",
    ""
   ],
   [
    "",
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "A2:A3",
    "liste": [
     "Appareil photo",
     "Sac de transport",
     "Flash",
     "Objectif zoom",
     "Batterie",
     "Lampe LED",
     "Filtre",
     "Chargeur"
    ],
    "unique": true
   },
   {
    "plage": "B2:B3",
    "min": 1,
    "max": 4,
    "pas": 1
   },
   {
    "plage": "C2:C3",
    "min": 5,
    "max": 220,
    "pas": 0.5
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "a4",
    "type": "saisie",
    "cell": "A4",
    "attendu": "Trépied",
    "points": 1
   },
   {
    "id": "b4",
    "type": "saisie",
    "cell": "B4",
    "attendu": 2,
    "points": 1
   },
   {
    "id": "c4",
    "type": "saisie",
    "cell": "C4",
    "attendu": 24.9,
    "points": 1
   },
   {
    "id": "a5",
    "type": "saisie",
    "cell": "A5",
    "attendu": "Carte mémoire",
    "points": 1
   },
   {
    "id": "b5",
    "type": "saisie",
    "cell": "B5",
    "attendu": 6,
    "points": 1
   },
   {
    "id": "c5",
    "type": "saisie",
    "cell": "C5",
    "attendu": 12.5,
    "points": 1
   }
  ]
 },
 "calc-01-e1": {
  "titre": "Le total des ventes",
  "module": "calc-01",
  "grille": [
   [
    "Trimestre",
    "Ventes (€)"
   ],
   [
    "T1",
    1250
   ],
   [
    "T2",
    1480
   ],
   [
    "T3",
    1120
   ],
   [
    "T4",
    1850
   ],
   [
    "Total",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "B2:B5",
    "min": 800,
    "max": 2600,
    "pas": 10
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "total",
    "cell": "B6",
    "ref": "=SOMME(B2:B5)",
    "mustUse": [
     "SOMME"
    ],
    "points": 2
   }
  ]
 },
 "calc-01-e2": {
  "titre": "Total, moyenne et recette",
  "module": "calc-01",
  "grille": [
   [
    "Jour",
    "Crêpes vendues",
    "",
    "Prix d'une crêpe (€)",
    1.5
   ],
   [
    "Lundi",
    42
   ],
   [
    "Mardi",
    38
   ],
   [
    "Mercredi",
    65
   ],
   [
    "Jeudi",
    40
   ],
   [
    "Vendredi",
    57
   ],
   [
    "Samedi",
    88
   ],
   [
    "Dimanche",
    73
   ],
   [
    "Total",
    ""
   ],
   [
    "Moyenne par jour",
    ""
   ],
   [
    "Recette (€)",
    ""
   ],
   [
    "Manque pour 500 €",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "B2:B8",
    "min": 20,
    "max": 95,
    "pas": 1
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "total",
    "cell": "B9",
    "ref": "=SOMME(B2:B8)",
    "mustUse": [
     "SOMME"
    ],
    "points": 1
   },
   {
    "id": "moy",
    "cell": "B10",
    "ref": "=MOYENNE(B2:B8)",
    "mustUse": [
     "MOYENNE"
    ],
    "points": 1
   },
   {
    "id": "recette",
    "cell": "B11",
    "ref": "=PRODUIT(B9;E1)",
    "mustUse": [
     "PRODUIT"
    ],
    "points": 1
   },
   {
    "id": "manque",
    "cell": "B12",
    "ref": "=500-B11",
    "mustUse": [],
    "points": 1
   }
  ]
 },
 "calc-01-e5": {
  "titre": "Les pièges des formules",
  "module": "calc-01",
  "grille": [
   [
    "Produit",
    "Stock",
    "Suffisant ?",
    "",
    "Stock minimum",
    10
   ],
   [
    "Cahiers",
    25,
    ""
   ],
   [
    "Stylos",
    10,
    ""
   ],
   [
    "Gommes",
    7,
    ""
   ],
   [
    "Règles",
    12,
    ""
   ],
   [
    "Compas",
    9,
    ""
   ],
   [
    "Total",
    ""
   ],
   [
    "Moyenne",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "F1",
    "liste": [
     8,
     10,
     12,
     15
    ]
   },
   {
    "plage": "B2",
    "min": 15,
    "max": 40,
    "pas": 1
   },
   {
    "cellule": "B3",
    "egal": "F1"
   },
   {
    "plage": "B4:B6",
    "min": 2,
    "max": 30,
    "pas": 1
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "b7",
    "cell": "B7",
    "ref": "=SOMME(B2:B6)",
    "mustUse": [
     "SOMME"
    ],
    "points": 1
   },
   {
    "id": "c2",
    "cell": "C2",
    "ref": "=SI(B2>=$F$1;\"Oui\";\"Non\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c3",
    "cell": "C3",
    "ref": "=SI(B3>=$F$1;\"Oui\";\"Non\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c4",
    "cell": "C4",
    "ref": "=SI(B4>=$F$1;\"Oui\";\"Non\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c5",
    "cell": "C5",
    "ref": "=SI(B5>=$F$1;\"Oui\";\"Non\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c6",
    "cell": "C6",
    "ref": "=SI(B6>=$F$1;\"Oui\";\"Non\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "b8",
    "cell": "B8",
    "ref": "=MOYENNE(B2:B6)",
    "mustUse": [
     "MOYENNE"
    ],
    "points": 1
   }
  ]
 },
 "calc-01-e3": {
  "titre": "Réussi ou échec ?",
  "module": "calc-01",
  "grille": [
   [
    "Élève",
    "Note /20",
    "Résultat"
   ],
   [
    "Alex",
    14,
    ""
   ],
   [
    "Bilal",
    8,
    ""
   ],
   [
    "Chloé",
    11,
    ""
   ],
   [
    "Dylan",
    9.5,
    ""
   ],
   [
    "Emma",
    10,
    ""
   ],
   [
    "Farid",
    16.5,
    ""
   ],
   [
    "",
    "",
    ""
   ],
   [
    "Moyenne de la classe",
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "A2:A7",
    "liste": [
     "Alex",
     "Bilal",
     "Chloé",
     "Dylan",
     "Emma",
     "Farid",
     "Inès",
     "Jules",
     "Lina",
     "Maël",
     "Nora",
     "Oscar",
     "Sarah",
     "Tom",
     "Yasmine",
     "Zoé",
     "Hugo",
     "Manon"
    ],
    "unique": true
   },
   {
    "plage": "B2:B5",
    "min": 3,
    "max": 19,
    "pas": 0.5
   },
   {
    "plage": "B7",
    "min": 3,
    "max": 19,
    "pas": 0.5
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "c2",
    "cell": "C2",
    "ref": "=SI(B2>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c3",
    "cell": "C3",
    "ref": "=SI(B3>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c4",
    "cell": "C4",
    "ref": "=SI(B4>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c5",
    "cell": "C5",
    "ref": "=SI(B5>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c6",
    "cell": "C6",
    "ref": "=SI(B6>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c7",
    "cell": "C7",
    "ref": "=SI(B7>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "b9",
    "cell": "B9",
    "ref": "=MOYENNE(B2:B7)",
    "mustUse": [
     "MOYENNE"
    ],
    "points": 2
   },
   {
    "id": "recopie",
    "type": "recopie",
    "plage": "C2:C7",
    "points": 1
   }
  ]
 },
 "calc-01-e4": {
  "titre": "Les soldes",
  "module": "calc-01",
  "grille": [
   [
    "Article",
    "Prix (€)",
    "Remise (€)",
    "Prix soldé (€)",
    "",
    "Taux de remise",
    0.2
   ],
   [
    "Veste",
    80,
    "",
    ""
   ],
   [
    "Pull",
    45,
    "",
    ""
   ],
   [
    "Baskets",
    95,
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "G1",
    "liste": [
     0.1,
     0.15,
     0.2,
     0.25,
     0.3,
     0.4
    ]
   },
   {
    "plage": "B2:B4",
    "min": 20,
    "max": 150,
    "pas": 5
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "c2",
    "cell": "C2",
    "ref": "=B2*$G$1",
    "points": 1
   },
   {
    "id": "c3",
    "cell": "C3",
    "ref": "=B3*$G$1",
    "points": 1
   },
   {
    "id": "c4",
    "cell": "C4",
    "ref": "=B4*$G$1",
    "points": 1
   },
   {
    "id": "d2",
    "cell": "D2",
    "ref": "=B2-C2",
    "points": 1
   },
   {
    "id": "d3",
    "cell": "D3",
    "ref": "=B3-C3",
    "points": 1
   },
   {
    "id": "d4",
    "cell": "D4",
    "ref": "=B4-C4",
    "points": 1
   }
  ]
 },
 "calc-01-e6": {
  "titre": "Figer le taux avec $",
  "module": "calc-01",
  "grille": [
   [
    "Article",
    "Prix HT (€)",
    "TVA (€)",
    "Prix TTC (€)",
    "Taux de TVA",
    0.21
   ],
   [
    "Casque audio",
    40,
    "",
    ""
   ],
   [
    "Webcam",
    55,
    "",
    ""
   ],
   [
    "Clé USB",
    12,
    "",
    ""
   ],
   [
    "Imprimante",
    130,
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "B2:B5",
    "min": 8,
    "max": 180,
    "pas": 1
   },
   {
    "plage": "F1",
    "liste": [
     0.06,
     0.12,
     0.21
    ]
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "c2",
    "cell": "C2",
    "ref": "=B2*$F$1",
    "points": 1
   },
   {
    "id": "c3",
    "cell": "C3",
    "ref": "=B3*$F$1",
    "points": 1
   },
   {
    "id": "c4",
    "cell": "C4",
    "ref": "=B4*$F$1",
    "points": 1
   },
   {
    "id": "c5",
    "cell": "C5",
    "ref": "=B5*$F$1",
    "points": 1
   },
   {
    "id": "recopie",
    "type": "recopie",
    "plage": "C2:C5",
    "points": 1
   },
   {
    "id": "d2",
    "cell": "D2",
    "ref": "=B2+C2",
    "points": 1
   },
   {
    "id": "d3",
    "cell": "D3",
    "ref": "=B3+C3",
    "points": 1
   },
   {
    "id": "d4",
    "cell": "D4",
    "ref": "=B4+C4",
    "points": 1
   },
   {
    "id": "d5",
    "cell": "D5",
    "ref": "=B5+C5",
    "points": 1
   }
  ]
 },
 "calc-02-e4": {
  "titre": "Les formats de nombre",
  "module": "calc-02",
  "grille": [
   [
    "Article",
    "Prix",
    "Remise",
    "Poids (kg)"
   ],
   [
    "Ordinateur portable",
    649,
    0.1,
    1.8
   ],
   [
    "Tablette",
    299.9,
    0.15,
    0.47
   ],
   [
    "Écran 24 pouces",
    159,
    0.05,
    3.25
   ],
   [
    "Imprimante",
    89.5,
    0.2,
    4.6
   ],
   [
    "Routeur",
    59.99,
    0,
    0.35
   ],
   [
    "Total",
    "",
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "B2:B6",
    "min": 20,
    "max": 900,
    "pas": 0.01
   },
   {
    "plage": "C2:C6",
    "liste": [
     0,
     0.05,
     0.1,
     0.15,
     0.2,
     0.25
    ]
   },
   {
    "plage": "D2:D6",
    "min": 0.2,
    "max": 6,
    "pas": 0.05
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "prix",
    "type": "format",
    "plage": "B2:B6",
    "attendu": {
     "format": "monetaire"
    },
    "points": 1
   },
   {
    "id": "remises",
    "type": "format",
    "plage": "C2:C6",
    "attendu": {
     "format": "pourcent"
    },
    "points": 1
   },
   {
    "id": "poids",
    "type": "format",
    "plage": "D2:D6",
    "attendu": {
     "format": "decimal",
     "decimales": 2
    },
    "points": 1
   },
   {
    "id": "b7",
    "cell": "B7",
    "ref": "=SOMME(B2:B6)",
    "mustUse": [
     "SOMME"
    ],
    "points": 1
   },
   {
    "id": "total",
    "type": "format",
    "plage": "B7",
    "attendu": {
     "format": "monetaire"
    },
    "points": 1
   }
  ]
 },
 "calc-02-e1": {
  "titre": "Mettre en page une facture",
  "module": "calc-02",
  "grille": [
   [
    "Facture n° 2026-118",
    "",
    "",
    ""
   ],
   [
    "Article",
    "Prix unitaire",
    "Quantité",
    "Total"
   ],
   [
    "Clé USB 64 Go",
    12.9,
    4,
    ""
   ],
   [
    "Souris sans fil",
    18.5,
    2,
    ""
   ],
   [
    "Tapis de souris ergonomique",
    6.75,
    5,
    ""
   ],
   [
    "Hub USB-C",
    34,
    1,
    ""
   ],
   [
    "Total",
    "",
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "B3:B6",
    "min": 2,
    "max": 60,
    "pas": 0.05
   },
   {
    "plage": "C3:C6",
    "min": 1,
    "max": 10,
    "pas": 1
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "d3",
    "cell": "D3",
    "ref": "=PRODUIT(B3;C3)",
    "points": 1,
    "mustUse": [
     "PRODUIT"
    ]
   },
   {
    "id": "d4",
    "cell": "D4",
    "ref": "=PRODUIT(B4;C4)",
    "points": 1,
    "mustUse": [
     "PRODUIT"
    ]
   },
   {
    "id": "d5",
    "cell": "D5",
    "ref": "=PRODUIT(B5;C5)",
    "points": 1,
    "mustUse": [
     "PRODUIT"
    ]
   },
   {
    "id": "d6",
    "cell": "D6",
    "ref": "=PRODUIT(B6;C6)",
    "points": 1,
    "mustUse": [
     "PRODUIT"
    ]
   },
   {
    "id": "d7",
    "cell": "D7",
    "ref": "=SOMME(D3:D6)",
    "points": 1,
    "mustUse": [
     "SOMME"
    ]
   },
   {
    "id": "titre",
    "type": "format",
    "plage": "A1:D1",
    "attendu": {
     "fusion": true,
     "gras": true
    },
    "points": 1
   },
   {
    "id": "entetes",
    "type": "format",
    "plage": "A2:D2",
    "attendu": {
     "gras": true,
     "alignement": "centre"
    },
    "points": 1
   },
   {
    "id": "prix",
    "type": "format",
    "plage": "B3:B6",
    "attendu": {
     "format": "monetaire"
    },
    "points": 1
   },
   {
    "id": "totaux",
    "type": "format",
    "plage": "D3:D7",
    "attendu": {
     "format": "monetaire"
    },
    "points": 1
   },
   {
    "id": "bordures",
    "type": "format",
    "plage": "A2:D7",
    "attendu": {
     "bordures": "toutes"
    },
    "points": 1
   },
   {
    "id": "largeur",
    "type": "format",
    "plage": "A2:A7",
    "attendu": {
     "largeurMin": 120
    },
    "points": 1
   }
  ]
 },
 "calc-02-e3": {
  "titre": "Bordures et contour",
  "module": "calc-02",
  "grille": [
   [
    "Horaire de la semaine",
    "",
    "",
    "",
    "",
    "",
    ""
   ],
   [
    "Heure",
    "Lundi",
    "Mardi",
    "Mercredi",
    "",
    "Légende",
    ""
   ],
   [
    "8 h 20",
    "Français",
    "Math",
    "Bureautique",
    "",
    "B",
    "Bureautique"
   ],
   [
    "9 h 10",
    "Math",
    "Bureautique",
    "Sciences",
    "",
    "S",
    "Sciences"
   ],
   [
    "10 h 15",
    "Sciences",
    "Français",
    "Math",
    "",
    "",
    ""
   ],
   [
    "11 h 05",
    "Bureautique",
    "Sciences",
    "Français",
    "",
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "B3:D6",
    "liste": [
     "Français",
     "Math",
     "Sciences",
     "Bureautique",
     "Histoire",
     "Anglais",
     "Géographie",
     "Éducation physique"
    ]
   },
   {
    "plage": "A3:A6",
    "liste": [
     "8 h 20",
     "9 h 10",
     "10 h 15",
     "11 h 05",
     "13 h 10",
     "14 h 00",
     "14 h 50"
    ],
    "unique": true
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "quadrillage",
    "type": "format",
    "plage": "A2:D6",
    "attendu": {
     "bordures": "toutes"
    },
    "points": 1
   },
   {
    "id": "contour",
    "type": "format",
    "plage": "A2:D6",
    "attendu": {
     "bordures": "exterieur",
     "exterieurEpais": true
    },
    "points": 1
   },
   {
    "id": "legende",
    "type": "format",
    "plage": "F2:G3",
    "attendu": {
     "bordures": "exterieur"
    },
    "points": 1
   },
   {
    "id": "titre",
    "type": "format",
    "plage": "A1:D1",
    "attendu": {
     "fusion": true
    },
    "points": 1
   }
  ]
 },
 "calc-02-e2": {
  "titre": "Préparer l'impression",
  "module": "calc-02",
  "grille": [
   [
    "Planning des exposés",
    "",
    "",
    ""
   ],
   [
    "Date",
    "Élève",
    "Sujet",
    "Durée (min)"
   ],
   [
    "12 janvier",
    "Alex",
    "Le recyclage",
    10
   ],
   [
    "19 janvier",
    "Bilal",
    "Les volcans",
    12
   ],
   [
    "26 janvier",
    "Chloé",
    "L'énergie solaire",
    8
   ]
  ],
  "variables": [
   {
    "plage": "B3:B5",
    "liste": [
     "Alex",
     "Bilal",
     "Chloé",
     "Dylan",
     "Emma",
     "Farid",
     "Inès",
     "Jules",
     "Lina",
     "Maël",
     "Nora",
     "Oscar",
     "Sarah",
     "Tom",
     "Yasmine",
     "Zoé",
     "Hugo",
     "Manon"
    ],
    "unique": true
   },
   {
    "plage": "D3:D5",
    "min": 5,
    "max": 15,
    "pas": 1
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "page",
    "type": "format",
    "plage": "A1:D5",
    "attendu": {
     "page": {
      "orientation": "paysage",
      "centrerH": true,
      "enTete": true,
      "piedPage": "Page 1"
     }
    },
    "points": 2
   }
  ]
 },
 "calc-03-e3": {
  "titre": "Badges avec CONCATENER",
  "module": "calc-03",
  "grille": [
   [
    "Prénom",
    "Nom",
    "Table",
    "Badge",
    "Place"
   ],
   [
    "Léa",
    "Dubois",
    3,
    "",
    ""
   ],
   [
    "Noah",
    "Lejeune",
    7,
    "",
    ""
   ],
   [
    "Emma",
    "Collin",
    1,
    "",
    ""
   ],
   [
    "Lucas",
    "Renard",
    12,
    "",
    ""
   ]
  ],
  "variables": [
   {
    "plage": "A2:A5",
    "liste": [
     "Alex",
     "Bilal",
     "Chloé",
     "Dylan",
     "Emma",
     "Farid",
     "Inès",
     "Jules",
     "Lina",
     "Maël",
     "Nora",
     "Oscar",
     "Sarah",
     "Tom",
     "Yasmine",
     "Zoé"
    ],
    "unique": true
   },
   {
    "plage": "B2:B5",
    "liste": [
     "Dubois",
     "Lejeune",
     "Collin",
     "Renard",
     "Lambert",
     "Martin",
     "Simon",
     "Laurent",
     "Dupont",
     "Fontaine"
    ],
    "unique": true
   },
   {
    "plage": "C2:C5",
    "min": 1,
    "max": 20,
    "pas": 1
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "d2",
    "cell": "D2",
    "ref": "=CONCATENER(A2;\" \";B2)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "d3",
    "cell": "D3",
    "ref": "=CONCATENER(A3;\" \";B3)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "d4",
    "cell": "D4",
    "ref": "=CONCATENER(A4;\" \";B4)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "d5",
    "cell": "D5",
    "ref": "=CONCATENER(A5;\" \";B5)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "recopieD",
    "type": "recopie",
    "plage": "D2:D5",
    "points": 1
   },
   {
    "id": "e2",
    "cell": "E2",
    "ref": "=CONCATENER(\"Table \";C2)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "e3",
    "cell": "E3",
    "ref": "=CONCATENER(\"Table \";C3)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "e4",
    "cell": "E4",
    "ref": "=CONCATENER(\"Table \";C4)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   },
   {
    "id": "e5",
    "cell": "E5",
    "ref": "=CONCATENER(\"Table \";C5)",
    "mustUse": [
     "CONCATENER"
    ],
    "points": 1
   }
  ]
 },
 "calc-03-e1": {
  "titre": "Étiquettes de colis",
  "module": "calc-03",
  "grille": [
   [
    "Prénom",
    "Nom",
    "Ville",
    "Étiquette",
    "Poids (kg)"
   ],
   [
    "Léa",
    "Dubois",
    "Arlon",
    "",
    2.4
   ],
   [
    "Noah",
    "Lejeune",
    "Namur",
    "",
    7.8
   ],
   [
    "Emma",
    "Collin",
    "Liège",
    "",
    4.1
   ],
   [
    "Lucas",
    "Renard",
    "Mons",
    "",
    12.5
   ]
  ],
  "variables": [
   {
    "plage": "A2:A5",
    "liste": [
     "Léa",
     "Noah",
     "Emma",
     "Lucas",
     "Inès",
     "Hugo",
     "Zoé",
     "Adam",
     "Lina",
     "Jules"
    ],
    "unique": true
   },
   {
    "plage": "B2:B5",
    "liste": [
     "Dubois",
     "Lejeune",
     "Collin",
     "Renard",
     "Lambert",
     "Martin",
     "Simon",
     "Laurent",
     "Dupont",
     "Fontaine"
    ],
    "unique": true
   },
   {
    "plage": "C2:C5",
    "liste": [
     "Arlon",
     "Namur",
     "Liège",
     "Mons",
     "Bastogne",
     "Virton",
     "Charleroi",
     "Wavre"
    ]
   },
   {
    "plage": "E2:E3",
    "min": 0.5,
    "max": 4.9,
    "pas": 0.1
   },
   {
    "plage": "E4:E5",
    "min": 5.1,
    "max": 15,
    "pas": 0.1
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "d2",
    "cell": "D2",
    "ref": "=A2&\" \"&B2&\" - \"&C2",
    "points": 1
   },
   {
    "id": "d3",
    "cell": "D3",
    "ref": "=A3&\" \"&B3&\" - \"&C3",
    "points": 1
   },
   {
    "id": "d4",
    "cell": "D4",
    "ref": "=A4&\" \"&B4&\" - \"&C4",
    "points": 1
   },
   {
    "id": "d5",
    "cell": "D5",
    "ref": "=A5&\" \"&B5&\" - \"&C5",
    "points": 1
   },
   {
    "id": "recopie",
    "type": "recopie",
    "plage": "D2:D5",
    "points": 1
   },
   {
    "id": "lourds",
    "type": "format",
    "plage": "E2:E5",
    "attendu": {
     "mfc": {
      "condition": {
       "type": "nombre",
       "op": "superieur",
       "valeurs": [
        5
       ]
      },
      "couleur": "rouge"
     }
    },
    "points": 2
   }
  ]
 },
 "calc-03-e2": {
  "titre": "Les couleurs du bulletin",
  "module": "calc-03",
  "grille": [
   [
    "Élève",
    "Note /20",
    "Résultat"
   ],
   [
    "Alex",
    14,
    ""
   ],
   [
    "Bilal",
    8,
    ""
   ],
   [
    "Chloé",
    17.5,
    ""
   ],
   [
    "Dylan",
    9.5,
    ""
   ],
   [
    "Emma",
    10,
    ""
   ],
   [
    "Farid",
    16,
    ""
   ]
  ],
  "variables": [
   {
    "plage": "A2:A7",
    "liste": [
     "Alex",
     "Bilal",
     "Chloé",
     "Dylan",
     "Emma",
     "Farid",
     "Inès",
     "Jules",
     "Lina",
     "Maël",
     "Nora",
     "Oscar",
     "Sarah",
     "Tom",
     "Yasmine",
     "Zoé"
    ],
    "unique": true
   },
   {
    "plage": "B2:B3",
    "min": 3,
    "max": 9.5,
    "pas": 0.5
   },
   {
    "plage": "B4:B5",
    "min": 10,
    "max": 15.5,
    "pas": 0.5
   },
   {
    "plage": "B6:B7",
    "min": 16,
    "max": 20,
    "pas": 0.5
   }
  ],
  "origine": "A1",
  "taches": [
   {
    "id": "c2",
    "cell": "C2",
    "ref": "=SI(B2>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c3",
    "cell": "C3",
    "ref": "=SI(B3>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c4",
    "cell": "C4",
    "ref": "=SI(B4>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c5",
    "cell": "C5",
    "ref": "=SI(B5>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c6",
    "cell": "C6",
    "ref": "=SI(B6>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "c7",
    "cell": "C7",
    "ref": "=SI(B7>=10;\"Réussi\";\"Échec\")",
    "mustUse": [
     "SI"
    ],
    "points": 1
   },
   {
    "id": "rouge",
    "type": "format",
    "plage": "B2:B7",
    "attendu": {
     "mfc": {
      "condition": {
       "type": "nombre",
       "op": "inferieur",
       "valeurs": [
        10
       ]
      },
      "couleur": "rouge"
     }
    },
    "points": 1
   },
   {
    "id": "vert",
    "type": "format",
    "plage": "B2:B7",
    "attendu": {
     "mfc": {
      "condition": {
       "type": "nombre",
       "op": "superieurEgal",
       "valeurs": [
        16
       ]
      },
      "couleur": "vert"
     }
    },
    "points": 1
   },
   {
    "id": "echec",
    "type": "format",
    "plage": "C2:C7",
    "attendu": {
     "mfc": {
      "condition": {
       "type": "texte",
       "op": "contient",
       "valeurs": [
        "Échec"
       ]
      },
      "couleur": "rouge"
     }
    },
    "points": 1
   }
  ]
 }
};


// ===== Cartes.gs =====
/**
 * Cartes.gs — Catalogue des cartes à collectionner (boosters des exercices non sommatifs).
 *
 * Une carte = un morceau de matière : recto (nom, icône, rareté), verso (mini-théorie, exemple animé)
 * et un « défi de la carte » corrigé par le serveur. Réussir le défi rend la carte SHINY.
 *
 * Commun Tableur / Word : chaque série et chaque carte porte un champ app ("calc", "word" ou "commun").
 * Une série se débloque dès que l'élève a une activité dans son module (préfixe de l'identifiant
 * d'exercice : "calc-02-e1" → module "calc-02"). Le module listé dans MODULES_TOUJOURS_OUVERTS est ouvert d'office.
 * Chaque série a une carte légendaire, offerte (shiny) quand la série est complète.
 *
 * Exemple animé (facultatif) :
 *   - formule : { grille, cellule, formule }  → la formule est tapée puis le résultat s'affiche ;
 *   - mise en forme : { grille, plage, effet } (effet : gras, monetaire, bordures, fusion, largeur, centre,
 *     dieses, renvoi, exterieur, mfc) ; mise en page : { page } (paysage, centrer, entete, ajuster, marges, apercu).
 * Défi : { consigne, grille, taches (mêmes clés que les exercices), outils (barre de mise en forme), largeurs }.
 */

var MODULES_TOUJOURS_OUVERTS = ["calc-01"];

var SERIES_CARTES = [
  { id: "calc-formules", app: "calc", module: "calc-01", nom: "Premières formules", icone: "🧮", legendaire: "calc-visicalc" },
  { id: "calc-conditions", app: "calc", module: "calc-01", nom: "Conditions", icone: "🔀", legendaire: "calc-lotus" },
  { id: "calc-recopie", app: "calc", module: "calc-01", nom: "Recopie et références", icone: "📌", legendaire: "calc-excel85" },
  { id: "calc-forme", app: "calc", module: "calc-02", nom: "Mise en forme", icone: "🎨", legendaire: "calc-libreoffice" },
  { id: "calc-page", app: "calc", module: "calc-02", nom: "Mise en page", icone: "🖨️", legendaire: "calc-ods" },
  { id: "calc-texte", app: "calc", module: "calc-03", nom: "Texte et mise en forme conditionnelle", icone: "🔤", legendaire: "calc-million" },
];

function defiFormule_(consigne, grille, cell, ref, mustUse) {
  return { consigne: consigne, grille: grille, taches: [{ id: "defi", cell: cell, ref: ref, mustUse: mustUse || [], points: 1 }] };
}
function defiFormat_(consigne, grille, plage, attendu, largeurs) {
  return { consigne: consigne, grille: grille, outils: true, largeurs: largeurs || null, taches: [{ id: "defi", type: "format", plage: plage, attendu: attendu, points: 1 }] };
}
function defiAnnees_(consigne, l1, a1, l2, a2, l3) {
  return defiFormule_(consigne, [[l1, a1], [l2, a2], [l3, ""]], "B3", "=B2-B1", []);
}

var CARTES = [
  // ---------------------------------------------------------------- Premières formules
  { id: "calc-egal", app: "calc", serie: "calc-formules", rarete: "commune", nom: "Le signe =", icone: "🟰",
    theorie: "Une formule commence toujours par =. Sans lui, Calc affiche ce que tu tapes comme du texte, sans rien calculer.",
    exemple: { grille: [["Prix", 12], ["Port", 5], ["Total", ""]], cellule: "B3", formule: "=B1+B2" },
    defi: defiFormule_("En B3, calcule le total du prix et du port.", [["Prix", 18], ["Port", 4], ["Total", ""]], "B3", "=B1+B2") },
  { id: "calc-reference", app: "calc", serie: "calc-formules", rarete: "commune", nom: "Référence de cellule", icone: "📍",
    theorie: "B2 désigne la cellule de la colonne B, ligne 2. Écris la référence plutôt que le nombre : si la donnée change, le résultat suit.",
    exemple: { grille: [["Largeur", 8], ["Longueur", 15], ["Surface", ""]], cellule: "B3", formule: "=B1*B2" },
    defi: defiFormule_("En B3, calcule la surface (largeur × longueur) avec les références des cellules.", [["Largeur", 6], ["Longueur", 11], ["Surface", ""]], "B3", "=B1*B2") },
  { id: "calc-plage", app: "calc", serie: "calc-formules", rarete: "commune", nom: "La plage A1:A4", icone: "▭",
    theorie: "Le deux-points veut dire « de… jusqu'à… » : A1:A4 désigne les 4 cellules de A1 à A4. Le point-virgule sépare des cellules isolées : A1;A4.",
    exemple: { grille: [[10], [20], [30], [40], [""]], cellule: "A5", formule: "=SOMME(A1:A4)" },
    defi: defiFormule_("En A6, additionne toute la plage A1:A5 (deux-points).", [[7], [12], [9], [15], [4], [""]], "A6", "=SOMME(A1:A5)", ["SOMME"]) },
  { id: "calc-somme", app: "calc", serie: "calc-formules", rarete: "commune", nom: "SOMME", icone: "Σ",
    theorie: "=SOMME(B2:B5) additionne toutes les cellules de la plage. Plus sûr et plus court que =B2+B3+B4+B5.",
    exemple: { grille: [["Lundi", 120], ["Mardi", 95], ["Mercredi", 140], ["Total", ""]], cellule: "B4", formule: "=SOMME(B1:B3)" },
    defi: defiFormule_("En B5, calcule le total des ventes avec SOMME.", [["Lundi", 210], ["Mardi", 185], ["Mercredi", 240], ["Jeudi", 160], ["Total", ""]], "B5", "=SOMME(B1:B4)", ["SOMME"]) },
  { id: "calc-moyenne", app: "calc", serie: "calc-formules", rarete: "commune", nom: "MOYENNE", icone: "⚖️",
    theorie: "=MOYENNE(B2:B6) additionne les valeurs puis divise par leur nombre. Les cellules vides ne comptent pas.",
    exemple: { grille: [["Interro 1", 12], ["Interro 2", 15], ["Interro 3", 9], ["Moyenne", ""]], cellule: "B4", formule: "=MOYENNE(B1:B3)" },
    defi: defiFormule_("En B5, calcule la moyenne des quatre notes.", [["Note 1", 14], ["Note 2", 8], ["Note 3", 17], ["Note 4", 11], ["Moyenne", ""]], "B5", "=MOYENNE(B1:B4)", ["MOYENNE"]) },
  { id: "calc-minmax", app: "calc", serie: "calc-formules", rarete: "commune", nom: "MIN et MAX", icone: "↕️",
    theorie: "=MIN(plage) renvoie la plus petite valeur, =MAX(plage) la plus grande. Pratique pour un record ou un prix le plus bas.",
    exemple: { grille: [["Course 1", 14.2], ["Course 2", 13.8], ["Course 3", 14.5], ["Record", ""]], cellule: "B4", formule: "=MIN(B1:B3)" },
    defi: defiFormule_("En B5, affiche la température la plus haute de la semaine avec MAX.", [["Lundi", 18], ["Mardi", 23], ["Mercredi", 21], ["Jeudi", 16], ["Maximum", ""]], "B5", "=MAX(B1:B4)", ["MAX"]) },
  { id: "calc-operateurs", app: "calc", serie: "calc-formules", rarete: "commune", nom: "Les opérateurs + − * /", icone: "➗",
    theorie: "Calc multiplie avec * (pas x) et divise avec / (pas :). Les autres : + et −.",
    exemple: { grille: [["Prix", 4.5], ["Quantité", 6], ["Montant", ""]], cellule: "B3", formule: "=B1*B2" },
    defi: defiFormule_("En B4, calcule le montant à payer : prix × quantité, moins la remise.", [["Prix", 12], ["Quantité", 5], ["Remise", 7], ["À payer", ""]], "B4", "=B1*B2-B3") },
  { id: "calc-priorite", app: "calc", serie: "calc-formules", rarete: "peu-commune", nom: "Priorité des opérations", icone: "🥇",
    theorie: "Comme en maths : * et / passent avant + et −. Mets des parenthèses pour imposer l'ordre : =(B1+B2)/2.",
    exemple: { grille: [["Note 1", 12], ["Note 2", 16], ["Moyenne", ""]], cellule: "B3", formule: "=(B1+B2)/2" },
    defi: defiFormule_("En B3, calcule la moyenne des deux valeurs sans utiliser MOYENNE (pense aux parenthèses).", [["Valeur 1", 13], ["Valeur 2", 18], ["Moyenne", ""]], "B3", "=(B1+B2)/2") },
  { id: "calc-produit", app: "calc", serie: "calc-formules", rarete: "peu-commune", nom: "PRODUIT", icone: "✖️",
    theorie: "=PRODUIT(B1;B2) multiplie les valeurs, comme =B1*B2. Avec une plage, =PRODUIT(B1:B3) multiplie toutes les cellules.",
    exemple: { grille: [["Prix", 3.2], ["Quantité", 25], ["Total", ""]], cellule: "B3", formule: "=PRODUIT(B1;B2)" },
    defi: defiFormule_("En B3, calcule le total avec la fonction PRODUIT.", [["Prix unitaire", 2.75], ["Quantité", 40], ["Total", ""]], "B3", "=PRODUIT(B1;B2)", ["PRODUIT"]) },
  { id: "calc-div0", app: "calc", serie: "calc-formules", rarete: "rare", nom: "Piège : #DIV/0!", icone: "⚠️",
    theorie: "#DIV/0! apparaît quand on divise par une cellule vide ou égale à 0. Vérifie la cellule du diviseur, ou teste-la avec SI.",
    exemple: { grille: [["Total", 120], ["Personnes", ""], ["Par personne", ""]], cellule: "B3", formule: "=B1/B2" },
    defi: defiFormule_("En B3, calcule le prix par personne. Si B2 vaut 0, affiche 0 au lieu de l'erreur.", [["Total", 360], ["Personnes", 8], ["Par personne", ""]], "B3", "=SI(B2=0;0;B1/B2)", ["SI"]) },
  { id: "calc-nom", app: "calc", serie: "calc-formules", rarete: "rare", nom: "Piège : #NOM?", icone: "❓",
    theorie: "#NOM? veut dire que Calc ne connaît pas un mot de ta formule : fonction mal écrite (SOME au lieu de SOMME) ou texte oublié sans guillemets.",
    exemple: { grille: [[5], [8], [""]], cellule: "A3", formule: "=SOME(A1:A2)" },
    defi: defiFormule_("Un élève a écrit =SOME(B1:B4) en B5. Écris la bonne formule.", [["Article 1", 15], ["Article 2", 22], ["Article 3", 9], ["Article 4", 31], ["Total", ""]], "B5", "=SOMME(B1:B4)", ["SOMME"]) },
  { id: "calc-visicalc", app: "calc", serie: "calc-formules", rarete: "legendaire", nom: "Le tout premier tableur, 1979", icone: "💾",
    theorie: "Le tout premier tableur pour ordinateur personnel est créé en 1979 par deux étudiants américains. Beaucoup de gens achetaient un ordinateur juste pour pouvoir l'utiliser !",
    defi: defiAnnees_("En B3, calcule l'âge du tout premier tableur cette année.", "Premier tableur", 1979, "Cette année", 2026, "Âge") },

  // ---------------------------------------------------------------- Conditions
  { id: "calc-si", app: "calc", serie: "calc-conditions", rarete: "commune", nom: "La fonction SI", icone: "🔀",
    theorie: "=SI(test;valeur si vrai;valeur si faux). Exemple : =SI(B1>=10;\"Réussi\";\"Échec\").",
    exemple: { grille: [["Note", 13], ["Résultat", ""]], cellule: "B2", formule: "=SI(B1>=10;\"Réussi\";\"Échec\")" },
    defi: defiFormule_("En B2, affiche « Réussi » si la note est d'au moins 10, sinon « Échec ».", [["Note", 8], ["Résultat", ""]], "B2", "=SI(B1>=10;\"Réussi\";\"Échec\")", ["SI"]) },
  { id: "calc-comparaisons", app: "calc", serie: "calc-conditions", rarete: "commune", nom: "Comparer : < > <= >= <>", icone: "🔍",
    theorie: "<= veut dire « inférieur ou égal », >= « supérieur ou égal » et <> « différent de ». Attention : >= s'écrit dans cet ordre.",
    exemple: { grille: [["Stock", 3], ["Seuil", 10], ["Action", ""]], cellule: "B3", formule: "=SI(B1<B2;\"Commander\";\"OK\")" },
    defi: defiFormule_("En B3, affiche « Différent » si B1 et B2 sont différents, sinon « Égal ».", [["Code saisi", 4512], ["Code attendu", 4521], ["Contrôle", ""]], "B3", "=SI(B1<>B2;\"Différent\";\"Égal\")", ["SI"]) },
  { id: "calc-guillemets", app: "calc", serie: "calc-conditions", rarete: "peu-commune", nom: "Le texte entre guillemets", icone: "💬",
    theorie: "Dans une formule, un texte s'écrit entre guillemets droits : \"OK\". Un nombre ou une référence, jamais : 100, B1.",
    exemple: { grille: [["Prix", 140], ["Avis", ""]], cellule: "B2", formule: "=SI(B1>100;\"Cher\";\"OK\")" },
    defi: defiFormule_("En B2, affiche « Cher » si le prix dépasse 100, sinon « OK ».", [["Prix", 85], ["Avis", ""]], "B2", "=SI(B1>100;\"Cher\";\"OK\")", ["SI"]) },
  { id: "calc-nbsi", app: "calc", serie: "calc-conditions", rarete: "peu-commune", nom: "NB.SI", icone: "🔢",
    theorie: "=NB.SI(plage;critère) compte les cellules qui respectent le critère : =NB.SI(B1:B6;\">=10\") ou =NB.SI(C1:C6;\"Commander\").",
    exemple: { grille: [[12], [7], [15], [9], [""]], cellule: "A5", formule: "=NB.SI(A1:A4;\">=10\")" },
    defi: defiFormule_("En B7, compte combien de notes valent au moins 10 avec NB.SI.", [["Élève 1", 12], ["Élève 2", 7], ["Élève 3", 15], ["Élève 4", 10], ["Élève 5", 6], ["Élève 6", 14], ["Réussites", ""]], "B7", "=NB.SI(B1:B6;\">=10\")", ["NB.SI"]) },
  { id: "calc-si-calcul", app: "calc", serie: "calc-conditions", rarete: "rare", nom: "SI qui calcule", icone: "🧠",
    theorie: "SI ne renvoie pas que du texte : il peut renvoyer un calcul. =SI(B1>=500;B1*0,1;0) donne 10 % de remise à partir de 500 €.",
    exemple: { grille: [["Montant", 640], ["Remise", ""]], cellule: "B2", formule: "=SI(B1>=500;B1*0,1;0)" },
    defi: defiFormule_("En B2, la prime vaut 5 % des ventes si elles atteignent 1000 €, sinon 0.", [["Ventes", 1250], ["Prime", ""]], "B2", "=SI(B1>=1000;B1*0,05;0)", ["SI"]) },
  { id: "calc-si-imbrique", app: "calc", serie: "calc-conditions", rarete: "epique", nom: "SI imbriqué", icone: "🪆",
    theorie: "Un SI dans un SI pour trois cas : =SI(B1>=16;\"Très bien\";SI(B1>=10;\"Réussi\";\"Échec\")). Teste du plus grand au plus petit.",
    exemple: { grille: [["Note", 17], ["Mention", ""]], cellule: "B2", formule: "=SI(B1>=16;\"Très bien\";SI(B1>=10;\"Réussi\";\"Échec\"))" },
    defi: defiFormule_("En B2 : « Très bien » à partir de 16, « Réussi » à partir de 10, sinon « Échec ».", [["Note", 12], ["Mention", ""]], "B2", "=SI(B1>=16;\"Très bien\";SI(B1>=10;\"Réussi\";\"Échec\"))", ["SI"]) },
  { id: "calc-lotus", app: "calc", serie: "calc-conditions", rarete: "legendaire", nom: "Le roi des années 80, 1983", icone: "🌸",
    theorie: "En janvier 1983 sort le tableur qui va régner sur les ordinateurs de bureau pendant toutes les années 1980 : il ajoute des graphiques et une petite base de données au calcul.",
    defi: defiAnnees_("En B3, calcule combien d'années séparent le premier tableur du roi des années 80.", "Premier tableur", 1979, "Roi des années 80", 1983, "Écart (années)") },

  // ---------------------------------------------------------------- Recopie et références
  { id: "calc-poignee", app: "calc", serie: "calc-recopie", rarete: "commune", nom: "La poignée de recopie", icone: "➕",
    theorie: "Le petit carré en bas à droite de la cellule : tire-le pour recopier la formule. Un double-clic dessus descend jusqu'au bout du tableau.",
    exemple: { grille: [[3, 4, ""], [5, 2, ""], [6, 7, ""]], cellule: "C1", formule: "=A1*B1" },
    defi: { consigne: "En C1, calcule A1 × B1, puis recopie la formule jusqu'en C3.", grille: [[3, 12, ""], [5, 8, ""], [2, 25, ""]],
      taches: [{ id: "c1", cell: "C1", ref: "=A1*B1", points: 1 }, { id: "c2", cell: "C2", ref: "=A2*B2", points: 1 }, { id: "c3", cell: "C3", ref: "=A3*B3", points: 1 }] } },
  { id: "calc-relative", app: "calc", serie: "calc-recopie", rarete: "commune", nom: "Référence relative", icone: "↘️",
    theorie: "Recopiée d'une ligne vers le bas, =A1 devient =A2 : la référence se décale avec la formule. C'est ce qui rend la recopie si pratique.",
    exemple: { grille: [[10, ""], [20, ""], [30, ""]], cellule: "B1", formule: "=A1*2" },
    defi: { consigne: "En B2, calcule le double de A2, puis recopie jusqu'en B4.", grille: [["Valeur", "Double"], [14, ""], [27, ""], [8, ""]],
      taches: [{ id: "b2", cell: "B2", ref: "=A2*2", points: 1 }, { id: "b3", cell: "B3", ref: "=A3*2", points: 1 }, { id: "b4", cell: "B4", ref: "=A4*2", points: 1 }] } },
  { id: "calc-pourcentage", app: "calc", serie: "calc-recopie", rarete: "commune", nom: "Les pourcentages", icone: "％",
    theorie: "20 % = 0,2. Pour calculer 20 % d'un prix : =prix*taux. Le format pourcentage ne change que l'affichage, pas la valeur.",
    exemple: { grille: [["Prix", 80], ["Remise", 0.2], ["Montant remise", ""]], cellule: "B3", formule: "=B1*B2" },
    defi: defiFormule_("En B3, calcule le montant de la remise (prix × taux).", [["Prix", 145], ["Taux de remise", 0.15], ["Remise", ""]], "B3", "=B1*B2") },
  { id: "calc-absolue", app: "calc", serie: "calc-recopie", rarete: "peu-commune", nom: "Référence absolue $A$1", icone: "📌",
    theorie: "Le $ fige la référence : recopiée, $E$1 reste $E$1. Indispensable pour un taux ou un prix écrit dans une seule cellule.",
    exemple: { grille: [[100, "", "", "", 0.21], [250, "", "", "", ""]], cellule: "B1", formule: "=A1*$E$1" },
    defi: { consigne: "En B2, calcule la TVA (A2 × taux en E1), puis recopie jusqu'en B4 : le taux doit rester figé.", grille: [["Prix HT", "TVA", "", "Taux", 0.21], [120, ""], [80, ""], [45, ""]],
      taches: [{ id: "b2", cell: "B2", ref: "=A2*$E$1", points: 1 }, { id: "b3", cell: "B3", ref: "=A3*$E$1", points: 1 }, { id: "b4", cell: "B4", ref: "=A4*$E$1", points: 1 }] } },
  { id: "calc-f4", app: "calc", serie: "calc-recopie", rarete: "peu-commune", nom: "La touche F4", icone: "⌨️",
    theorie: "Pendant que tu tapes une référence, appuie sur F4 : Calc ajoute les $ pour toi. Appuie encore pour changer ($E1, E$1, E1).",
    exemple: { grille: [[50, "", "", 1.21], [70, "", "", ""]], cellule: "B1", formule: "=A1*$D$1" },
    defi: { consigne: "En B2, calcule le prix TTC (A2 × coefficient en D1, figé avec F4), puis recopie jusqu'en B3.", grille: [["Prix HT", "Prix TTC", "Coefficient", 1.21], [40, ""], [65, ""]],
      taches: [{ id: "b2", cell: "B2", ref: "=A2*$D$1", points: 1 }, { id: "b3", cell: "B3", ref: "=A3*$D$1", points: 1 }] } },
  { id: "calc-parametre", app: "calc", serie: "calc-recopie", rarete: "rare", nom: "Une cellule paramètre", icone: "🎛️",
    theorie: "Écris les taux, prix et seuils dans une cellule à part, puis fais-y référence. Changer cette seule cellule met tout le tableau à jour.",
    exemple: { grille: [["Prix HT", 200], ["TVA", 0.21], ["Prix TTC", ""]], cellule: "B3", formule: "=B1*(1+B2)" },
    defi: defiFormule_("En B3, calcule le prix TTC à partir du prix HT et du taux de TVA en B2 (aucun nombre dans la formule).", [["Prix HT", 350], ["Taux de TVA", 0.21], ["Prix TTC", ""]], "B3", "=B1*(1+B2)") },
  { id: "calc-decale", app: "calc", serie: "calc-recopie", rarete: "rare", nom: "Piège : la plage qui glisse", icone: "🛝",
    theorie: "Recopiée vers le bas, =B2/B6 devient =B3/B7 : le diviseur glisse et le résultat est faux. Fige le total : =B2/$B$6.",
    exemple: { grille: [["Part A", 30, ""], ["Part B", 70, ""], ["Total", 100, ""]], cellule: "C1", formule: "=B1/$B$3" },
    defi: { consigne: "En C1, calcule la part de A dans le total (B4, figé), puis recopie jusqu'en C3.", grille: [["Pommes", 45, ""], ["Poires", 30, ""], ["Prunes", 25, ""], ["Total", 100, ""]],
      taches: [{ id: "c1", cell: "C1", ref: "=B1/$B$4", points: 1 }, { id: "c2", cell: "C2", ref: "=B2/$B$4", points: 1 }, { id: "c3", cell: "C3", ref: "=B3/$B$4", points: 1 }] } },
  { id: "calc-excel85", app: "calc", serie: "calc-recopie", rarete: "legendaire", nom: "Le tableur d'aujourd'hui, 1985", icone: "📗",
    theorie: "Le tableur le plus utilisé au monde aujourd'hui est né en 1985… et sa toute première version ne fonctionnait pas sur PC ! Il n'y est arrivé qu'en 1987.",
    defi: defiAnnees_("En B3, calcule l'âge du tableur d'aujourd'hui cette année.", "Sa première version", 1985, "Cette année", 2026, "Âge") },

  // ---------------------------------------------------------------- Mise en forme
  { id: "calc-gras", app: "calc", serie: "calc-forme", rarete: "commune", nom: "Gras, italique, souligné", icone: "🅱️",
    theorie: "Sélectionne les cellules puis Ctrl+B (gras), Ctrl+I (italique), Ctrl+U (souligné). Le gras sert surtout aux titres et en-têtes.",
    exemple: { grille: [["Article", "Prix", "Stock"], ["Stylo", 1.2, 40]], plage: "A1:C1", effet: "gras" },
    defi: defiFormat_("Mets les en-têtes A1:C1 en gras.", [["Article", "Prix", "Stock"], ["Stylo", 1.2, 40], ["Cahier", 2.5, 18]], "A1:C1", { gras: true }) },
  { id: "calc-centre", app: "calc", serie: "calc-forme", rarete: "commune", nom: "Centrer le contenu", icone: "↔️",
    theorie: "Les boutons d'alignement placent le contenu à gauche, au centre ou à droite de la cellule. Les en-têtes sont souvent centrés.",
    exemple: { grille: [["Nom", "Note"], ["Camille", 14]], plage: "A1:B1", effet: "centre" },
    defi: defiFormat_("Centre les en-têtes A1:C1.", [["Jour", "Visiteurs", "Recette"], ["Lundi", 120, 960]], "A1:C1", { alignement: "centre" }) },
  { id: "calc-monetaire", app: "calc", serie: "calc-forme", rarete: "commune", nom: "Format monétaire", icone: "💶",
    theorie: "Le format monétaire affiche 12,5 en 12,50 € sans changer la valeur. Ne tape jamais le symbole € toi-même dans la cellule.",
    exemple: { grille: [["Prix", 12.5], ["Port", 4]], plage: "B1:B2", effet: "monetaire" },
    defi: defiFormat_("Applique le format monétaire aux prix B2:B4.", [["Article", "Prix"], ["Clé USB", 12.9], ["Souris", 18.5], ["Câble", 6]], "B2:B4", { format: "monetaire" }) },
  { id: "calc-bordures", app: "calc", serie: "calc-forme", rarete: "commune", nom: "Toutes les bordures", icone: "▦",
    theorie: "Par défaut, la grille grise ne s'imprime pas. Pour un vrai tableau, sélectionne-le et choisis « Toutes les bordures ».",
    exemple: { grille: [["Article", "Prix"], ["Stylo", 1.2], ["Cahier", 2.5]], plage: "A1:B3", effet: "bordures" },
    defi: defiFormat_("Mets toutes les bordures sur le tableau A1:C4.", [["Article", "Prix", "Stock"], ["Stylo", 1.2, 40], ["Cahier", 2.5, 18], ["Gomme", 0.8, 55]], "A1:C4", { bordures: "toutes" }) },
  { id: "calc-largeur", app: "calc", serie: "calc-forme", rarete: "commune", nom: "Largeur de colonne", icone: "📏",
    theorie: "Tire la limite entre deux lettres de colonnes pour élargir. Double-clic sur cette limite : la colonne s'ajuste au texte le plus long.",
    exemple: { grille: [["Tapis de souris ergonomique"], ["Stylo"]], plage: "A1:A2", effet: "largeur" },
    defi: defiFormat_("Élargis la colonne A pour lire chaque article en entier.", [["Article"], ["Tapis de souris ergonomique"], ["Casque audio sans fil"]], "A1:A3", { largeurMin: 150 }, { A: 70 }) },
  { id: "calc-fusion", app: "calc", serie: "calc-forme", rarete: "peu-commune", nom: "Fusionner et centrer", icone: "🔗",
    theorie: "Fusionner A1:D1 en fait une seule grande cellule, idéale pour un titre au-dessus du tableau. À éviter dans les données.",
    exemple: { grille: [["Facture", "", ""], ["Article", "Prix", "Total"]], plage: "A1:C1", effet: "fusion" },
    defi: defiFormat_("Fusionne et centre le titre sur A1:C1.", [["Inventaire du local", "", ""], ["Article", "Quantité", "État"], ["Chaises", 24, "Bon"]], "A1:C1", { fusion: true }) },
  { id: "calc-renvoi", app: "calc", serie: "calc-forme", rarete: "peu-commune", nom: "Renvoi à la ligne", icone: "↩️",
    theorie: "Le renvoi à la ligne automatique écrit un long texte sur plusieurs lignes dans la même cellule, au lieu de déborder sur la voisine.",
    exemple: { grille: [["Remarque : livraison prévue la semaine prochaine"]], plage: "A1", effet: "renvoi" },
    defi: defiFormat_("Active le renvoi à la ligne automatique en A2.", [["Remarque"], ["Le matériel doit être rangé dans l'armoire du fond avant vendredi."]], "A2", { renvoi: true }) },
  { id: "calc-dieses", app: "calc", serie: "calc-forme", rarete: "rare", nom: "Piège : ###", icone: "#️⃣",
    theorie: "Des ### dans une cellule ? Le nombre est trop large pour la colonne. Rien n'est perdu : élargis la colonne.",
    exemple: { grille: [[1234567.89]], plage: "A1", effet: "dieses" },
    defi: defiFormat_("La colonne B affiche ### : élargis-la pour lire les montants.", [["Poste", "Montant"], ["Bâtiment", 1250000.75], ["Matériel", 987654.3]], "B1:B3", { largeurMin: 110 }, { B: 45 }) },
  { id: "calc-exterieur", app: "calc", serie: "calc-forme", rarete: "epique", nom: "Bordure extérieure épaisse", icone: "🔲",
    theorie: "Un tableau soigné : toutes les bordures fines à l'intérieur, et un contour épais autour. Fais d'abord les fines, puis le contour.",
    exemple: { grille: [["Jour", "Recette"], ["Lundi", 960], ["Mardi", 1120]], plage: "A1:B3", effet: "exterieur" },
    defi: defiFormat_("Sur A1:C3 : toutes les bordures, et une bordure extérieure épaisse.", [["Jour", "Visiteurs", "Recette"], ["Samedi", 310, 2480], ["Dimanche", 275, 2200]], "A1:C3", { bordures: "toutes", exterieurEpais: true }) },
  { id: "calc-libreoffice", app: "calc", serie: "calc-forme", rarete: "legendaire", nom: "La suite libre, 2002 puis 2010", icone: "🕊️",
    theorie: "En 2002 sort une suite bureautique gratuite et libre, avec son propre tableur. En 2010, ses développeurs créent une nouvelle suite indépendante, toujours gratuite et libre.",
    defi: defiAnnees_("En B3, calcule combien d'années séparent les deux suites libres.", "Première suite libre", 2002, "Nouvelle suite libre", 2010, "Écart (années)") },

  // ---------------------------------------------------------------- Mise en page
  { id: "calc-paysage", app: "calc", serie: "calc-page", rarete: "commune", nom: "Orientation paysage", icone: "🖼️",
    theorie: "Un tableau large tient mieux sur une page couchée. Format › Page… › onglet Page › Orientation : Paysage.",
    exemple: { page: "paysage" },
    defi: defiFormat_("Mets la page en orientation paysage (Format › Page…).", [["Mois", "Janv.", "Févr.", "Mars", "Avril", "Mai", "Juin"], ["Ventes", 120, 135, 150, 142, 160, 171]], "A1:G2", { page: { orientation: "paysage" } }) },
  { id: "calc-marges", app: "calc", serie: "calc-page", rarete: "commune", nom: "Les marges", icone: "📐",
    theorie: "Les marges sont les bords blancs de la feuille. Les réduire laisse plus de place au tableau, mais garde au moins 1 cm.",
    exemple: { page: "marges" },
    defi: defiFormat_("Règle toutes les marges à 1,5 cm au maximum (Format › Page…).", [["Article", "Prix"], ["Stylo", 1.2]], "A1:B2", { page: { margesMax: 1.5 } }) },
  { id: "calc-apercu", app: "calc", serie: "calc-page", rarete: "commune", nom: "L'aperçu avant impression", icone: "👁️",
    theorie: "Avant d'imprimer, regarde toujours l'aperçu : tu vois les pages telles qu'elles sortiront, et tu évites de gaspiller du papier.",
    exemple: { page: "apercu" },
    defi: defiFormat_("Mets la page en paysage et centre le tableau horizontalement, puis vérifie avec l'aperçu.", [["Classe", "Garçons", "Filles", "Total"], ["3TID", 12, 9, 21]], "A1:D2", { page: { orientation: "paysage", centrerH: true } }) },
  { id: "calc-centrer-page", app: "calc", serie: "calc-page", rarete: "peu-commune", nom: "Centrer sur la page", icone: "🎯",
    theorie: "Un petit tableau collé en haut à gauche fait vide. Format › Page… › Centrer horizontalement le place au milieu de la feuille.",
    exemple: { page: "centrer" },
    defi: defiFormat_("Centre le tableau horizontalement sur la page.", [["Nom", "Note"], ["Camille", 14], ["Léa", 16]], "A1:B3", { page: { centrerH: true } }) },
  { id: "calc-entete", app: "calc", serie: "calc-page", rarete: "peu-commune", nom: "En-tête et pied de page", icone: "📰",
    theorie: "L'en-tête et le pied de page se répètent sur chaque page imprimée : titre, nom, date, numéro de page.",
    exemple: { page: "entete" },
    defi: defiFormat_("Active un en-tête et un pied de page (Format › Page…).", [["Article", "Prix"], ["Stylo", 1.2]], "A1:B2", { page: { enTete: true, piedPage: true } }) },
  { id: "calc-ajuster", app: "calc", serie: "calc-page", rarete: "rare", nom: "Ajuster à la largeur", icone: "🗜️",
    theorie: "Une colonne qui part seule sur une 2e page ? Demande à Calc d'ajuster l'impression à la largeur d'une page.",
    exemple: { page: "ajuster" },
    defi: defiFormat_("Ajuste l'impression pour que le tableau tienne sur la largeur d'une page.", [["Élève", "Math", "Français", "Néerlandais", "Sciences", "Histoire", "Géographie", "Informatique", "Moyenne"], ["Camille", 14, 12, 15, 13, 16, 11, 18, 14.1]], "A1:I2", { page: { ajusterLargeur: true } }) },
  { id: "calc-ods", app: "calc", serie: "calc-page", rarete: "legendaire", nom: "Le format .ods, 2005", icone: "📂",
    theorie: "OpenDocument (.ods pour un classeur) est un format ouvert, standardisé en 2005 : n'importe quel logiciel peut le lire, sans dépendre d'une marque.",
    defi: defiAnnees_("En B3, calcule depuis combien d'années le format OpenDocument est un standard.", "Standard OpenDocument", 2005, "Cette année", 2026, "Années") },

  // ---------------------------------------------------------------- Texte et mise en forme conditionnelle
  { id: "calc-concat", app: "calc", serie: "calc-texte", rarete: "commune", nom: "Concaténer avec &", icone: "🔗",
    theorie: "Le & colle des textes : =A2&\" \"&B2 donne « Camille Dupont ». N'oublie pas l'espace entre guillemets.",
    exemple: { grille: [["Camille", "Dupont", ""]], cellule: "C1", formule: "=A1&\" \"&B1" },
    defi: defiFormule_("En C2, affiche le prénom et le nom séparés par un espace.", [["Prénom", "Nom", "Nom complet"], ["Léa", "Martin", ""]], "C2", "=A2&\" \"&B2") },
  { id: "calc-espace", app: "calc", serie: "calc-texte", rarete: "peu-commune", nom: "Texte fixe entre guillemets", icone: "✂️",
    theorie: "Tout ce qui est entre guillemets s'affiche tel quel : espaces, parenthèses, tirets. =B2&\" (\"&A2&\")\" donne « Arlon (6700) ».",
    exemple: { grille: [[6700, "Arlon", ""]], cellule: "C1", formule: "=B1&\" (\"&A1&\")\"" },
    defi: defiFormule_("En C2, affiche la ville suivie du code postal entre parenthèses, par exemple « Arlon (6700) ».", [["Code postal", "Ville", "Adresse"], [6600, "Bastogne", ""]], "C2", "=B2&\" (\"&A2&\")\"") },
  { id: "calc-texte-nombre", app: "calc", serie: "calc-texte", rarete: "rare", nom: "Un nombre dans une phrase", icone: "🧾",
    theorie: "On peut coller un nombre ou un résultat à un texte : =\"Total : \"&B4. Le nombre suit automatiquement les changements.",
    exemple: { grille: [["Total", 85], [""]], cellule: "A2", formule: "=\"Total : \"&B1" },
    defi: defiFormule_("En A4, écris la phrase « Inscrits : » suivie du nombre en B3.", [["Classe A", 21], ["Classe B", 19], ["Total", 40], [""]], "A4", "=\"Inscrits : \"&B3") },
  { id: "calc-mfc", app: "calc", serie: "calc-texte", rarete: "commune", nom: "Mise en forme conditionnelle", icone: "🚦",
    theorie: "Format › Conditionnelle : la cellule change de couleur toute seule selon sa valeur. Si la valeur change, la couleur suit.",
    exemple: { grille: [[12], [7], [15]], plage: "A1:A3", effet: "mfc" },
    defi: defiFormat_("Sur B2:B5, mets en évidence (couleur au choix) les valeurs supérieures à 10.", [["Élève", "Note"], ["Camille", 12], ["Léa", 8], ["Noah", 15], ["Lucas", 10]], "B2:B5", { mfc: { condition: { type: "nombre", op: "superieur", valeurs: [10] }, couleur: "any" } }) },
  { id: "calc-mfc-seuil", app: "calc", serie: "calc-texte", rarete: "peu-commune", nom: "MFC : sous un seuil", icone: "🔻",
    theorie: "Pour repérer ce qui ne va pas, colore en rouge ce qui est inférieur au seuil : stock trop bas, note en échec.",
    exemple: { grille: [[42], [3], [18]], plage: "A1:A3", effet: "mfc" },
    defi: defiFormat_("Sur B2:B5, colore en rouge les stocks inférieurs à 10.", [["Article", "Stock"], ["Clés USB", 42], ["Souris", 6], ["Claviers", 12], ["Câbles", 3]], "B2:B5", { mfc: { condition: { type: "nombre", op: "inferieur", valeurs: [10] }, couleur: "rouge" } }) },
  { id: "calc-mfc-entre", app: "calc", serie: "calc-texte", rarete: "epique", nom: "MFC : entre deux valeurs", icone: "🎚️",
    theorie: "La condition « comprise entre » colore les valeurs d'un intervalle, bornes comprises : par exemple les notes de 10 à 13.",
    exemple: { grille: [[9], [11], [16]], plage: "A1:A3", effet: "mfc" },
    defi: defiFormat_("Sur B2:B6, mets en évidence (couleur au choix) les notes comprises entre 10 et 13.", [["Élève", "Note"], ["Camille", 12], ["Léa", 8], ["Noah", 15], ["Lucas", 10], ["Emma", 13]], "B2:B6", { mfc: { condition: { type: "nombre", op: "entre", valeurs: [10, 13] }, couleur: "any" } }) },
  { id: "calc-million", app: "calc", serie: "calc-texte", rarete: "legendaire", nom: "1 048 576 lignes", icone: "🗻",
    theorie: "Depuis 2007, une feuille des grands tableurs compte 1 048 576 lignes et 16 384 colonnes. Les tableurs libres offrent aujourd'hui la même taille.",
    defi: defiFormule_("En B3, calcule le nombre de cellules d'une feuille (lignes × colonnes).", [["Lignes", 1048576], ["Colonnes", 16384], ["Cellules", ""]], "B3", "=B1*B2") },
];

// ============================================================================ Module HTML et CSS (app "web")
// Album propre au module : ses boosters viennent des exercices web-… et ne contiennent que ces cartes.
// Défi : { consigne, projet (fichiers de départ), medias, taches (WebEngine, avec leur consigne) } ; corrigé par le serveur.
// Aucune réponse de formatif ici (fichier public) ; aucun nom réel de logiciel ou de marque.
MODULES_TOUJOURS_OUVERTS.push("web-01");
SERIES_CARTES.push(
  { id: "web-fichiers", app: "web", module: "web-01", nom: "Le web et les fichiers", icone: "🌐", legendaire: "web-premier-site" },
  { id: "web-balises", app: "web", module: "web-02", nom: "Les balises HTML", icone: "🏷️", legendaire: "web-18-balises" },
  { id: "web-blocs", app: "web", module: "web-04", nom: "Tableaux et blocs", icone: "📦", legendaire: "web-sites-tableaux" },
  { id: "web-css", app: "web", module: "web-06", nom: "Le CSS", icone: "🎨", legendaire: "web-css-1996" }
);

function pageWeb_(titre, corps, css) {
  return "<!DOCTYPE html>\n<html lang=\"fr\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>" + titre + "</title>\n" +
    (css ? "  <link rel=\"stylesheet\" href=\"style.css\">\n" : "") + "</head>\n<body>\n" + corps + "\n</body>\n</html>\n";
}
function defiWeb_(consigne, projet, taches, medias) {
  return { consigne: consigne, projet: projet, medias: medias || null, taches: taches.map(function (t, i) { t.id = t.id || "d" + (i + 1); t.points = t.points || 1; return t; }) };
}
var LIVRE_SVG_ = { "images/livre.svg": "modules/html-css/contenu/medias/livre.svg" };

CARTES.push(
  // ---------------------------------------------------------------- Le web et les fichiers
  { id: "web-requete", app: "web", serie: "web-fichiers", rarete: "commune", nom: "Requête et réponse", icone: "📨",
    theorie: "Quand tu tapes une adresse, ton navigateur envoie une requête au serveur. Le serveur répond en renvoyant le fichier demandé (une page .html), que le navigateur affiche.",
    exemple: { html: "<h1>Réponse du serveur</h1>\n<p>Voici la page demandée : contact.html</p>" },
    defi: defiWeb_("Un visiteur demande la page contact.html, mais elle n'existe pas encore : crée le fichier contact.html à côté de index.html.",
      { "index.html": pageWeb_("Accueil", "  <h1>Club photo</h1>") },
      [{ type: "fichier", chemin: "contact.html", consigne: "Le fichier contact.html existe." }]) },
  { id: "web-url", app: "web", serie: "web-fichiers", rarete: "commune", nom: "L'adresse (URL)", icone: "🔗",
    theorie: "Une adresse web se lit en morceaux : https:// (le protocole), www.ecole.be (le nom du serveur), puis /pages/agenda.html (le chemin du fichier sur le serveur).",
    exemple: { html: "<p><strong>https://</strong> www.ecole.be <em>/pages/agenda.html</em></p>\n<p>protocole · serveur · chemin</p>" },
    defi: defiWeb_("Dans index.html, fais pointer le lien « Agenda » vers le fichier agenda.html.",
      { "index.html": pageWeb_("Accueil", "  <h1>Club photo</h1>\n  <a href=\"\">Agenda</a>"), "agenda.html": pageWeb_("Agenda", "  <h1>Agenda</h1>") },
      [{ type: "chemin", libelle: "lien Agenda", selecteur: "a", attribut: "href", vers: "agenda.html", consigne: "Le lien mène bien à agenda.html." }]) },
  { id: "web-dossiers", app: "web", serie: "web-fichiers", rarete: "commune", nom: "Dossiers et fichiers", icone: "📁",
    theorie: "Un site bien rangé sépare ses fichiers dans des dossiers : les pages dans pages/, les images dans images/, le style dans css/. Les noms : sans espace, sans accent, en minuscules.",
    exemple: { html: "<pre>mon-site/\n├── index.html\n├── css/style.css\n├── images/logo.svg\n└── pages/agenda.html</pre>" },
    defi: defiWeb_("Range le site : crée un dossier pages contenant un fichier infos.html.",
      { "index.html": pageWeb_("Accueil", "  <h1>Club photo</h1>") },
      [{ type: "fichier", chemin: "pages/", consigne: "Le dossier pages existe." }, { type: "fichier", chemin: "pages/infos.html", consigne: "Le fichier infos.html est dans le dossier pages." }]) },
  { id: "web-index", app: "web", serie: "web-fichiers", rarete: "peu-commune", nom: "index.html, l'accueil", icone: "🏠",
    theorie: "Quand on demande un dossier sans nommer de fichier, le serveur renvoie index.html. C'est pour ça que la page d'accueil d'un site s'appelle toujours index.html.",
    exemple: { html: "<p>www.ecole.be/ → renvoie <strong>index.html</strong></p>" },
    defi: defiWeb_("Ce site n'a pas de page d'accueil : crée le fichier index.html.",
      { "accueil.html": pageWeb_("Accueil", "  <h1>Club photo</h1>") },
      [{ type: "fichier", chemin: "index.html", consigne: "Le site a une page index.html." }]) },
  { id: "web-extensions", app: "web", serie: "web-fichiers", rarete: "peu-commune", nom: ".html et .css", icone: "🧩",
    theorie: "L'extension dit ce que contient le fichier : .html pour le contenu et la structure de la page, .css pour son apparence (couleurs, tailles, bordures).",
    exemple: { html: "<h1>Contenu (HTML)</h1>", css: "h1 { color: #2563eb; }" },
    defi: defiWeb_("Prépare l'apparence du site : crée la feuille de style style.css à côté de index.html.",
      { "index.html": pageWeb_("Accueil", "  <h1>Club photo</h1>") },
      [{ type: "fichier", chemin: "style.css", consigne: "Le fichier style.css existe." }]) },
  { id: "web-relatif", app: "web", serie: "web-fichiers", rarete: "rare", nom: "Chemin relatif", icone: "🧭",
    theorie: "Un chemin relatif part du fichier où l'on se trouve. « ../ » remonte d'un dossier : depuis pages/agenda.html, l'accueil s'écrit ../index.html.",
    exemple: { html: "<p>Depuis <code>pages/agenda.html</code> :</p>\n<p><code>../index.html</code> → remonte, puis index.html</p>" },
    defi: defiWeb_("Dans pages/agenda.html, fais pointer le lien « Retour » vers la page d'accueil index.html (attention au dossier).",
      { "index.html": pageWeb_("Accueil", "  <h1>Club photo</h1>"), "pages/agenda.html": pageWeb_("Agenda", "  <h1>Agenda</h1>\n  <a href=\"index.html\">Retour</a>") },
      [{ type: "chemin", page: "pages/agenda.html", libelle: "lien Retour", selecteur: "a", attribut: "href", vers: "index.html", consigne: "Depuis pages/agenda.html, le lien « Retour » mène à l'accueil." }]) },
  { id: "web-premier-site", app: "web", serie: "web-fichiers", rarete: "legendaire", nom: "Le premier site (1991)", icone: "🌍",
    theorie: "Le tout premier site web a été mis en ligne en 1991 par un chercheur d'un laboratoire européen de physique. Il expliquait… comment fonctionne le web !",
    defi: defiWeb_("Rends hommage au premier site : dans index.html, ajoute un titre <h1> qui dit exactement « Bienvenue sur le Web ».",
      { "index.html": pageWeb_("1991", "") },
      [{ type: "texte", libelle: "titre <h1>", selecteur: "h1", egal: "Bienvenue sur le Web", consigne: "Le titre h1 dit « Bienvenue sur le Web »." }]) },

  // ---------------------------------------------------------------- Les balises HTML
  { id: "web-balise", app: "web", serie: "web-balises", rarete: "commune", nom: "Ouvrir et fermer", icone: "🏷️",
    theorie: "Une balise entoure un contenu : <p> ouvre le paragraphe, </p> le ferme (avec la barre /). Ce qui est entre les deux est le contenu de l'élément.",
    exemple: { html: "<p>Je suis un paragraphe.</p>" },
    defi: defiWeb_("Mets la phrase « Rendez-vous mardi » dans un paragraphe <p>.",
      { "index.html": pageWeb_("Club", "  <h1>Club photo</h1>\n  Rendez-vous mardi") },
      [{ type: "texte", libelle: "paragraphe <p>", selecteur: "p", contient: "Rendez-vous mardi", consigne: "La phrase est dans un <p>." }, { type: "valide", consigne: "Aucune erreur de syntaxe." }]) },
  { id: "web-squelette", app: "web", serie: "web-balises", rarete: "commune", nom: "Le squelette", icone: "🦴",
    theorie: "Toute page commence par <!DOCTYPE html>, puis <html> contient <head> (titre de l'onglet, liens) et <body> (ce qu'on voit à l'écran).",
    exemple: { code: "<!DOCTYPE html>\n<html lang=\"fr\">\n<head>\n  <title>Onglet</title>\n</head>\n<body>\n  <p>Ce qu'on voit</p>\n</body>\n</html>", html: "<p>Ce qu'on voit</p>" },
    defi: defiWeb_("Il manque la toute première ligne de la page : ajoute <!DOCTYPE html>.",
      { "index.html": "<html lang=\"fr\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Club</title>\n</head>\n<body>\n  <h1>Club photo</h1>\n</body>\n</html>\n" },
      [{ type: "doctype", consigne: "La page commence par <!DOCTYPE html>." }]) },
  { id: "web-titres", app: "web", serie: "web-balises", rarete: "commune", nom: "Les titres h1 à h6", icone: "🔠",
    theorie: "<h1> est le titre principal (un seul par page), <h2> les sous-titres, et ainsi de suite jusqu'à <h6>. Ils donnent le plan de la page.",
    exemple: { html: "<h1>Club photo</h1>\n<h2>Sorties</h2>\n<h2>Matériel</h2>" },
    defi: defiWeb_("Transforme « Club photo » en titre principal <h1>, et « Sorties » et « Matériel » en sous-titres <h2>.",
      { "index.html": pageWeb_("Club", "  <p>Club photo</p>\n  <p>Sorties</p>\n  <p>Matériel</p>") },
      [{ type: "texte", libelle: "titre <h1>", selecteur: "h1", egal: "Club photo", consigne: "« Club photo » est le h1." }, { type: "element", libelle: "sous-titres <h2>", selecteur: "h2", min: 2, max: 2, consigne: "Il y a deux sous-titres h2." }]) },
  { id: "web-listes", app: "web", serie: "web-balises", rarete: "peu-commune", nom: "Les listes ul et li", icone: "📋",
    theorie: "<ul> crée une liste à puces, <ol> une liste numérotée. Chaque élément de la liste est un <li>, toujours placé dans le <ul> ou le <ol>.",
    exemple: { html: "<ul>\n  <li>Appareil</li>\n  <li>Trépied</li>\n</ul>" },
    defi: defiWeb_("Fais une liste à puces <ul> avec au moins 3 éléments <li> pour le matériel.",
      { "index.html": pageWeb_("Matériel", "  <h1>Matériel</h1>") },
      [{ type: "element", libelle: "liste <ul> avec ses <li>", selecteur: "ul > li", min: 3, consigne: "Une liste <ul> contient au moins 3 <li>." }, { type: "valide", consigne: "Aucune erreur de syntaxe." }]) },
  { id: "web-lien", app: "web", serie: "web-balises", rarete: "peu-commune", nom: "Le lien <a href>", icone: "🪝",
    theorie: "<a href=\"…\">texte</a> crée un lien. href contient l'adresse : un fichier du site (agenda.html) ou une adresse complète qui commence par https://.",
    exemple: { html: "<a href=\"https://www.ecole.be\">Site de l'école</a>" },
    defi: defiWeb_("Ajoute un lien qui mène vers l'adresse complète https://www.ecole.be.",
      { "index.html": pageWeb_("Liens", "  <h1>Liens utiles</h1>") },
      [{ type: "attribut", libelle: "lien", selecteur: "a", nom: "href", egal: "https://www.ecole.be", tous: false, consigne: "Un lien mène à https://www.ecole.be." }]) },
  { id: "web-image", app: "web", serie: "web-balises", rarete: "rare", nom: "L'image et son alt", icone: "🖼️",
    theorie: "<img src=\"images/livre.svg\" alt=\"Un livre\"> affiche une image. Pas de balise fermante. alt décrit l'image pour ceux qui ne la voient pas.",
    exemple: { code: "<img src=\"images/livre.svg\" alt=\"Un livre ouvert\">", html: "<p>📖 (l'image s'affiche ici)</p>" },
    defi: defiWeb_("Affiche l'image images/livre.svg dans la page, avec un texte alternatif.",
      { "index.html": pageWeb_("Lecture", "  <h1>Lecture</h1>"), "images/livre.svg": "" },
      [{ type: "chemin", libelle: "image", selecteur: "img", attribut: "src", vers: "images/livre.svg", consigne: "L'image affiche images/livre.svg." }, { type: "attribut", libelle: "image", selecteur: "img", nom: "alt", nonVide: true, consigne: "L'image a un alt qui la décrit." }], LIVRE_SVG_) },
  { id: "web-imbrication", app: "web", serie: "web-balises", rarete: "epique", nom: "L'imbrication", icone: "🪆",
    theorie: "Les balises se rangent les unes dans les autres, comme des poupées : on ferme d'abord la dernière ouverte. <p>Très <strong>important</strong></p>.",
    exemple: { html: "<p>C'est <strong>très</strong> important.</p>" },
    defi: defiWeb_("Dans le paragraphe, mets le mot « gratuit » en gras avec <strong>, à l'intérieur du <p>.",
      { "index.html": pageWeb_("Club", "  <h1>Club photo</h1>\n  <p>L'inscription est gratuit pour tous.</p>") },
      [{ type: "texte", libelle: "<strong>", selecteur: "strong", egal: "gratuit", consigne: "« gratuit » est dans un <strong>." }, { type: "parent", libelle: "<strong>", selecteur: "strong", dans: "p", consigne: "Le <strong> est dans le <p>." }, { type: "valide", consigne: "Aucune erreur de syntaxe." }]) },
  { id: "web-18-balises", app: "web", serie: "web-balises", rarete: "legendaire", nom: "18 balises en 1991", icone: "📜",
    theorie: "La toute première description du HTML, en 1991, ne comptait que 18 balises. Aujourd'hui il y en a plus de 100, mais <p>, <a> et les titres sont toujours là.",
    defi: defiWeb_("Cette page a une erreur : une balise est mal fermée. Corrige-la pour que la page soit valide.",
      { "index.html": pageWeb_("1991", "  <h1>Les premières balises</h1>\n  <p>Il y en avait 18.</h1>") },
      [{ type: "valide", consigne: "La page n'a plus d'erreur de syntaxe." }, { type: "element", libelle: "paragraphe <p>", selecteur: "p", min: 1, consigne: "Le paragraphe est toujours là." }]) },

  // ---------------------------------------------------------------- Tableaux et blocs
  { id: "web-tableau", app: "web", serie: "web-blocs", rarete: "commune", nom: "Le tableau", icone: "🧮",
    theorie: "<table> contient des lignes <tr> (table row), et chaque ligne contient ses cellules <td>. Toutes les lignes ont le même nombre de cellules.",
    exemple: { html: "<table border=\"1\">\n  <tr><td>Lundi</td><td>Photo</td></tr>\n  <tr><td>Mardi</td><td>Dessin</td></tr>\n</table>" },
    defi: defiWeb_("Ajoute une troisième ligne au tableau (Mercredi, Théâtre).",
      { "index.html": pageWeb_("Horaire", "  <table>\n    <tr><td>Lundi</td><td>Photo</td></tr>\n    <tr><td>Mardi</td><td>Dessin</td></tr>\n  </table>") },
      [{ type: "element", libelle: "lignes <tr>", selecteur: "table tr", min: 3, consigne: "Le tableau a 3 lignes." }, { type: "texte", libelle: "cellule", selecteur: "td", contient: "Mercredi", consigne: "Une cellule contient « Mercredi »." }, { type: "valide", consigne: "Aucune erreur de syntaxe." }]) },
  { id: "web-th", app: "web", serie: "web-blocs", rarete: "peu-commune", nom: "Les en-têtes th", icone: "🔝",
    theorie: "<th> remplace <td> pour les cellules d'en-tête : elles s'affichent en gras et disent ce que contient chaque colonne.",
    exemple: { html: "<table border=\"1\">\n  <tr><th>Jour</th><th>Atelier</th></tr>\n  <tr><td>Lundi</td><td>Photo</td></tr>\n</table>" },
    defi: defiWeb_("Dans la première ligne, transforme les cellules « Jour » et « Atelier » en cellules d'en-tête <th>.",
      { "index.html": pageWeb_("Horaire", "  <table>\n    <tr><td>Jour</td><td>Atelier</td></tr>\n    <tr><td>Lundi</td><td>Photo</td></tr>\n  </table>") },
      [{ type: "element", libelle: "en-têtes <th>", selecteur: "th", min: 2, consigne: "La première ligne a 2 cellules <th>." }, { type: "valide", consigne: "Aucune erreur de syntaxe." }]) },
  { id: "web-div", app: "web", serie: "web-blocs", rarete: "commune", nom: "La boîte div", icone: "📦",
    theorie: "<div> est une boîte invisible qui regroupe des éléments. Elle prend toute la largeur et passe à la ligne. On lui donne une classe pour la mettre en forme.",
    exemple: { html: "<div class=\"carte\">\n  <h2>Sortie</h2>\n  <p>Samedi au parc.</p>\n</div>", css: ".carte { border: 2px solid #94a3b8; padding: 8px; }" },
    defi: defiWeb_("Regroupe le titre et le paragraphe dans une <div class=\"carte\">.",
      { "index.html": pageWeb_("Club", "  <h2>Sortie</h2>\n  <p>Samedi au parc.</p>") },
      [{ type: "element", libelle: "<div class=\"carte\">", selecteur: "div.carte", min: 1, consigne: "Il y a une div de classe carte." }, { type: "parent", libelle: "titre <h2>", selecteur: "h2", dans: "div.carte", consigne: "Le titre est dans la div." }, { type: "parent", libelle: "paragraphe", selecteur: "p", dans: "div.carte", consigne: "Le paragraphe est dans la div." }]) },
  { id: "web-span", app: "web", serie: "web-blocs", rarete: "peu-commune", nom: "span, dans la ligne", icone: "✏️",
    theorie: "<span> entoure quelques mots à l'intérieur d'une ligne, sans passer à la ligne. Avec une classe, on peut colorer juste ces mots.",
    exemple: { html: "<p>Prix : <span class=\"prix\">5 €</span></p>", css: ".prix { color: #dc2626; }" },
    defi: defiWeb_("Entoure « 12 h 30 » d'un <span class=\"heure\">.",
      { "index.html": pageWeb_("Club", "  <p>Rendez-vous à 12 h 30 au local.</p>") },
      [{ type: "texte", libelle: "<span class=\"heure\">", selecteur: "span.heure", egal: "12 h 30", consigne: "« 12 h 30 » est dans un span de classe heure." }, { type: "parent", libelle: "span", selecteur: "span.heure", dans: "p", consigne: "Le span reste dans le paragraphe." }]) },
  { id: "web-classe", app: "web", serie: "web-blocs", rarete: "rare", nom: "La classe", icone: "🎫",
    theorie: "class=\"important\" donne une étiquette à un élément. Plusieurs éléments peuvent avoir la même classe, et un élément peut en avoir plusieurs : class=\"carte important\".",
    exemple: { html: "<p class=\"important\">Attention !</p>\n<p>Texte normal.</p>", css: ".important { font-weight: bold; color: #b45309; }" },
    defi: defiWeb_("Ajoute la classe important à la deuxième carte, en gardant sa classe carte.",
      { "index.html": pageWeb_("Club", "  <div class=\"carte\"><h2>Sortie</h2></div>\n  <div class=\"carte\"><h2>Annulation</h2></div>") },
      [{ type: "element", libelle: "carte importante", selecteur: "div.carte.important", min: 1, max: 1, consigne: "Une seule carte a aussi la classe important." }, { type: "texte", libelle: "carte importante", selecteur: ".important h2", egal: "Annulation", consigne: "C'est la carte « Annulation »." }]) },
  { id: "web-id", app: "web", serie: "web-blocs", rarete: "rare", nom: "L'identifiant id", icone: "🆔",
    theorie: "id=\"menu\" donne un nom UNIQUE à un élément : un seul élément de la page peut le porter. En CSS, on le vise avec #menu.",
    exemple: { html: "<nav id=\"menu\">Accueil · Agenda</nav>", css: "#menu { background: #1e293b; color: white; padding: 6px; }" },
    defi: defiWeb_("Donne l'identifiant menu à la barre de navigation <nav>.",
      { "index.html": pageWeb_("Club", "  <nav>\n    <a href=\"index.html\">Accueil</a>\n  </nav>\n  <h1>Club photo</h1>") },
      [{ type: "element", libelle: "<nav id=\"menu\">", selecteur: "nav#menu", min: 1, consigne: "La nav porte l'id menu." }]) },
  { id: "web-sites-tableaux", app: "web", serie: "web-blocs", rarete: "legendaire", nom: "Les sites en tableaux", icone: "🕰️",
    theorie: "À la fin des années 1990, on construisait des pages entières avec des tableaux invisibles. Aujourd'hui, les tableaux servent aux données, et le CSS place les blocs.",
    defi: defiWeb_("Donne un titre à ce tableau de données : ajoute une légende <caption> qui dit « Horaire du club ».",
      { "index.html": pageWeb_("Horaire", "  <table>\n    <tr><th>Jour</th><th>Atelier</th></tr>\n    <tr><td>Lundi</td><td>Photo</td></tr>\n  </table>") },
      [{ type: "texte", libelle: "légende <caption>", selecteur: "table > caption", egal: "Horaire du club", consigne: "Le tableau a la légende « Horaire du club »." }, { type: "valide", consigne: "Aucune erreur de syntaxe." }]) },

  // ---------------------------------------------------------------- Le CSS
  { id: "web-link", app: "web", serie: "web-css", rarete: "commune", nom: "Relier la feuille de style", icone: "🔌",
    theorie: "Dans <head>, <link rel=\"stylesheet\" href=\"style.css\"> relie la page à sa feuille de style. Sans ce lien, le CSS n'est jamais lu.",
    exemple: { code: "<head>\n  <link rel=\"stylesheet\" href=\"style.css\">\n</head>", html: "<h1 style=\"color:navy\">Le style est appliqué ✔</h1>" },
    defi: defiWeb_("La feuille style.css existe mais la page ne la lit pas : relie-la dans <head>.",
      { "index.html": pageWeb_("Club", "  <h1>Club photo</h1>"), "style.css": "h1 { color: navy; }\n" },
      [{ type: "lienCss", consigne: "La page est reliée à style.css." }]) },
  { id: "web-regle", app: "web", serie: "web-css", rarete: "commune", nom: "Sélecteur { propriété: valeur; }", icone: "📐",
    theorie: "Une règle CSS : le sélecteur dit QUI (h1), puis entre accolades, chaque déclaration dit QUOI : propriété, deux-points, valeur, point-virgule.",
    exemple: { html: "<h1>Titre rouge</h1>", css: "h1 {\n  color: red;\n}" },
    defi: defiWeb_("Dans style.css, écris une règle qui colore le titre h1 en rouge (red).",
      { "index.html": pageWeb_("Club", "  <h1>Club photo</h1>", true), "style.css": "/* Écris ta règle ici */\n" },
      [{ type: "style", libelle: "titre <h1>", selecteur: "h1", propriete: "color", valeur: ["red"], sansEnLigne: true, consigne: "Le h1 est rouge, grâce à style.css." }]) },
  { id: "web-couleurs", app: "web", serie: "web-css", rarete: "commune", nom: "Les couleurs", icone: "🌈",
    theorie: "color change la couleur du texte, background-color celle du fond. Une couleur s'écrit par son nom (navy) ou en code (#fff8ec).",
    exemple: { html: "<p>Texte blanc sur fond bleu</p>", css: "p { color: white; background-color: #1d4ed8; padding: 6px; }" },
    defi: defiWeb_("Donne à toute la page (body) la couleur de fond #fff8ec.",
      { "index.html": pageWeb_("Club", "  <h1>Club photo</h1>", true), "style.css": "" },
      [{ type: "style", libelle: "la page (body)", selecteur: "body", propriete: "background-color", valeur: ["#fff8ec"], sansEnLigne: true, consigne: "Le fond de la page est #fff8ec." }]) },
  { id: "web-texte", app: "web", serie: "web-css", rarete: "peu-commune", nom: "Taille et alignement", icone: "🔡",
    theorie: "font-size règle la taille du texte (18px), text-align son alignement (left, center, right). On écrit l'unité collée au nombre : 18px.",
    exemple: { html: "<h1>Centré</h1>\n<p>Texte en 18 pixels.</p>", css: "h1 { text-align: center; }\np { font-size: 18px; }" },
    defi: defiWeb_("Centre le titre h1 et donne aux paragraphes une taille de 18px.",
      { "index.html": pageWeb_("Club", "  <h1>Club photo</h1>\n  <p>Bienvenue !</p>", true), "style.css": "" },
      [{ type: "style", libelle: "titre <h1>", selecteur: "h1", propriete: "text-align", valeur: "center", consigne: "Le h1 est centré." }, { type: "style", libelle: "paragraphe", selecteur: "p", propriete: "font-size", valeur: "18px", consigne: "Les paragraphes font 18px." }]) },
  { id: "web-bordure", app: "web", serie: "web-css", rarete: "peu-commune", nom: "La bordure", icone: "🔲",
    theorie: "border: 2px solid gray; dessine un cadre : épaisseur, style (solid, dashed, dotted) et couleur, dans cet ordre.",
    exemple: { html: "<div class=\"carte\">Une carte encadrée</div>", css: ".carte { border: 2px dashed #64748b; padding: 6px; }" },
    defi: defiWeb_("Encadre les cartes (.carte) d'une bordure pleine (solid) de 2px.",
      { "index.html": pageWeb_("Club", "  <div class=\"carte\"><h2>Sortie</h2></div>", true), "style.css": "" },
      [{ type: "style", libelle: "les cartes", selecteur: ".carte", propriete: "border-top-style", valeur: "solid", consigne: "La bordure est pleine." }, { type: "style", libelle: "les cartes", selecteur: ".carte", propriete: "border-top-width", valeur: "2px", consigne: "Elle fait 2px." }]) },
  { id: "web-marges", app: "web", serie: "web-css", rarete: "rare", nom: "margin et padding", icone: "↔️",
    theorie: "padding est l'espace À L'INTÉRIEUR de la bordure (entre le cadre et le texte), margin l'espace À L'EXTÉRIEUR (entre la boîte et ses voisines).",
    exemple: { html: "<div class=\"carte\">Contenu</div><div class=\"carte\">Contenu</div>", css: ".carte { border: 2px solid #64748b; padding: 12px; margin-bottom: 10px; }" },
    defi: defiWeb_("Donne aux cartes un espace intérieur (padding) de 10px de tous les côtés et une marge de 20px en dessous (margin-bottom).",
      { "index.html": pageWeb_("Club", "  <div class=\"carte\">Sortie</div>\n  <div class=\"carte\">Matériel</div>", true), "style.css": ".carte { border: 1px solid gray; }\n" },
      [{ type: "style", libelle: "les cartes", selecteur: ".carte", propriete: "padding-top", valeur: "10px", consigne: "padding de 10px (en haut…)" }, { type: "style", libelle: "les cartes", selecteur: ".carte", propriete: "padding-left", valeur: "10px", consigne: "…et à gauche aussi." }, { type: "style", libelle: "les cartes", selecteur: ".carte", propriete: "margin-bottom", valeur: "20px", consigne: "Marge de 20px en dessous." }]) },
  { id: "web-largeur", app: "web", serie: "web-css", rarete: "epique", nom: "La largeur", icone: "📏",
    theorie: "width fixe la largeur d'une boîte (300px). Par défaut, une div prend toute la largeur disponible.",
    exemple: { html: "<div class=\"carte\">300 pixels de large</div>", css: ".carte { width: 300px; border: 2px solid #64748b; }" },
    defi: defiWeb_("Les cartes prennent toute la largeur : limite-les à 300px.",
      { "index.html": pageWeb_("Club", "  <div class=\"carte\">Sortie</div>", true), "style.css": ".carte { border: 1px solid gray; }\n" },
      [{ type: "style", libelle: "les cartes", selecteur: ".carte", propriete: "width", valeur: "300px", consigne: "Les cartes font 300px de large." }]) },
  { id: "web-cascade", app: "web", serie: "web-css", rarete: "epique", nom: "Classe contre balise", icone: "🌊",
    theorie: "Quand deux règles se contredisent, la plus précise gagne : une règle de classe (.alerte) l'emporte sur une règle de balise (p), même écrite avant.",
    exemple: { html: "<p>Normal</p>\n<p class=\"alerte\">Alerte</p>", css: ".alerte { color: #dc2626; }\np { color: #334155; }" },
    defi: defiWeb_("Tous les paragraphes sont gris. Écris une règle .alerte qui met le paragraphe d'alerte en rouge (red), sans toucher au HTML.",
      { "index.html": pageWeb_("Club", "  <p>Sortie samedi.</p>\n  <p class=\"alerte\">Prévoir un pull !</p>", true), "style.css": "p { color: gray; }\n" },
      [{ type: "regle", selecteur: ".alerte", propriete: "color", valeur: ["red"], consigne: "Une règle .alerte met la couleur en rouge." }, { type: "style", libelle: "paragraphe d'alerte", selecteur: "p.alerte", propriete: "color", valeur: ["red"], consigne: "Le paragraphe d'alerte s'affiche en rouge." }]) },
  { id: "web-css-1996", app: "web", serie: "web-css", rarete: "legendaire", nom: "1996 : naissance du CSS", icone: "🎂",
    theorie: "Le CSS est devenu une norme du web en 1996. Son idée : séparer le contenu (HTML) de l'apparence (CSS). Plus de style=\"…\" dans chaque balise !",
    defi: defiWeb_("Cette page met son style directement dans les balises. Déplace-le dans style.css : le h1 reste bleu marine (navy), mais sans aucun attribut style=\"…\".",
      { "index.html": pageWeb_("1996", "  <h1 style=\"color: navy\">Vive le CSS</h1>", true), "style.css": "" },
      [{ type: "sansStyleEnLigne", consigne: "Plus aucun attribut style=\"…\" dans la page." }, { type: "style", libelle: "titre <h1>", selecteur: "h1", propriete: "color", valeur: ["navy"], sansEnLigne: true, consigne: "Le h1 est toujours bleu marine, grâce à style.css." }]) }
);


// ===== Crypto.gs =====
/*
 * Crypto.gs — Vérification des signatures ECDSA P-256 / SHA-256 (sommatif lié au PC de départ).
 *
 * Au début de l'épreuve, le navigateur crée une paire de clés dont la partie privée est « non extractable » :
 * elle ne peut ni être lue ni copiée, même par la page, et ne quitte jamais l'ordinateur. Seule la partie
 * publique est envoyée ici. Chaque sauvegarde et la copie sont signées ; le serveur vérifie la signature.
 * Apps Script ne sait pas vérifier une signature ECDSA : tout est calculé ici en JavaScript pur (BigInt).
 * Aucun littéral BigInt (123n) : le fichier reste lisible même par un moteur qui ne connaît pas BigInt.
 */
var CryptoEpreuve = (function () {
  var disponible = typeof BigInt === "function";

  // ---------- UTF-8 (identique à TextEncoder : surrogate isolé → U+FFFD) ----------
  function utf8(s) {
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length && s.charCodeAt(i + 1) >= 0xdc00 && s.charCodeAt(i + 1) < 0xe000) {
        var cp = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(i + 1) - 0xdc00);
        i++;
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      } else if (c >= 0xd800 && c < 0xe000) out.push(0xef, 0xbf, 0xbd);
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  // ---------- SHA-256 ----------
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256(octets) {
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var l = octets.length, m = octets.slice();
    m.push(0x80);
    while (m.length % 64 !== 56) m.push(0);
    var bits = l * 8;
    for (var b = 7; b >= 0; b--) m.push(b >= 4 ? Math.floor(bits / Math.pow(2, 8 * b)) & 255 : (bits >>> (8 * b)) & 255);
    var w = new Array(64);
    for (var off = 0; off < m.length; off += 64) {
      for (var t = 0; t < 16; t++) w[t] = (m[off + 4 * t] << 24) | (m[off + 4 * t + 1] << 16) | (m[off + 4 * t + 2] << 8) | m[off + 4 * t + 3];
      for (t = 16; t < 64; t++) {
        var x = w[t - 15], y = w[t - 2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = h[0], bb = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (t = 0; t < 64; t++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ (~e & g);
        var t1 = (hh + S1 + ch + K[t] + w[t]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var maj = (a & bb) ^ (a & c) ^ (bb & c);
        var t2 = (S0 + maj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + bb) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    var out = [];
    h.forEach(function (v) { out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); });
    return out;
  }
  function hex(octets) { return octets.map(function (o) { return (o < 16 ? "0" : "") + o.toString(16); }).join(""); }

  // ---------- base64url ----------
  var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  function deBase64url(s) {
    s = String(s || "").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
    var out = [], acc = 0, n = 0;
    for (var i = 0; i < s.length; i++) {
      acc = (acc << 6) | B64.indexOf(s.charAt(i)); n += 6;
      if (n >= 8) { n -= 8; out.push((acc >> n) & 255); }
    }
    return out;
  }

  // ---------- Courbe P-256 ----------
  var B = disponible ? BigInt : null;
  var Z0, Z1, Z2, Z3, Z4, Z8, P, N, CB, GX, GY;
  if (disponible) {
    Z0 = B(0); Z1 = B(1); Z2 = B(2); Z3 = B(3); Z4 = B(4); Z8 = B(8);
    P = B("0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff");
    N = B("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");
    CB = B("0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b");
    GX = B("0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296");
    GY = B("0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5");
  }
  function md(a, m) { var r = a % m; return r < Z0 ? r + m : r; }
  function puissance(b, e, m) {
    var r = Z1; b = md(b, m);
    while (e > Z0) { if (e & Z1) r = (r * b) % m; b = (b * b) % m; e = e >> Z1; }
    return r;
  }
  function inverse(a, m) { return puissance(a, m - Z2, m); } // m premier
  function enEntier(octets) { var v = Z0; for (var i = 0; i < octets.length; i++) v = (v << Z8) + B(octets[i]); return v; }

  // Coordonnées jacobiennes [X, Y, Z] ; null = point à l'infini. a = -3.
  function doubler(p1) {
    if (!p1 || p1[1] === Z0) return null;
    var X = p1[0], Y = p1[1], Z = p1[2];
    var delta = md(Z * Z, P), gamma = md(Y * Y, P), beta = md(X * gamma, P);
    var alpha = md(Z3 * md((X - delta) * (X + delta), P), P);
    var X3 = md(alpha * alpha - Z8 * beta, P);
    var Z3b = md((Y + Z) * (Y + Z) - gamma - delta, P);
    var Y3 = md(alpha * (Z4 * beta - X3) - Z8 * md(gamma * gamma, P), P);
    return [X3, Y3, Z3b];
  }
  function additionner(p1, p2) {
    if (!p1) return p2;
    if (!p2) return p1;
    var Z1Z1 = md(p1[2] * p1[2], P), Z2Z2 = md(p2[2] * p2[2], P);
    var U1 = md(p1[0] * Z2Z2, P), U2 = md(p2[0] * Z1Z1, P);
    var S1 = md(p1[1] * p2[2] * Z2Z2, P), S2 = md(p2[1] * p1[2] * Z1Z1, P);
    if (U1 === U2) return S1 === S2 ? doubler(p1) : null;
    var H = md(U2 - U1, P), I = md(Z4 * H * H, P), J = md(H * I, P), r = md(Z2 * (S2 - S1), P), V = md(U1 * I, P);
    var X3 = md(r * r - J - Z2 * V, P);
    var Y3 = md(r * (V - X3) - Z2 * S1 * J, P);
    var Z3b = md(md((p1[2] + p2[2]) * (p1[2] + p2[2]) - Z1Z1 - Z2Z2, P) * H, P);
    return [X3, Y3, Z3b];
  }
  function surLaCourbe(x, y) {
    if (x < Z0 || x >= P || y < Z0 || y >= P) return false;
    return md(y * y, P) === md(x * x * x - Z3 * x + CB, P);
  }

  /** Vérifie une signature ECDSA P-256/SHA-256 au format WebCrypto (r||s, 64 octets, base64url). */
  function verifier(xB64, yB64, message, signatureB64) {
    if (!disponible) return false;
    var xo = deBase64url(xB64), yo = deBase64url(yB64), so = deBase64url(signatureB64);
    if (!xo || !yo || !so || xo.length !== 32 || yo.length !== 32 || so.length !== 64) return false;
    var qx = enEntier(xo), qy = enEntier(yo);
    if (!surLaCourbe(qx, qy)) return false;
    var r = enEntier(so.slice(0, 32)), s = enEntier(so.slice(32));
    if (r < Z1 || r >= N || s < Z1 || s >= N) return false;
    var e = enEntier(sha256(utf8(String(message))));
    var w = inverse(s, N), u1 = md(e * w, N), u2 = md(r * w, N);
    var G = [GX, GY, Z1], Q = [qx, qy, Z1], GQ = additionner(G, Q);
    var R = null;
    for (var i = 255; i >= 0; i--) {
      R = doubler(R);
      var bi = B(i), b1 = (u1 >> bi) & Z1, b2 = (u2 >> bi) & Z1;
      if (b1 === Z1 && b2 === Z1) R = additionner(R, GQ);
      else if (b1 === Z1) R = additionner(R, G);
      else if (b2 === Z1) R = additionner(R, Q);
    }
    if (!R) return false;
    var zi = inverse(R[2], P);
    var x = md(R[0] * zi * zi, P);
    return md(x, N) === r;
  }

  /** Clé publique plausible (deux coordonnées de 32 octets, point de la courbe). */
  function clePublique(xB64, yB64) {
    if (!disponible) { var a = deBase64url(xB64), b = deBase64url(yB64); return !!(a && b && a.length === 32 && b.length === 32); }
    var xo = deBase64url(xB64), yo = deBase64url(yB64);
    return !!(xo && yo && xo.length === 32 && yo.length === 32 && surLaCourbe(enEntier(xo), enEntier(yo)));
  }

  return { disponible: disponible, verifier: verifier, clePublique: clePublique, sha256Hex: function (s) { return hex(sha256(utf8(String(s)))); } };
})();


// ===== Code.gs =====
/**
 * Code.gs — Serveur de la plateforme (Google Apps Script, déployé en « Application Web »).
 *
 * Fichiers du projet Apps Script :
 *   - Code.gs       : ce fichier (routage, élèves, enregistrement, configuration)
 *   - Exercices.gs  : corrigés du formatif et énoncés + corrigés du sommatif (JAMAIS publiés sur GitHub Pages)
 *   - Engine.gs     : copie EXACTE de js/engine/calc-engine.js (moteur de formules partagé)
 *   - Entrainements.gs : copie automatique des entraînements publics (recorrigés ici pour les boosters)
 *   - Cartes.gs     : catalogue des cartes à collectionner ; Boosters.gs : gains, tirage, album
 *
 * Contrat d'échange : voir docs/contrat-api.md
 * Structure du classeur : voir docs/schema-sheet.md
 */

// Version du script : à changer à chaque modification des .gs (le test de charge vérifie que la bonne version est déployée).
var VERSION_API = "2026-12-17.2";

// Un seul classeur pour toute la plateforme : onglets communs (Élèves, Configuration, Périodes, Journal)
// et onglets préfixés par application (« Tableur - … », plus tard « Texte - … », « CMD - … »), « Cartes - … » commun à toutes.
var ONGLETS = {
  CONFIG: "Configuration",
  ELEVES: "Élèves",
  FORMATIF: "Tableur - Formatif",
  SOMMATIF: "Tableur - Sommatif",
  SYNTHESE: "Tableur - Synthèse",
  JOURNAL: "Journal",
  PROGRESSION: "Tableur - Progression",
  BROUILLONS: "Tableur - Brouillons",
  PERIODES: "Périodes",
  BULLETIN: "Tableur - Bulletin",
  BOOSTERS: "Cartes - Boosters",
  CARTES: "Cartes - Événements",
  CORRIGES: "Tableur - Corrigés",
  CONNEXIONS: "Tableur - Connexions sommatif",
  COMPTES: "Tableur - Formatifs comptés",
  // Module HTML et CSS (Web.gs) : mêmes colonnes que les onglets Tableur correspondants
  WEB_FORMATIF: "Web - Formatif",
  WEB_PROGRESSION: "Web - Progression",
  WEB_CORRIGES: "Web - Corrigés",
  WEB_SOMMATIF: "Web - Sommatif",
  WEB_BROUILLONS: "Web - Brouillons",
  WEB_CONNEXIONS: "Web - Connexions sommatif",
  // Modules « Le matériel » et « Logiciels et systèmes d'exploitation » (apps-script/theorie/Theorie.gs) : mêmes colonnes
  MAT_FORMATIF: "Matériel - Formatif",
  MAT_PROGRESSION: "Matériel - Progression",
  MAT_CORRIGES: "Matériel - Corrigés",
  MAT_SOMMATIF: "Matériel - Sommatif",
  MAT_BROUILLONS: "Matériel - Brouillons",
  MAT_CONNEXIONS: "Matériel - Connexions sommatif",
  LOG_FORMATIF: "Logiciels - Formatif",
  LOG_PROGRESSION: "Logiciels - Progression",
  LOG_CORRIGES: "Logiciels - Corrigés",
  LOG_SOMMATIF: "Logiciels - Sommatif",
  LOG_BROUILLONS: "Logiciels - Brouillons",
  LOG_CONNEXIONS: "Logiciels - Connexions sommatif",
  // Modules « Utiliser le clavier » (cla-…) et « Traitement de texte » (txt-…) : même serveur (Theorie.gs), mêmes colonnes
  CLA_FORMATIF: "Clavier - Formatif",
  CLA_PROGRESSION: "Clavier - Progression",
  CLA_CORRIGES: "Clavier - Corrigés",
  CLA_SOMMATIF: "Clavier - Sommatif",
  CLA_BROUILLONS: "Clavier - Brouillons",
  CLA_CONNEXIONS: "Clavier - Connexions sommatif",
  TXT_FORMATIF: "Texte - Formatif",
  TXT_PROGRESSION: "Texte - Progression",
  TXT_CORRIGES: "Texte - Corrigés",
  TXT_SOMMATIF: "Texte - Sommatif",
  TXT_BROUILLONS: "Texte - Brouillons",
  TXT_CONNEXIONS: "Texte - Connexions sommatif",
  // Module « Présentations » (dia-…, AstroDiapo) : même serveur (Theorie.gs), mêmes colonnes
  DIA_FORMATIF: "Diapo - Formatif",
  DIA_PROGRESSION: "Diapo - Progression",
  DIA_CORRIGES: "Diapo - Corrigés",
  DIA_SOMMATIF: "Diapo - Sommatif",
  DIA_BROUILLONS: "Diapo - Brouillons",
  DIA_CONNEXIONS: "Diapo - Connexions sommatif",
};

var ENTETES = {};
ENTETES[ONGLETS.CONFIG] = ["Clé", "Valeur", "Description"];
ENTETES[ONGLETS.ELEVES] = ["Code", "Nom", "Prénom", "Classe", "Actif", "Créé le", "Message à envoyer"];
ENTETES[ONGLETS.FORMATIF] = ["Horodatage", "Code", "Nom", "Prénom", "Classe", "Exercice", "Essai", "Score", "Max", "Indice", "Validé", "Détail", "Id envoi"];
ENTETES[ONGLETS.SOMMATIF] = ["Horodatage", "Code", "Nom", "Prénom", "Classe", "Épreuve", "Score", "Max", "Note /20", "Note /10", "Début", "Fin", "Durée (min)", "Sorties d'onglet", "Collages", "Détail", "Id envoi", "Remise", "Version", "Acceptée"];
ENTETES[ONGLETS.JOURNAL] = ["Horodatage", "Action", "Code", "Message"];
ENTETES[ONGLETS.PROGRESSION] = ["Horodatage", "Code", "Nom", "Prénom", "Classe", "Activité", "Type", "État", "Score", "Max", "Id envoi"];
ENTETES[ONGLETS.BROUILLONS] = ["Code", "Épreuve", "Réponses (JSON)", "Mise en forme (JSON)", "Mis à jour", "Journal (JSON)"];
ENTETES[ONGLETS.PERIODES] = ["Période", "Début", "Fin"];
ENTETES[ONGLETS.BOOSTERS] = ["Horodatage", "Code", "Nom", "Prénom", "Classe", "Id booster", "Source", "Type", "Contenu (JSON)", "État", "Délivré le", "Ouvert le", "Id envoi"];
ENTETES[ONGLETS.CARTES] = ["Horodatage", "Code", "Carte", "Événement", "Éclats dépensés", "Id envoi"];
ENTETES[ONGLETS.CORRIGES] = ["Id", "Type", "Titre", "Exercice (JSON)", "Mis à jour"];
ENTETES[ONGLETS.WEB_FORMATIF] = ENTETES[ONGLETS.FORMATIF];
ENTETES[ONGLETS.WEB_PROGRESSION] = ENTETES[ONGLETS.PROGRESSION];
ENTETES[ONGLETS.WEB_CORRIGES] = ENTETES[ONGLETS.CORRIGES];
ENTETES[ONGLETS.CONNEXIONS] = ["Horodatage", "Code", "Nom", "Prénom", "Classe", "Épreuve", "Événement", "Poste"];
ENTETES[ONGLETS.WEB_SOMMATIF] = ENTETES[ONGLETS.SOMMATIF];
ENTETES[ONGLETS.WEB_BROUILLONS] = ENTETES[ONGLETS.BROUILLONS];
ENTETES[ONGLETS.WEB_CONNEXIONS] = ENTETES[ONGLETS.CONNEXIONS];
["MAT", "LOG", "CLA", "TXT", "DIA"].forEach(function (p) {
  ENTETES[ONGLETS[p + "_FORMATIF"]] = ENTETES[ONGLETS.FORMATIF];
  ENTETES[ONGLETS[p + "_PROGRESSION"]] = ENTETES[ONGLETS.PROGRESSION];
  ENTETES[ONGLETS[p + "_CORRIGES"]] = ENTETES[ONGLETS.CORRIGES];
  ENTETES[ONGLETS[p + "_SOMMATIF"]] = ENTETES[ONGLETS.SOMMATIF];
  ENTETES[ONGLETS[p + "_BROUILLONS"]] = ENTETES[ONGLETS.BROUILLONS];
  ENTETES[ONGLETS[p + "_CONNEXIONS"]] = ENTETES[ONGLETS.CONNEXIONS];
});
// Modules à onglets propres, d'après le préfixe de l'identifiant (web-…, mat-…, log-…) ; sans préfixe connu : tableur.
var ONGLETS_MODULES = {
  calc: { formatif: ONGLETS.FORMATIF, progression: ONGLETS.PROGRESSION, corriges: ONGLETS.CORRIGES, sommatif: ONGLETS.SOMMATIF, brouillons: ONGLETS.BROUILLONS, connexions: ONGLETS.CONNEXIONS },
  web: { formatif: ONGLETS.WEB_FORMATIF, progression: ONGLETS.WEB_PROGRESSION, corriges: ONGLETS.WEB_CORRIGES, sommatif: ONGLETS.WEB_SOMMATIF, brouillons: ONGLETS.WEB_BROUILLONS, connexions: ONGLETS.WEB_CONNEXIONS },
  mat: { formatif: ONGLETS.MAT_FORMATIF, progression: ONGLETS.MAT_PROGRESSION, corriges: ONGLETS.MAT_CORRIGES, sommatif: ONGLETS.MAT_SOMMATIF, brouillons: ONGLETS.MAT_BROUILLONS, connexions: ONGLETS.MAT_CONNEXIONS },
  log: { formatif: ONGLETS.LOG_FORMATIF, progression: ONGLETS.LOG_PROGRESSION, corriges: ONGLETS.LOG_CORRIGES, sommatif: ONGLETS.LOG_SOMMATIF, brouillons: ONGLETS.LOG_BROUILLONS, connexions: ONGLETS.LOG_CONNEXIONS },
  cla: { formatif: ONGLETS.CLA_FORMATIF, progression: ONGLETS.CLA_PROGRESSION, corriges: ONGLETS.CLA_CORRIGES, sommatif: ONGLETS.CLA_SOMMATIF, brouillons: ONGLETS.CLA_BROUILLONS, connexions: ONGLETS.CLA_CONNEXIONS },
  dia: { formatif: ONGLETS.DIA_FORMATIF, progression: ONGLETS.DIA_PROGRESSION, corriges: ONGLETS.DIA_CORRIGES, sommatif: ONGLETS.DIA_SOMMATIF, brouillons: ONGLETS.DIA_BROUILLONS, connexions: ONGLETS.DIA_CONNEXIONS },
  txt: { formatif: ONGLETS.TXT_FORMATIF, progression: ONGLETS.TXT_PROGRESSION, corriges: ONGLETS.TXT_CORRIGES, sommatif: ONGLETS.TXT_SOMMATIF, brouillons: ONGLETS.TXT_BROUILLONS, connexions: ONGLETS.TXT_CONNEXIONS },
};
function moduleDe(exId) { var m = /^([a-z]+)-/.exec(String(exId || "")); return m && ONGLETS_MODULES[m[1]] ? m[1] : "calc"; }
/** Tous les onglets d'un genre (formatif, progression, sommatif…), tous modules confondus. */
function ongletsTous(genre) { return Object.keys(ONGLETS_MODULES).map(function (k) { return ONGLETS_MODULES[k][genre]; }); }
// Épreuves : chaque module a ses onglets (copies, brouillons, connexions), choisis d'après l'identifiant de l'épreuve.
function ongletSommatif(exId) { return ONGLETS_MODULES[moduleDe(exId)].sommatif; }
function ongletBrouillons(exId) { return ONGLETS_MODULES[moduleDe(exId)].brouillons; }
function ongletConnexions(exId) { return ONGLETS_MODULES[moduleDe(exId)].connexions; }
// Bulletin : formatifs qui comptent, choisis par le professeur pour une période et une classe (classe vide = toutes).
ENTETES[ONGLETS.COMPTES] = ["Période", "Classe", "Formatifs comptés", "Mis à jour"];

// Colonnes (index à partir de 0) relues par le code : ne pas déplacer les colonnes existantes, seulement en ajouter à droite.
var COL = { FORMATIF_ID: 12, SOMMATIF_ID: 16, PROGRESSION_ID: 10 };
// Minutes pendant lesquelles une copie partie à l'heure limite peut encore arriver (réseau lent, file d'attente).
var TOLERANCE_MIN = 10;

var CONFIG_DEFAUT = [
  ["CodeProfesseur", "", "Code d'accès enseignant (généré automatiquement, à garder secret)"],
  ["UrlSite", "https://ljoinnot.github.io/plateforme-info/", "Adresse du site (utilisée dans les messages aux élèves)"],
  ["SommatifActif", "S1", "Identifiant de l'épreuve sommative en cours (voir Exercices.gs)"],
  ["EtatSommatif", "FERME", "FERME ou OUVERT (modifiable depuis le panneau enseignant)"],
  ["FinSommatif", "", "Heure limite de l'épreuve (obligatoire pour l'ouvrir) : à l'heure dite, les copies partent automatiquement"],
  ["CodeEpreuve", "OUI", "OUI = pour commencer l'épreuve, l'élève tape le code de 4 caractères affiché dans le panneau enseignant ; il change toutes les 3 minutes"],
  ["PublierResultats", "NON", "Ancien réglage (OUI = tout est publié). Remplacé par ResultatsPublies"],
  ["ResultatsPublies", "", "Résultats publiés, épreuve par épreuve et classe par classe (ex. S1:3TTi, S2:*). Réglé depuis le panneau enseignant"],
  ["PenaliteIndice", "0.5", "Points retirés quand un élève débloque un indice au formatif"],
  ["EssaisMaxFormatif", "5", "Nombre d'essais permis par formatif (0 = illimité). Le panneau enseignant peut en accorder d'autres à un élève"],
  ["BoostersActifs", "OUI", "OUI = les entraînements et formatifs réussis rapportent des boosters de cartes à collectionner"],
  ["BoostersParJour", "4", "Nombre maximum de boosters gagnés par élève et par jour (le surplus arrive les jours suivants)"],
  ["TauxShiny", "0.025", "Chance qu'une carte tirée soit shiny (0.025 = 1 sur 40)"],
  ["PitieBoosters", "8", "Après ce nombre de boosters sans carte épique ou mieux, le suivant en contient une"],
  ["EclatsParCarte", "10", "Éclats (gagnés avec les doubles) nécessaires pour choisir une carte manquante"],
];

// Code d'épreuve : renouvelé toutes les 3 minutes ; le précédent reste accepté pendant 1 minute.
var CODE_EPREUVE_PERIODE_S = 180;
var CODE_EPREUVE_GRACE_S = 60;
var CODE_EPREUVE_ESSAIS = 5;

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
  try { chargerExercices(); } catch (err) { journaliser("corriges", "", String(err && err.stack || err)); }
  try {
    var action = String(requete.action || "");
    var gestionnaire = ACTIONS[action];
    if (!gestionnaire) return repondre({ ok: false, erreur: "Action inconnue : " + action });
    return repondre(gestionnaire(requete));
  } catch (err) {
    journaliser(requete && requete.action, requete && requete.code, String(err && err.stack || err));
    if (err && err.messageUtilisateur) return repondre(err.session ? { ok: false, erreur: err.messageUtilisateur, session: err.session } : { ok: false, erreur: err.messageUtilisateur });
    // Erreur imprévue (classeur occupé, quota…) : le navigateur garde l'envoi et réessaie.
    return repondre({ ok: false, temporaire: true, erreur: "Le classeur est très sollicité, nouvel essai automatique dans quelques secondes." });
  }
}

function repondre(objet) {
  if (objet && typeof objet === "object" && !objet.version) objet.version = VERSION_API;
  return ContentService.createTextOutput(JSON.stringify(objet)).setMimeType(ContentService.MimeType.JSON);
}

function ErreurUtilisateur(message) {
  this.messageUtilisateur = message;
  this.stack = message;
}

var ACTIONS = {
  "connexion": actionConnexion,
  "deconnexion": actionDeconnexion,
  // Vérification légère (toutes les minutes) : une session coupée ailleurs se voit tout de suite, sans lire le classeur.
  "session": function (r) { exigerEleve(r); return { ok: true }; },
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
  "admin.bulletin.comptes": actionAdminBulletinComptes,
  "admin.copie.accepter": actionAdminCopieAccepter,
  "admin.recommencer": actionAdminRecommencer,
  "admin.suivi": actionAdminSuivi,
  "admin.test.nettoyer": actionAdminTestNettoyer,
  "admin.code.epreuve": actionAdminCodeEpreuve,
  "admin.sommatif.changerpc": actionAdminChangerPC,
  "admin.sommatif.sanscle": actionAdminSansCle,
  "admin.publication": actionAdminPublication,
  // Cartes à collectionner (Boosters.gs) : appel différé, car Boosters.gs peut être chargé après ce fichier
  "entrainement.valider": function (r) { return estExerciceWeb(r.exId) ? actionWebEntrainementValider(r) : estExerciceTheorie(r.exId) ? actionTheorieEntrainementValider(r) : actionEntrainementValider(r); },
  "boosters.etat": function (r) { return actionBoostersEtat(r); },
  "boosters.ouvrir": function (r) { return actionBoostersOuvrir(r); },
  "carte.defi": function (r) { return actionCarteDefi(r); },
  "carte.echanger": function (r) { return actionCarteEchanger(r); },
  "admin.boosters": function (r) { return actionAdminBoosters(r); },
  "admin.boosters.offrir": function (r) { return actionAdminBoostersOffrir(r); },
  "admin.boosters.activer": function (r) { return actionAdminBoostersActiver(r); },
  // Module CMD (Cmd.gs) : sauvegarde automatique de la partie AstroCMD
  "cmd.sauver": function (r) { return actionCmdSauver(r); },
  "cmd.charger": function (r) { return actionCmdCharger(r); },
  // Académie (Academie.gs) : cristaux, crédits, boutique de Bot-7, réglages (thème, musique)
  "academie.etat": function (r) { return actionAcademieEtat(r); },
  "academie.acheter": function (r) { return actionAcademieAcheter(r); },
  "academie.reglages": function (r) { return actionAcademieReglages(r); },
  "parchemin.etat": function (r) { return actionParcheminEtat(r); },
  "equipage.etat": function (r) { return actionEquipageEtat(r); },
  "admin.equipage.meteores": function (r) { return actionAdminEquipageMeteores(r); },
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
function oublier(nom) { if (nom) delete MEMO_LIGNES[nom]; else { MEMO_LIGNES = {}; GENERATION_INDEX = null; } }

function ajouterLigne(nom, valeurs) {
  onglet(nom).appendRow(valeurs);
  oublier(nom);
  ajouterIndex(nom, valeurs);
}

// ---------------------------------------------------------------------------
// Index par élève : les onglets Formatif, Progression, Boosters et Cartes grossissent toute l'année. Pour une requête
// d'élève, seules SES lignes sont utiles : elles sont gardées dans le cache (clé par onglet et par élève). Un onglet
// n'est relu en entier que si l'index de cet élève manque. Chaque ligne ajoutée par ajouterLigne met l'index à jour ;
// toute autre modification (à la main, purge, nettoyage) change la « génération » et tous les index sont refaits.
// Pendant un envoi de l'élève (avecEleve), la lecture est toujours fraîche.
// ---------------------------------------------------------------------------
var ONGLETS_INDEXES = {};
ONGLETS_INDEXES[ONGLETS.FORMATIF] = "f";
ONGLETS_INDEXES[ONGLETS.PROGRESSION] = "p";
ONGLETS_INDEXES[ONGLETS.BOOSTERS] = "b";
ONGLETS_INDEXES[ONGLETS.CARTES] = "c";
ONGLETS_INDEXES[ONGLETS.WEB_FORMATIF] = "wf";
ONGLETS_INDEXES[ONGLETS.WEB_PROGRESSION] = "wp";
ONGLETS_INDEXES[ONGLETS.MAT_FORMATIF] = "mf";
ONGLETS_INDEXES[ONGLETS.MAT_PROGRESSION] = "mp";
ONGLETS_INDEXES[ONGLETS.LOG_FORMATIF] = "lf";
ONGLETS_INDEXES[ONGLETS.LOG_PROGRESSION] = "lp";
ONGLETS_INDEXES[ONGLETS.CLA_FORMATIF] = "kf";
ONGLETS_INDEXES[ONGLETS.CLA_PROGRESSION] = "kp";
ONGLETS_INDEXES[ONGLETS.TXT_FORMATIF] = "tf";
ONGLETS_INDEXES[ONGLETS.TXT_PROGRESSION] = "tp";
ONGLETS_INDEXES[ONGLETS.DIA_FORMATIF] = "df";
ONGLETS_INDEXES[ONGLETS.DIA_PROGRESSION] = "dp";
var INDEX_TTL_S = 600, LECTURE_FRAICHE = false, GENERATION_INDEX = null;

function generationIndex() {
  if (GENERATION_INDEX === null) { var c = cacheScript(); GENERATION_INDEX = (c && c.get("ix_gen")) || "0"; }
  return GENERATION_INDEX;
}
function oublierIndex() {
  var c = cacheScript();
  GENERATION_INDEX = String(Date.now());
  if (c) try { c.put("ix_gen", GENERATION_INDEX, 21600); } catch (e) { /* ignore */ }
}
function cleIndex(nom, code) { return "ix_" + generationIndex() + "_" + ONGLETS_INDEXES[nom] + "_" + code; }
function serialiserLignes(l) { return JSON.stringify(l, function (k, v) { return this[k] instanceof Date ? { __d: this[k].getTime() } : v; }); }
function lireLignes(t) { return JSON.parse(t, function (k, v) { return v && typeof v === "object" && v.__d !== undefined ? new Date(v.__d) : v; }); }
function mettreIndex(c, cle, rows) {
  var t = serialiserLignes(rows);
  if (t.length > 90000) { try { c.remove(cle); } catch (e) { /* ignore */ } return; } // trop gros pour le cache : relecture
  try { c.put(cle, t, INDEX_TTL_S); } catch (e) { /* ignore */ }
}

/** Lignes d'un élève dans un onglet (colonne 2 = code), sans relire tout l'onglet quand c'est possible. */
function lignesEleve(nom, code) {
  var filtrer = function () { return lignes(nom).filter(function (l) { return normaliserCode(l[1]) === code; }); };
  var c = ONGLETS_INDEXES[nom] ? cacheScript() : null;
  if (!c) return filtrer();
  var cle = cleIndex(nom, code);
  if (!LECTURE_FRAICHE) {
    var v = c.get(cle);
    if (v) try { return lireLignes(v); } catch (e) { /* refaire */ }
  }
  var rows = filtrer();
  mettreIndex(c, cle, rows);
  return rows;
}
function ajouterIndex(nom, valeurs) {
  if (!ONGLETS_INDEXES[nom]) return;
  var c = cacheScript();
  if (!c) return;
  try {
    var cle = cleIndex(nom, normaliserCode(valeurs[1])), v = c.get(cle);
    if (!v) return;
    var rows = lireLignes(v);
    rows.push(valeurs);
    mettreIndex(c, cle, rows);
  } catch (e) { /* ignore */ }
}
/** Ligne d'un élève modifiée sur place (booster ouvert…) : son index est refait à la prochaine lecture. */
function oublierIndexEleve(nom, code) { var c = cacheScript(); if (c && ONGLETS_INDEXES[nom]) try { c.remove(cleIndex(nom, code)); } catch (e) { /* ignore */ } }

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

function avecVerrou(fn, sansRelire) {
  var verrou = LockService.getScriptLock();
  verrou.waitLock(28000);
  if (!sansRelire) oublier();
  try { return fn(); } finally { verrou.releaseLock(); }
}

// Actions d'un élève (formatif, indice, progression, entraînement) : elles n'écrivent que ses propres lignes.
// Le verrou du classeur ne sert qu'à réserver l'élève (quelques millisecondes) ; la lecture des onglets, la correction,
// l'écriture, les boosters et la remédiation se font ensuite hors verrou. Toute une classe qui envoie en même temps
// ne fait donc plus la queue ; deux envois du même élève passent l'un après l'autre (le second réessaie).
var RESERVATION_S = 60;
function avecEleve(u, fn) {
  if (!u || u.role !== "eleve") return fn();
  var c = cacheScript(), props = c ? null : PropertiesService.getScriptProperties();
  var cle = "res_" + u.code;
  var lire = function () { return c ? c.get(cle) : props.getProperty(cle); };
  var marque = "encours:" + Date.now() + ":" + Math.random().toString(36).slice(2, 8);
  var ok = avecVerrou(function () {
    var v = lire();
    if (v && Date.now() - Number(String(v).split(":")[1] || 0) < RESERVATION_S * 1000) return false;
    if (c) c.put(cle, marque, RESERVATION_S); else props.setProperty(cle, marque);
    return true;
  }, true);
  if (!ok) throw new Error("envoi précédent du même élève en cours"); // erreur temporaire : le navigateur réessaie
  oublier();
  LECTURE_FRAICHE = true;
  try { return fn(); } finally {
    LECTURE_FRAICHE = false;
    try { if (lire() === marque) { if (c) c.remove(cle); else props.deleteProperty(cle); } } catch (e) { /* expire seul */ }
  }
}

function journaliser(action, code, message) {
  try { ajouterLigne(ONGLETS.JOURNAL, [new Date(), action || "", code || "", String(message).slice(0, 2000)]); } catch (e) { /* ignore */ }
}

// ============================================================================
// Exercices et corrigés : onglet « Tableur - Corrigés » du classeur (privé)
// ============================================================================
// Les vrais corrigés (formatifs et sommatifs) vivent dans cet onglet caché, jamais dans le dépôt public.
// Une ligne par exercice : Id, Type (formatif ou sommatif), Titre, Exercice (JSON), Mis à jour.
// Onglet vide : les exercices d'exemple du dépôt (publics) sont utilisés, et le panneau enseignant le signale.
var EXEMPLE_FORMATIFS = FORMATIFS;
var EXEMPLE_SOMMATIFS = SOMMATIFS;
var SOURCE_EXERCICES = { source: "exemples", erreurs: [] };

function lireCorriges() {
  var sh = classeur().getSheetByName(ONGLETS.CORRIGES);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().filter(function (l) { return String(l[0]).trim(); })
    .map(function (l) { return [String(l[0]).trim(), String(l[1]).trim().toLowerCase(), String(l[3])]; });
}

function chargerExercices() {
  var c = cacheScript(), lignesC = null;
  if (c) { var v = c.get("corriges"); if (v) try { lignesC = JSON.parse(v); } catch (e) { lignesC = null; } }
  if (!lignesC) {
    lignesC = lireCorriges();
    if (c) try { c.put("corriges", JSON.stringify(lignesC), 120); } catch (e) { /* trop gros : pas de cache */ }
  }
  var f = {}, s = {}, erreurs = [];
  lignesC.forEach(function (l) {
    var ex;
    try { ex = JSON.parse(l[2]); } catch (e) { erreurs.push(l[0] + " : JSON illisible"); return; }
    if (!ex || !ex.taches || !ex.taches.length || !ex.grille) { erreurs.push(l[0] + " : grille ou tâches manquantes"); return; }
    if (l[1] === "sommatif") s[l[0]] = ex; else if (l[1] === "formatif") f[l[0]] = ex; else erreurs.push(l[0] + " : type inconnu (formatif ou sommatif)");
  });
  if (Object.keys(f).length || Object.keys(s).length) {
    FORMATIFS = f; SOMMATIFS = s;
    SOURCE_EXERCICES = { source: "classeur", erreurs: erreurs };
  } else {
    FORMATIFS = EXEMPLE_FORMATIFS; SOMMATIFS = {};
    Object.keys(EXEMPLE_SOMMATIFS).forEach(function (k) { SOMMATIFS[k] = EXEMPLE_SOMMATIFS[k]; });
    SOURCE_EXERCICES = { source: "exemples", erreurs: erreurs };
  }
  ajouterTestCharge();
  chargerExercicesWeb(); // Web.gs
  chargerExercicesTheorie(); // Theorie.gs (Le matériel, Logiciels et systèmes)
}

// Épreuve fictive du test de charge (outils/test-charge.html) : même taille qu'un vrai sommatif (12 cellules),
// réponses sans rapport avec une vraie épreuve. Réservée à la classe TEST-CHARGE, jamais proposée dans le panneau.
var ID_TEST_CHARGE = "TEST-CHARGE";
function sommatifTestCharge() {
  var grille = [["Test de charge", "", "", ""], ["Ligne", "A", "B", "Total"]];
  var taches = [];
  for (var i = 3; i <= 14; i++) {
    grille.push(["Ligne " + (i - 2), i * 7, i * 3, ""]);
    taches.push({ id: "d" + i, cell: "D" + i, ref: "=SOMME(B" + i + ":C" + i + ")", mustUse: ["SOMME"], points: 1 });
  }
  return { titre: "Test de charge (fictif)", consigne: "Épreuve fictive du test de charge.", grille: grille, taches: taches, interne: true };
}
function ajouterTestCharge() { SOMMATIFS[ID_TEST_CHARGE] = sommatifTestCharge(); }

// Les exemples publics n'ont aucune réponse : sans onglet Corrigés rempli, rien n'est corrigé (ni noté au hasard).
function exigerCorrige(ex) {
  if (ex.moteur === "web") return exigerCorrigeWeb(ex); // module HTML et CSS (Web.gs)
  if (ex.moteur === "theorie") return exigerCorrigeTheorie(ex); // Theorie.gs
  var manque = (ex.taches || []).some(function (t) { return t.type === "format" ? !t.attendu : t.type === "recopie" ? !t.plage : !t.ref; });
  if (manque) throw new ErreurUtilisateur("Les corrigés de cet exercice ne sont pas encore dans le classeur : préviens ton professeur (onglet « Tableur - Corrigés »).");
}

function oublierCorriges() { var c = cacheScript(); if (c) try { c.remove("corriges"); c.remove("corriges_web"); c.remove("corriges_theorie"); } catch (e) { /* ignore */ } }

/**
 * Écrit des exercices dans l'onglet Corrigés (remplace ceux qui ont le même identifiant).
 * Appelé par le fichier privé d'import (Import-corriges.gs), jamais publié.
 * donnees = { formatifs: { id: exercice }, sommatifs: { id: exercice } }
 */
function importerCorriges(donnees) {
  var sh = onglet(ONGLETS.CORRIGES);
  var existants = {};
  lignes(ONGLETS.CORRIGES).forEach(function (l, i) { if (l[0]) existants[String(l[0])] = i + 2; });
  var n = 0;
  [["formatif", donnees.formatifs || {}], ["sommatif", donnees.sommatifs || {}]].forEach(function (x) {
    Object.keys(x[1]).forEach(function (id) {
      var ex = x[1][id];
      var ligne = [id, x[0], ex.titre || "", JSON.stringify(ex), new Date()];
      if (existants[id]) sh.getRange(existants[id], 1, 1, 5).setValues([ligne]);
      else { sh.appendRow(ligne); existants[id] = sh.getLastRow(); }
      n++;
    });
  });
  oublier(ONGLETS.CORRIGES); oublierCorriges();
  proteger(sh);
  return n;
}

// Onglet caché et protégé (seul le propriétaire du classeur peut le modifier).
function proteger(sh) {
  try { sh.hideSheet(); } catch (e) { /* ignore */ }
  try {
    var p = sh.protect().setDescription("Corrigés : ne pas partager");
    if (p.removeEditors && typeof Session !== "undefined") { p.removeEditors(p.getEditors()); p.addEditor(Session.getEffectiveUser()); }
  } catch (e) { /* ignore */ }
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

// Publication des résultats : liste « épreuve:classe » (classe * = toutes). L'ancien PublierResultats=OUI publie tout.
function publications(cfg) {
  if (String(cfg.PublierResultats).toUpperCase() === "OUI") return Object.keys(SOMMATIFS).map(function (k) { return k + ":*"; });
  return String(cfg.ResultatsPublies || "").split(/[,\s]+/).filter(function (x) { return /^[^:]+:.+$/.test(x); });
}
function estPublie(cfg, exId, classe) {
  var l = publications(cfg);
  return l.indexOf(exId + ":*") >= 0 || l.indexOf(exId + ":" + String(classe).replace(/[,\s:]/g, "")) >= 0;
}

function actionAdminPublication(req) {
  exigerProf(req);
  var cfg = lireConfig();
  var exId = String(req.exId || "");
  if (!SOMMATIFS[exId]) throw new ErreurUtilisateur("Épreuve inconnue.");
  var classe = String(req.classe || "*").replace(/[,\s:]/g, "") || "*";
  var l = publications(cfg).filter(function (x) { return x !== exId + ":" + classe && (classe !== "*" || x.indexOf(exId + ":") !== 0); });
  if (req.publier) l.push(exId + ":" + classe);
  return avecVerrou(function () {
    ecrireConfig("ResultatsPublies", l.join(", "));
    if (String(cfg.PublierResultats).toUpperCase() === "OUI") ecrireConfig("PublierResultats", "NON");
    var qui = classe === "*" ? "toutes les classes" : "la classe " + classe;
    return { ok: true, publications: l, message: (req.publier ? "Résultats de « " + SOMMATIFS[exId].titre + " » publiés pour " : "Résultats de « " + SOMMATIFS[exId].titre + " » masqués pour ") + qui + "." };
  });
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

// Connexion : seul moment où le code personnel circule. Le serveur rend un jeton de session aléatoire ;
// le navigateur ne garde que ce jeton (jamais le code). Le jeton est lié au PC (poste), vaut SESSION_S secondes
// après la dernière activité et un élève n'a qu'une session à la fois (une nouvelle connexion coupe l'ancienne).
var SESSION_S = 7200;

function posteDe(req) { return String(req.poste || "inconnu").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40); }

function identifierParCode(req) {
  var c = cacheScript();
  var poste = "p_" + posteDe(req);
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

function ErreurSession(type) {
  this.session = type;
  this.messageUtilisateur = type === "remplacee"
    ? "Quelqu'un s'est connecté avec ton code sur un autre ordinateur. Reconnecte-toi ; si ce n'était pas toi, préviens ton professeur."
    : "Ta session a expiré. Reconnecte-toi avec ton code.";
  this.stack = this.messageUtilisateur;
}

function jetonPropre(v) { return String(v || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 80); }

function nouveauJeton() {
  if (typeof Utilities !== "undefined" && Utilities.getUuid) return (Utilities.getUuid() + Utilities.getUuid()).replace(/[^A-Za-z0-9]/g, "");
  return genererCode(40, {});
}

function secretSession() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty("secret_session");
  if (!s) { s = genererCode(24, {}); props.setProperty("secret_session", s); }
  return s;
}

// Identifiant local (clés de stockage du navigateur) : dérivé du code avec un secret du serveur, impossible à remonter.
function idLocalPour(code) {
  var s = secretSession();
  return "s-" + graine(s + "|" + code).toString(36) + graine(code + "|" + s).toString(36);
}

// Les sessions vivent dans le cache (rapide) ET dans les propriétés du script (durables) : Google peut vider son cache
// avant les 2 h prévues, la session est alors retrouvée dans les propriétés et l'élève n'est pas renvoyé à la connexion.
// La copie durable n'est réécrite que toutes les 10 minutes (prolongation), pour limiter les écritures.
var SESSION_REECRITURE_S = 600;
function sessionDurable(cle) {
  try {
    var v = PropertiesService.getScriptProperties().getProperty(cle);
    if (!v) return null;
    var o = JSON.parse(v);
    return o && Date.now() - Number(o.t || 0) < SESSION_S * 1000 ? o : null;
  } catch (e) { return null; }
}
function ecrireSessionDurable(cle, o) {
  try { o.t = Date.now(); PropertiesService.getScriptProperties().setProperty(cle, JSON.stringify(o)); } catch (e) { /* le cache suffit */ }
}
function oublierSessionDurable(cle) { try { PropertiesService.getScriptProperties().deleteProperty(cle); } catch (e) { /* ignore */ } }
// De temps en temps (1 connexion sur 20) : les sessions expirées sont effacées des propriétés.
function purgerSessions() {
  try {
    var props = PropertiesService.getScriptProperties(), toutes = props.getProperties(), limite = Date.now() - SESSION_S * 1000;
    Object.keys(toutes).forEach(function (k) {
      if (k.indexOf("jt_") !== 0 && k.indexOf("js_") !== 0) return;
      var t = 0;
      try { t = Number(JSON.parse(toutes[k]).t || 0); } catch (e) { t = 0; }
      if (t < limite) props.deleteProperty(k);
    });
  } catch (e) { /* ignore */ }
}

function ouvrirSession(u, req) {
  var c = cacheScript();
  if (!c) throw new Error("CacheService indisponible");
  var jeton = nouveauJeton();
  var s = { c: u.code, p: posteDe(req), r: u.role };
  c.put("jt_" + jeton, JSON.stringify(s), SESSION_S);
  ecrireSessionDurable("jt_" + jeton, s);
  if (u.role === "eleve") { // l'ancienne session de cet élève n'est plus valable
    c.put("js_" + u.code, jeton, SESSION_S);
    ecrireSessionDurable("js_" + u.code, { j: jeton });
  }
  if (Math.random() < 0.05) purgerSessions();
  return jeton;
}

function identifier(req) {
  if (String(req.action || "") === "connexion") return identifierParCode(req);
  var j = jetonPropre(req.jeton), c = cacheScript();
  if (!j || !c) throw new ErreurSession("expiree");
  var brut = c.get("jt_" + j), durable = null;
  if (!brut) { // cache vidé par Google : la copie durable prend le relais
    durable = sessionDurable("jt_" + j);
    if (!durable) throw new ErreurSession("expiree");
    brut = JSON.stringify({ c: durable.c, p: durable.p, r: durable.r });
  }
  var s;
  try { s = JSON.parse(brut); } catch (e) { throw new ErreurSession("expiree"); }
  if (s.p !== posteDe(req)) throw new ErreurSession("expiree"); // jeton recopié sur un autre PC
  if (s.r === "eleve") {
    var actuel = c.get("js_" + s.c);
    if (!actuel) { var d = sessionDurable("js_" + s.c); actuel = d ? d.j : null; }
    if (actuel && actuel !== j) throw new ErreurSession("remplacee");
  }
  var u = trouverUtilisateur(s.c);
  if (!u || u.role !== s.r) throw new ErreurSession("expiree"); // élève désactivé, code enseignant changé…
  // Session glissante : chaque action la prolonge (copie durable réécrite toutes les 10 minutes seulement).
  try { c.put("jt_" + j, brut, SESSION_S); if (s.r === "eleve") c.put("js_" + s.c, j, SESSION_S); } catch (e) { /* ignore */ }
  var tDurable = durable ? Number(durable.t) : Number(c.get("jd_" + j) || 0);
  if (!tDurable || Date.now() - tDurable > SESSION_REECRITURE_S * 1000) {
    ecrireSessionDurable("jt_" + j, { c: s.c, p: s.p, r: s.r });
    if (s.r === "eleve") ecrireSessionDurable("js_" + s.c, { j: j });
    try { c.put("jd_" + j, String(Date.now()), SESSION_S); } catch (e) { /* ignore */ }
  }
  u.jeton = j;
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
  var u = req.jeton && !req.code ? exigerEleve({ jeton: req.jeton, poste: req.poste, action: "rafraichir" }) : exigerEleve(req);
  var reponse = { ok: true, role: u.role, prenom: u.prenom, nom: u.nom, classe: u.classe };
  // Nouvelle connexion avec le code : nouveau jeton. Rafraîchissement avec le jeton : on garde le même.
  if (!u.jeton) { reponse.jeton = ouvrirSession(u, req); reponse.idLocal = idLocalPour(u.code); }
  if (u.role === "eleve") { reponse.progression = progressionFormatif(u.code); reponse.activites = progressionActivites(u.code); reponse.essaisMax = parseInt(lireConfig().EssaisMaxFormatif, 10) || 0; reponse.remediation = remediationEleve(u.code); }
  return reponse;
}

function actionDeconnexion(req) {
  var j = jetonPropre(req.jeton), c = cacheScript();
  if (j && c) {
    var brut = c.get("jt_" + j);
    if (!brut) { var d = sessionDurable("jt_" + j); if (d) brut = JSON.stringify(d); }
    if (brut) {
      try {
        var s = JSON.parse(brut);
        if (c.get("js_" + s.c) === j) c.remove("js_" + s.c);
        var dj = sessionDurable("js_" + s.c);
        if (dj && dj.j === j) oublierSessionDurable("js_" + s.c);
      } catch (e) { /* ignore */ }
      c.remove("jt_" + j); c.remove("jd_" + j);
    }
    oublierSessionDurable("jt_" + j);
  }
  return { ok: true };
}

function essaisPermis(cfg, code, exId, props) {
  var max = parseInt(cfg.EssaisMaxFormatif, 10);
  if (!(max > 0)) return 0;
  var bonus = Number((props || PropertiesService.getScriptProperties()).getProperty("bonus_" + exId + "_" + code) || 0);
  return max + bonus;
}

function progressionFormatif(code) {
  var p = {};
  // Tous les modules : les identifiants ne se recouvrent pas (calc-…, web-…, mat-…, log-…)
  var toutes = [];
  ongletsTous("formatif").forEach(function (o) { toutes = toutes.concat(lignesEleve(o, code)); });
  toutes.forEach(function (l) {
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
  var toutes = [];
  ongletsTous("progression").forEach(function (o) { toutes = toutes.concat(lignesEleve(o, code)); });
  toutes.forEach(function (l) {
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
  // Seul entrainement.valider (recorrection serveur) peut marquer un entraînement réussi.
  if (type === "entrainement" && etat === "reussi") etat = "commence";
  var idEnvoi = idEnvoiPropre(req.idEnvoi);
  return avecEleve(u, function () {
    if (!ligneEnvoi(ongletProgression(exId), COL.PROGRESSION_ID, idEnvoi)) {
      ajouterLigne(ongletProgression(exId), [new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, exId, type, etat,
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
  if (estExerciceWeb(req.exId)) return actionWebFormatifSoumettre(req); // module HTML et CSS (Web.gs)
  if (estExerciceTheorie(req.exId)) return actionTheorieFormatifSoumettre(req); // Theorie.gs
  var u = exigerEleve(req);
  var ex = FORMATIFS[req.exId];
  if (!ex) throw new ErreurUtilisateur("Exercice inconnu.");
  exigerCorrige(ex);
  var reponses = nettoyerReponses(req.reponses, ex.taches);
  var grille = CalcEngine.gridFromRows(ex.grille, ex.origine || "A1");
  var correction = CalcEngine.gradeAll(ex.taches, reponses, grille, { variants: 3, seed: graine(req.exId), format: nettoyerMiseEnForme(req.miseEnForme) });
  var idEnvoi = idEnvoiPropre(req.idEnvoi);

  var rep = avecEleve(u, function () {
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
    var r = reponseFormatif(correction, score, valide, essai, valide ? penalite : 0);
    r.essaisMax = essaisMax;
    // Cartes à collectionner : booster à la première validation (premium si parfait au premier essai, sans indice)
    r.gains = valide && !prog.valide && u.role === "eleve" ? gainsReussite(u, req.exId, essai === 1 && !prog.indice ? "premium" : "formatif") : [];
    return r;
  });
  // Remédiation (Remediation.gs) : compétences à revoir après cet essai, avec les entraînements et cartes conseillés (lecture seule)
  if (!rep.gains) rep.gains = [];
  rep.remediation = u.role === "eleve" ? remediationEleve(u.code) : [];
  return rep;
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
  if (estExerciceWeb(req.exId)) return actionWebFormatifIndice(req); // module HTML et CSS (Web.gs)
  if (estExerciceTheorie(req.exId)) return actionTheorieFormatifIndice(req); // Theorie.gs
  var u = exigerEleve(req);
  var ex = FORMATIFS[req.exId];
  if (!ex) throw new ErreurUtilisateur("Exercice inconnu.");
  if (u.role === "eleve") {
    avecEleve(u, function () {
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
    codeEpreuveRequis: codeEpreuveExige(cfg) && !(u.role === "eleve" && aCommence(u.code, exId)),
    commence: u.role === "eleve" && aCommence(u.code, exId),
    dejaRendu: u.role === "eleve" ? copieRendue(u.code, exId) : false,
    resultatsPublies: estPublie(cfg, exId, u.classe),
    preparation: (function () {
      var prog = u.role === "eleve" ? progressionFormatif(u.code) : {};
      return formatifsDuSommatif(exId).map(function (id) {
        return { id: id, titre: FORMATIFS[id].titre, valide: !!(prog[id] && prog[id].valide) };
      });
    })(),
  };
}

// ---------------------------------------------------------------------------
// Code d'épreuve (change toutes les 3 minutes) et journal des connexions au sommatif
// ---------------------------------------------------------------------------
function codeEpreuveExige(cfg) { return String(cfg.CodeEpreuve === undefined || cfg.CodeEpreuve === "" ? "OUI" : cfg.CodeEpreuve).toUpperCase() !== "NON"; }

function aCommence(code, exId) { return !!PropertiesService.getScriptProperties().getProperty("debut_" + exId + "_" + code); }

function codeEpreuvePour(secret, fenetre) {
  var h = graine(secret + "|" + fenetre), s = "";
  for (var i = 0; i < 4; i++) { s += ALPHABET_CODE.charAt(h % ALPHABET_CODE.length); h = Math.floor(h / ALPHABET_CODE.length); }
  return s;
}

function secretEpreuve() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty("secret_epreuve");
  if (!s) { s = genererCode(16, {}); props.setProperty("secret_epreuve", s); }
  return s;
}

function codeEpreuveActuel() {
  var maintenant = Date.now(), periode = CODE_EPREUVE_PERIODE_S * 1000;
  var fenetre = Math.floor(maintenant / periode);
  return { code: codeEpreuvePour(secretEpreuve(), fenetre), resteS: Math.ceil(((fenetre + 1) * periode - maintenant) / 1000), periodeS: CODE_EPREUVE_PERIODE_S };
}

function codeEpreuveValide(saisi) {
  var c = normaliserCode(saisi);
  if (c.length !== 4) return false;
  var maintenant = Date.now(), periode = CODE_EPREUVE_PERIODE_S * 1000;
  var fenetre = Math.floor(maintenant / periode), secret = secretEpreuve();
  if (c === codeEpreuvePour(secret, fenetre)) return true;
  return maintenant - fenetre * periode < CODE_EPREUVE_GRACE_S * 1000 && c === codeEpreuvePour(secret, fenetre - 1);
}

function verifierCodeEpreuveEleve(u, exId, req) {
  var c = cacheScript(), cle = "ce_" + u.code;
  var echecs = c ? Number(c.get(cle) || 0) : 0;
  if (echecs >= CODE_EPREUVE_ESSAIS) throw new ErreurUtilisateur("Trop de codes d'épreuve faux. Attends 3 minutes, puis tape le code affiché au tableau.");
  if (codeEpreuveValide(req.codeEpreuve)) return;
  if (c) try { c.put(cle, String(echecs + 1), CODE_EPREUVE_PERIODE_S); } catch (e) { /* ignore */ }
  noterConnexion(u, exId, "Code d'épreuve faux", req.poste);
  throw new ErreurUtilisateur(String(req.codeEpreuve || "").trim() ? "Code d'épreuve incorrect ou périmé. Tape le code affiché au tableau en ce moment." : "Tape le code d'épreuve affiché au tableau.");
}

function noterConnexion(u, exId, evenement, poste) {
  try {
    ajouterLigne(ongletConnexions(exId), [new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, exId, evenement,
      String(poste || "inconnu").replace(/[^A-Za-z0-9-]/g, "").slice(0, 12)]);
  } catch (e) { /* le journal ne doit jamais empêcher de commencer */ }
}

function actionAdminCodeEpreuve(req) {
  exigerProf(req);
  var cfg = lireConfig();
  if (!sommatifEstOuvert(cfg) || !codeEpreuveExige(cfg)) return { ok: true, codeEpreuve: null };
  return { ok: true, codeEpreuve: codeEpreuveActuel() };
}

// Qui s'est connecté à l'épreuve, quand et depuis quel PC ; qui ne s'est jamais connecté (classes concernées).
// « PC partagé » : le même navigateur a servi à au moins 2 élèves pendant cette épreuve (PC de classe, en général).
function connexionsSommatif(exId, eleves) {
  var parCode = {}, elevesParPoste = {};
  lignes(ongletConnexions(exId)).forEach(function (l) {
    if (String(l[5]) !== exId) return;
    var code = normaliserCode(l[1]), poste = String(l[7] || "inconnu"), quand = l[0] instanceof Date ? l[0] : new Date(l[0]);
    var e = parCode[code] || (parCode[code] = { code: formaterCode(code), nom: String(l[2]), prenom: String(l[3]), classe: String(l[4]), premiere: quand, derniere: quand, connexions: 0, codesFaux: 0, refus: 0, sansCle: 0, ouvertSansCle: false, postes: {} });
    if (quand < e.premiere) e.premiere = quand;
    if (quand > e.derniere) e.derniere = quand;
    var ev = String(l[6]);
    if (ev === "Code d'épreuve faux") e.codesFaux++;
    else if (ev === "Refusé : autre PC") e.refus++;
    else if (ev === "Refusé : PC sans clé") e.sansCle++;
    else if (ev === "Changement de PC autorisé" || ev === "Nouveau PC enregistré") return;
    else if (ev === "Ouverture sans clé autorisée") return;
    else { if (/sans clé/.test(ev)) e.ouvertSansCle = true; e.connexions++; e.postes[poste] = true; (elevesParPoste[poste] = elevesParPoste[poste] || {})[code] = true; }
  });
  var rendus = {};
  lignes(ongletSommatif(exId)).forEach(function (l) { if (String(l[5]) === exId) rendus[normaliserCode(l[1])] = String(l[17] || "Élève"); });
  var classes = {};
  var liste = Object.keys(parCode).map(function (code) {
    var e = parCode[code];
    classes[e.classe] = true;
    var postes = Object.keys(e.postes);
    var partage = postes.some(function (p) { return p !== "inconnu" && Object.keys(elevesParPoste[p] || {}).length > 1; });
    return { code: e.code, nom: e.nom, prenom: e.prenom, classe: e.classe, premiere: e.premiere.toISOString(), derniere: e.derniere.toISOString(),
      connexions: e.connexions, codesFaux: e.codesFaux, refusAutrePC: e.refus, refusSansCle: e.sansCle, sansCle: e.ouvertSansCle, sansCleAutorise: !!PropertiesService.getScriptProperties().getProperty("sanscle_" + exId + "_" + code), liePC: !!cleStockee(exId, code), nbPostes: postes.length, pc: !postes.length ? "—" : partage ? "PC partagé" : "PC utilisé par lui seul",
      copie: rendus[code] || "" };
  }).sort(function (a, b) { return a.premiere < b.premiere ? -1 : 1; });
  var jamais = eleves.filter(function (l) { return classes[String(l[3])] && String(l[4]).toUpperCase() !== "NON" && !(parCode[normaliserCode(l[0])] && parCode[normaliserCode(l[0])].connexions); })
    .map(function (l) { return { code: formaterCode(normaliserCode(l[0])), nom: String(l[1]), prenom: String(l[2]), classe: String(l[3]) }; });
  return { eleves: liste, jamaisConnectes: jamais };
}

function copieRendue(code, exId) {
  return lignes(ongletSommatif(exId)).some(function (l) { return normaliserCode(l[1]) === code && String(l[5]) === exId; });
}

// ---------------------------------------------------------------------------
// Sommatif lié au PC de départ
// cle_<ex>_<code> = {kid, x, y} : partie publique de la clé créée par le navigateur au début de l'épreuve.
// kid_<kid> = "<code>|<ex>" : retrouve l'élève par sa clé, même si son jeton a expiré (la copie part toujours).
// ---------------------------------------------------------------------------
var MESSAGE_SANS_CLE = "Ce navigateur ne peut pas protéger ton épreuve (navigateur trop ancien ou navigation privée). Ouvre la plateforme dans Chrome, Edge ou Firefox à jour, en fenêtre normale, ou demande à ton professeur d'autoriser ce PC.";
var MESSAGE_AUTRE_PC = "Ton épreuve a commencé sur un autre ordinateur : retourne sur celui-là, ou demande à ton professeur d'autoriser le changement de PC.";

function kidPropre(v) { return String(v || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40); }

function cleStockee(exId, code) {
  var v = PropertiesService.getScriptProperties().getProperty("cle_" + exId + "_" + code);
  if (!v) return null;
  try { return JSON.parse(v); } catch (e) { return null; }
}

function signatureValide(cle, message, sig) {
  if (!cle || !sig) return false;
  // Moteur sans BigInt (ne devrait pas arriver) : le kid, secret gardé sur le PC, sert de preuve.
  if (!CryptoEpreuve.disponible) return true;
  try { return CryptoEpreuve.verifier(cle.x, cle.y, message, String(sig)); } catch (e) { return false; }
}

function oublierCle(exId, code) {
  var props = PropertiesService.getScriptProperties();
  var cle = cleStockee(exId, code);
  if (cle && cle.kid) props.deleteProperty("kid_" + cle.kid);
  props.deleteProperty("cle_" + exId + "_" + code);
  return !!cle;
}

// Renvoie true si l'épreuve est liée à une clé (cas normal), false si le navigateur n'en a pas (très vieux navigateur).
function lierPC(u, exId, req, reprise) {
  var kid = kidPropre(req.kid), cle = cleStockee(exId, u.code);
  var preuve = "ouvrir|" + exId + "|" + kid + "|" + u.jeton;
  if (cle) {
    if (kid === cle.kid && signatureValide(cle, preuve, req.sig)) return true;
    noterConnexion(u, exId, "Refusé : autre PC", req.poste);
    throw new ErreurUtilisateur(MESSAGE_AUTRE_PC);
  }
  // Pas encore de clé (début, ou changement de PC autorisé par le professeur) : celle de ce PC est enregistrée.
  if (!kid || !req.cle || !CryptoEpreuve.clePublique(req.cle.x, req.cle.y)) {
    // Navigateur sans clé (trop ancien, navigation privée…) ou requête trafiquée : refusé, sauf accord du professeur.
    if (PropertiesService.getScriptProperties().getProperty("sanscle_" + exId + "_" + u.code)) return false;
    noterConnexion(u, exId, "Refusé : PC sans clé", req.poste);
    throw new ErreurUtilisateur(MESSAGE_SANS_CLE);
  }
  var nouvelle = { kid: kid, x: String(req.cle.x), y: String(req.cle.y) };
  if (!signatureValide(nouvelle, preuve, req.sig)) throw new ErreurUtilisateur("La clé de cet ordinateur n'a pas pu être vérifiée. Recharge la page puis réessaie.");
  var props = PropertiesService.getScriptProperties();
  props.setProperty("cle_" + exId + "_" + u.code, JSON.stringify(nouvelle));
  props.setProperty("kid_" + kid, u.code + "|" + exId);
  if (reprise) noterConnexion(u, exId, "Nouveau PC enregistré", req.poste);
  return true;
}

// Sauvegarde et copie : l'élève est reconnu par la signature de son PC (même jeton expiré ou coupé par une
// connexion ailleurs), sinon par son jeton ; une épreuve liée à un PC refuse tout envoi non signé par ce PC.
function eleveEpreuve(req, action) {
  var exId = String(req.exId || ""), kid = kidPropre(req.kid);
  var props = PropertiesService.getScriptProperties();
  if (kid) {
    var lien = String(props.getProperty("kid_" + kid) || "").split("|");
    if (lien.length === 2 && lien[1] === exId) {
      var parCle = trouverUtilisateur(lien[0]);
      if (parCle && parCle.role === "eleve") {
        if (req.ping || props.getProperty("rendu_" + exId + "_" + parCle.code) === "fait") return parCle;
        var cle = cleStockee(exId, parCle.code);
        if (cle && cle.kid === kid && signatureValide(cle, action + "|" + exId + "|" + kid + "|" + String(req.contenu || ""), req.sig)) return parCle;
      }
    }
  }
  var u = exigerEleve(req);
  if (u.role === "eleve" && !req.ping && cleStockee(exId, u.code) && props.getProperty("rendu_" + exId + "_" + u.code) !== "fait") {
    noterConnexion(u, exId, "Refusé : autre PC", req.poste);
    throw new ErreurUtilisateur(MESSAGE_AUTRE_PC);
  }
  return u;
}

// Contenu signé : le navigateur envoie le texte JSON exact qu'il a signé.
function contenuEpreuve(req) {
  if (req.contenu === undefined) return req;
  var t = String(req.contenu);
  if (t.length > 300000) throw new ErreurUtilisateur("Copie trop volumineuse.");
  try { return JSON.parse(t) || {}; } catch (e) { throw new ErreurUtilisateur("Copie illisible."); }
}

function actionAdminChangerPC(req) {
  exigerProf(req);
  var code = normaliserCode(req.cible);
  var exId = String(req.exId || lireConfig().SommatifActif || "");
  var u = trouverUtilisateur(code);
  if (!u || u.role !== "eleve") throw new ErreurUtilisateur("Élève inconnu.");
  if (!oublierCle(exId, code)) return { ok: true, message: u.prenom + " n'est lié à aucun PC pour cette épreuve." };
  noterConnexion(u, exId, "Changement de PC autorisé", "prof");
  return { ok: true, message: u.prenom + " " + u.nom + " peut reprendre l'épreuve sur un autre ordinateur (son travail sauvegardé le suit)." };
}

// Élève dont le navigateur ne sait pas créer de clé : le professeur peut l'autoriser à composer sans (à surveiller).
function actionAdminSansCle(req) {
  exigerProf(req);
  var code = normaliserCode(req.cible);
  var exId = String(req.exId || lireConfig().SommatifActif || "");
  var u = trouverUtilisateur(code);
  if (!u || u.role !== "eleve") throw new ErreurUtilisateur("Élève inconnu.");
  PropertiesService.getScriptProperties().setProperty("sanscle_" + exId + "_" + code, "1");
  noterConnexion(u, exId, "Ouverture sans clé autorisée", "prof");
  return { ok: true, message: u.prenom + " " + u.nom + " peut commencer l'épreuve sans clé : son épreuve ne sera liée à aucun PC, garde un œil sur lui." };
}

function actionSommatifOuvrir(req) {
  var u = exigerEleve(req);
  var cfg = lireConfig();
  var exId = String(cfg.SommatifActif || "");
  var s = SOMMATIFS[exId];
  if (!s || (exId === ID_TEST_CHARGE && u.role === "eleve" && u.classe !== ID_TEST_CHARGE)) throw new ErreurUtilisateur("Aucune épreuve n'est programmée.");
  exigerCorrige(s);
  if (u.role === "eleve") {
    if (!sommatifEstOuvert(cfg)) throw new ErreurUtilisateur("L'épreuve n'est pas ouverte. Attends le signal de ton professeur.");
    if (copieRendue(u.code, exId)) throw new ErreurUtilisateur("Tu as déjà rendu cette épreuve.");
    var props = PropertiesService.getScriptProperties();
    var cle = "debut_" + exId + "_" + u.code;
    var reprise = !!props.getProperty(cle);
    // Le code d'épreuve n'est demandé que pour commencer : une reprise (coupure, page rechargée) n'en a pas besoin.
    if (!reprise && codeEpreuveExige(cfg)) verifierCodeEpreuveEleve(u, exId, req);
    // L'épreuve est liée au PC où elle a commencé : seule sa clé (non extractable) peut la reprendre.
    var lie = lierPC(u, exId, req, reprise);
    if (!reprise) props.setProperty(cle, new Date().toISOString());
    noterConnexion(u, exId, (reprise ? "Reprise" : "Début de l'épreuve") + (lie ? "" : " (PC sans clé)"), req.poste);
  }
  // Module HTML et CSS : projet de départ et consignes, SANS les critères de correction (Web.gs)
  if (s.moteur === "web") return ouvrirSommatifWeb(u, exId, s, cfg);
  if (s.moteur === "theorie") return ouvrirSommatifTheorie(u, exId, s, cfg); // Theorie.gs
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
  var data = lignes(ongletBrouillons(exId));
  for (var i = 0; i < data.length; i++) {
    if (normaliserCode(data[i][0]) === code && String(data[i][1]) === exId) {
      try { return { reponses: JSON.parse(data[i][2] || "{}"), miseEnForme: JSON.parse(data[i][3] || "{}"), le: data[i][4], journal: lireJournal(data[i][5]) }; } catch (e) { return null; }
    }
  }
  return null;
}

// Journal de l'épreuve (sorties d'onglet, collages) : envoyé à chaque sauvegarde, pour que le professeur le voie en
// direct et qu'il reste connu si la copie est ramassée. Les compteurs ne font que monter (page rechargée : on garde le max).
function lireJournal(v) {
  var j = {};
  try { j = typeof v === "string" ? JSON.parse(v || "{}") : (v || {}); } catch (e) { j = {}; }
  return { sortiesOnglet: Math.max(0, Math.min(9999, Math.floor(Number(j && j.sortiesOnglet) || 0))), collages: Math.max(0, Math.min(9999, Math.floor(Number(j && j.collages) || 0))) };
}
function fusionJournal(a, b) {
  a = lireJournal(a); b = lireJournal(b);
  return { sortiesOnglet: Math.max(a.sortiesOnglet, b.sortiesOnglet), collages: Math.max(a.collages, b.collages) };
}

// Sauvegarde régulière de la copie en cours dans le classeur (reprise après une coupure ou sur un autre PC).
function actionSommatifSauver(req) {
  var u = eleveEpreuve(req, "sauver");
  var exId = String(req.exId || "");
  var s = SOMMATIFS[exId];
  if (!s) throw new ErreurUtilisateur("Épreuve inconnue.");
  var cfgS = lireConfig();
  var limite = finSommatif(cfgS);
  // Chaque sauvegarde renvoie l'heure limite actuelle : « +5 min » ou une fermeture anticipée arrivent ainsi chez l'élève.
  var etat = { ok: true, fin: limite ? limite.toISOString() : "", maintenant: new Date().toISOString(), ouvert: String(cfgS.EtatSommatif).toUpperCase() === "OUVERT" && String(cfgS.SommatifActif) === exId };
  var avec = function (o) { Object.keys(o).forEach(function (k) { etat[k] = o[k]; }); return etat; };
  if (u.role !== "eleve") return avec({ enregistre: false });
  if (limite && new Date() > limite) return avec({ enregistre: false, delaiDepasse: true });
  // Signe de vie : aucune lecture ni écriture d'onglet (toute la classe en envoie un toutes les 30 s).
  if (req.ping) return avec({ enregistre: false, ping: true });
  if (copieRendue(u.code, exId)) return avec({ enregistre: false, dejaRendu: true });
  var d = contenuEpreuve(req);
  var reponses = s.moteur === "web" ? projetPourCellule(d.reponses) : s.moteur === "theorie" ? reponsesTheoriePourCellule(s, d.reponses) : JSON.stringify(nettoyerReponses(d.reponses, s.taches));
  var mef = s.moteur === "web" || s.moteur === "theorie" ? "{}" : JSON.stringify(nettoyerMiseEnForme(d.miseEnForme));
  // Ligne déjà créée : chaque élève n'écrit que sur sa ligne, sans verrou (les lignes de cet onglet ne sont jamais
  // supprimées pendant une épreuve). Le verrou ne sert qu'à créer la ligne la première fois.
  var sh = onglet(ongletBrouillons(exId));
  var ancien = null;
  var trouver = function () {
    var data = lignes(ongletBrouillons(exId));
    for (var i = 0; i < data.length; i++) if (normaliserCode(data[i][0]) === u.code && String(data[i][1]) === exId) { ancien = data[i][5]; return i + 2; }
    return 0;
  };
  var ligne = trouver();
  var jrn = function () { return JSON.stringify(fusionJournal(ancien, d.journal)); };
  if (ligne) { sh.getRange(ligne, 3, 1, 4).setValues([[reponses, mef, new Date(), jrn()]]); return avec({ enregistre: true }); }
  return avecVerrou(function () {
    var l = trouver();
    if (l) sh.getRange(l, 3, 1, 4).setValues([[reponses, mef, new Date(), jrn()]]);
    else ajouterLigne(ongletBrouillons(exId), [formaterCode(u.code), exId, reponses, mef, new Date(), jrn()]);
    return avec({ enregistre: true });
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
  if (s.moteur === "web") return corrigerWeb(s.taches, reponses || {});
  if (s.moteur === "theorie") return corrigerTheorie(s.taches, reponses || {}); // Theorie.gs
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
  var u = eleveEpreuve(req, "rendre");
  var cfg = lireConfig();
  var exId = String(req.exId || "");
  var s = SOMMATIFS[exId];
  if (!s) throw new ErreurUtilisateur("Épreuve inconnue.");
  if (u.role !== "eleve") return { ok: true, message: "Mode test enseignant : copie non enregistrée." };
  var props = PropertiesService.getScriptProperties();
  var debutIso = props.getProperty("debut_" + exId + "_" + u.code);
  if (!debutIso) throw new ErreurUtilisateur("Épreuve non commencée.");
  var version = versionPour(u.code, exId, s);
  var d = contenuEpreuve(req);
  var correction = corrigerCopie(s, exId, d.reponses, d.miseEnForme, version);
  var brouillon = lireBrouillon(u.code, exId);
  var journal = fusionJournal(d.journal, brouillon && brouillon.journal);
  var idEnvoi = idEnvoiPropre(req.idEnvoi);
  var limite = finSommatif(cfg);
  var recu = { ok: true, enregistre: true, message: "Ta copie a bien été reçue par ton professeur." };
  // Toute la classe peut rendre à la même seconde : le verrou ne sert qu'à réserver la copie (une propriété, quelques ms) ;
  // la correction et l'écriture dans le classeur se font en parallèle, hors verrou.
  var cleRendu = "rendu_" + exId + "_" + u.code;
  var etatRendu = props.getProperty(cleRendu);
  if (etatRendu === "fait") return recu;
  if (!etatRendu && copieRendue(u.code, exId)) { props.setProperty(cleRendu, "fait"); return recu; }
  var reserve = avecVerrou(function () {
    var v = props.getProperty(cleRendu);
    if (v === "fait") return "fait";
    if (v && Date.now() - Number(String(v).split(":")[1] || 0) < 90000) return "encours";
    props.setProperty(cleRendu, "encours:" + Date.now());
    return "ok";
  }, true);
  if (reserve === "fait") return recu;
  if (reserve === "encours") { var e = new Error("copie en cours d'enregistrement"); throw e; } // erreur temporaire : le navigateur réessaie
  try {
    var maintenant = new Date();
    // La copie part à l'heure limite ; une tolérance couvre le réseau. Au-delà, elle est gardée mais signalée au professeur.
    var remise = d.auto ? "Automatique (heure limite)" : "Élève";
    var fin = maintenant;
    if (limite && maintenant > limite) {
      var retard = Math.round((maintenant - limite) / 60000);
      if (retard > TOLERANCE_MIN) remise = "Hors délai (+" + retard + " min)";
      else { fin = limite; if (retard >= 1) remise += " (reçue +" + retard + " min, tolérée)"; }
    }
    ajouterLigne(ongletSommatif(exId), ligneCopie(u, exId, correction, new Date(debutIso), fin, journal, idEnvoi, remise, version));
  } catch (err) {
    props.deleteProperty(cleRendu); // rien n'est écrit : le prochain essai pourra écrire la copie
    throw err;
  }
  props.setProperty(cleRendu, "fait");
  // La clé publique ne sert plus (kid_ est gardé : un renvoi de la même copie est reconnu et ignoré).
  props.deleteProperty("cle_" + exId + "_" + u.code);
  // Aucun score n'est renvoyé à l'élève.
  return recu;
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
    lignes(ongletBrouillons(exId)).forEach(function (b) {
      var code = normaliserCode(b[0]);
      if (String(b[1]) !== exId || !eleves[code] || props.getProperty("rendu_" + exId + "_" + code) || copieRendue(code, exId)) return;
      var debutIso = props.getProperty("debut_" + exId + "_" + code);
      if (!debutIso) return;
      var reponses = {}, mef = {};
      try { reponses = JSON.parse(b[2] || "{}"); mef = JSON.parse(b[3] || "{}"); } catch (e) { /* brouillon illisible : copie vide */ }
      var version = versionPour(code, exId, s);
      var correction = corrigerCopie(s, exId, reponses, mef, version);
      var sauveLe = b[4] ? new Date(b[4]) : limite;
      ajouterLigne(ongletSommatif(exId), ligneCopie(eleves[code], exId, correction, new Date(debutIso), sauveLe < limite ? sauveLe : limite, lireJournal(b[5]), "ramassage-" + code, "Ramassée (dernière sauvegarde)", version));
      props.setProperty("rendu_" + exId + "_" + code, "fait");
      n++;
    });
  });
  return n;
}

// Déclencheur horaire (installé par initialiserClasseur) : ramasse les copies même si personne n'ouvre le panneau.
function ramasserAuto() {
  try { oublier(); chargerExercices(); ramasserCopies(); } catch (e) { journaliser("ramassage.auto", "", String(e && e.message || e)); }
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
    if (ongletsTous("corriges").indexOf(nom) >= 0) oublierCorriges();
    if (ONGLETS_INDEXES[nom]) oublierIndex();
  } catch (err) { /* ignore */ }
}

function ramasserCopiesMaintenant() {
  chargerExercices();
  var n = ramasserCopies();
  SpreadsheetApp.getUi().alert(n ? n + " copie(s) ramassée(s) depuis la dernière sauvegarde." : "Aucune copie à ramasser (heure limite pas encore dépassée de " + TOLERANCE_MIN + " minutes, ou tout le monde a rendu).");
}

function actionResultats(req) {
  var u = exigerEleve(req);
  var cfg = lireConfig();
  var publies = publications(cfg).some(function (x) { var p = x.split(":"); return p[1] === "*" || p[1] === String(u.classe).replace(/[,\s:]/g, ""); });
  var rep = { ok: true, publies: publies, formatif: progressionFormatif(u.code), activites: progressionActivites(u.code), sommatif: [], competences: competencesFormatifEleve(u.code), remediation: u.role === "eleve" ? remediationEleve(u.code) : [] };
  if (!publies) return rep;
  var copiesEleve = [];
  ongletsTous("sommatif").forEach(function (o) { copiesEleve = copiesEleve.concat(lignes(o)); });
  copiesEleve.forEach(function (l) {
    if (normaliserCode(l[1]) !== u.code || !estPublie(cfg, String(l[5]), u.classe)) return;
    var s = SOMMATIFS[String(l[5])];
    var detail = [];
    try { detail = JSON.parse(l[15]); } catch (e) { detail = []; }
    rep.sommatif.push({
      exId: String(l[5]), titre: s ? s.titre : String(l[5]), score: l[6], max: l[7], note20: l[8], note10: l[9],
      competences: competencesDeLigne(String(l[5]), l[15], {}),
      moteur: s && (s.moteur === "web" || s.moteur === "theorie") ? s.moteur : "tableur",
      details: detail.map(function (d) {
        if (s && (s.moteur === "web" || s.moteur === "theorie")) { var tw = s.taches.filter(function (x) { return x.id === d.i; })[0]; return { consigne: tw ? tw.consigne : "", ok: d.ok, conseil: d.ok ? "" : d.f }; }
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
  var toutesCopies = [];
  ongletsTous("sommatif").forEach(function (o) { toutesCopies = toutesCopies.concat(lignes(o)); });
  var copies = toutesCopies.filter(function (l) { return String(l[5]) === String(cfg.SommatifActif); });
  var copiesParEpreuve = {};
  toutesCopies.forEach(function (l) {
    var e = copiesParEpreuve[String(l[5])] || (copiesParEpreuve[String(l[5])] = {});
    var k = String(l[4]).replace(/[,\s:]/g, "");
    e[k] = (e[k] || 0) + 1;
  });
  var classes = {};
  eleves.forEach(function (l) { classes[String(l[3])] = (classes[String(l[3])] || 0) + 1; });
  return {
    ok: true,
    config: {
      SommatifActif: String(cfg.SommatifActif || ""),
      EtatSommatif: String(cfg.EtatSommatif || "FERME"),
      FinSommatif: finSommatif(cfg) ? finSommatif(cfg).toISOString() : "",
      CodeEpreuve: codeEpreuveExige(cfg) ? "OUI" : "NON",
      PublierResultats: String(cfg.PublierResultats || "NON"),
      ResultatsPublies: publications(cfg),
      UrlSite: String(cfg.UrlSite || ""),
      EssaisMaxFormatif: String(cfg.EssaisMaxFormatif === undefined ? "5" : cfg.EssaisMaxFormatif),
    },
    formatifs: Object.keys(FORMATIFS).map(function (k) { return { id: k, titre: FORMATIFS[k].titre }; }),
    tousFormatifs: tousLesFormatifs(),
    ouvert: sommatifEstOuvert(cfg),
    maintenant: new Date().toISOString(),
    ramassees: ramassees,
    sommatifs: Object.keys(SOMMATIFS).filter(function (k) { return !SOMMATIFS[k].interne || k === String(cfg.SommatifActif); }).map(function (k) { return { id: k, titre: SOMMATIFS[k].titre }; }),
    nbEleves: eleves.length,
    classes: classes,
    copiesParEpreuve: copiesParEpreuve,
    copiesRendues: copies.length,
    preparation: preparationClasse(String(cfg.SommatifActif || ""), eleves),
    suivi: suiviSommatif(String(cfg.SommatifActif || ""), eleves),
    connexions: connexionsSommatif(String(cfg.SommatifActif || ""), eleves),
    codeEpreuve: sommatifEstOuvert(cfg) && codeEpreuveExige(cfg) ? codeEpreuveActuel() : null,
    corriges: { source: SOURCE_EXERCICES.source, erreurs: SOURCE_EXERCICES.erreurs, formatifs: Object.keys(FORMATIFS).length, sommatifs: Object.keys(SOMMATIFS).filter(function (k) { return !SOMMATIFS[k].interne; }).length },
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
  var journaux = {};
  lignes(ongletBrouillons(exId)).forEach(function (b) { if (String(b[1]) === exId) { sauvegardes[normaliserCode(b[0])] = b[4]; journaux[normaliserCode(b[0])] = lireJournal(b[5]); } });
  var copies = lignes(ongletSommatif(exId)).filter(function (l) { return String(l[5]) === exId; });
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
      sortiesOnglet: journaux[code] ? journaux[code].sortiesOnglet : 0, collages: journaux[code] ? journaux[code].collages : 0,
    };
  }).filter(Boolean);
  return {
    enCours: enCours,
    copies: copies.map(function (l) {
      return { code: String(l[1]), nom: String(l[2]), prenom: String(l[3]), classe: String(l[4]), note20: l[8], sortiesOnglet: Number(l[13]) || 0, collages: Number(l[14]) || 0, remise: String(l[17] || "Élève"), version: String(l[18] || "A"), acceptee: String(l[19] || "").toUpperCase() === "OUI" };
    }),
  };
}

// Formatifs de tous les modules (tableur, web, théorie), pour « Accorder des essais » du panneau enseignant.
function formatifConnu(exId) {
  return !!(FORMATIFS[exId] || (typeof WEB_FORMATIFS !== "undefined" && WEB_FORMATIFS[exId]) || (typeof THEORIE_FORMATIFS !== "undefined" && THEORIE_FORMATIFS[exId]));
}
function tousLesFormatifs() {
  var noms = { calc: "Tableur", web: "HTML/CSS", mat: "Matériel", log: "Logiciels", cla: "Clavier", txt: "Traitement de texte", dia: "Présentations" };
  var sources = [FORMATIFS, typeof WEB_FORMATIFS !== "undefined" ? WEB_FORMATIFS : {}, typeof THEORIE_FORMATIFS !== "undefined" ? THEORIE_FORMATIFS : {}];
  var liste = [];
  sources.forEach(function (src) {
    Object.keys(src).forEach(function (id) { liste.push({ id: id, titre: src[id].titre || id, module: noms[id.split("-")[0]] || "Autre" }); });
  });
  return liste;
}

// « Autoriser à recommencer » : sommatif → la copie et la sauvegarde sont retirées (l'élève repasse l'épreuve) ;
// formatif → l'élève reçoit 2 essais de plus.
function actionAdminRecommencer(req) {
  exigerProf(req);
  var code = normaliserCode(req.cible);
  var exId = String(req.exId || "");
  if (!code) throw new ErreurUtilisateur("Élève manquant.");
  var props = PropertiesService.getScriptProperties();
  if (formatifConnu(exId)) {
    var cle = "bonus_" + exId + "_" + code;
    props.setProperty(cle, String(Number(props.getProperty(cle) || 0) + 2));
    return { ok: true, message: "2 essais de plus accordés." };
  }
  if (!SOMMATIFS[exId]) throw new ErreurUtilisateur("Épreuve inconnue.");
  var retirees = 0;
  avecVerrou(function () {
    var ongS = ongletSommatif(exId);
    [ongS, ongletBrouillons(exId)].forEach(function (nom) {
      var colCode = nom === ongS ? 1 : 0, colEx = nom === ongS ? 5 : 1;
      var data = lignes(nom), sh = onglet(nom);
      for (var i = data.length - 1; i >= 0; i--) {
        if (normaliserCode(data[i][colCode]) !== code || String(data[i][colEx]) !== exId) continue;
        // Brouillons : la ligne est vidée, pas supprimée (les autres élèves y écrivent par numéro de ligne)
        if (nom === ongS) { sh.deleteRow(i + 2); retirees++; } else sh.getRange(i + 2, 3, 1, 3).setValues([["", "", ""]]);
      }
      oublier(nom);
    });
    props.deleteProperty("debut_" + exId + "_" + code);
    props.deleteProperty("rendu_" + exId + "_" + code);
    oublierCle(exId, code);
    Object.keys(props.getProperties()).forEach(function (k) { if (k.indexOf("kid_") === 0 && props.getProperty(k) === code + "|" + exId) props.deleteProperty(k); });
  });
  journaliser("admin.recommencer", code, exId + " : " + retirees + " copie(s) retirée(s)");
  return { ok: true, message: retirees ? "Copie retirée : l'élève peut repasser l'épreuve." : "L'élève peut recommencer l'épreuve." };
}

// Compétences : pour chaque élève, part des tâches réussies par compétence (meilleur essai de chaque formatif + sommatifs).
function tachesDe(exId) {
  var autres = (typeof WEB_FORMATIFS !== "undefined" && WEB_FORMATIFS[exId]) || (typeof THEORIE_FORMATIFS !== "undefined" && THEORIE_FORMATIFS[exId]);
  return (FORMATIFS[exId] || autres || SOMMATIFS[exId] || { taches: [] }).taches;
}

function competencesDeLigne(exId, detailJson, cumul) {
  var detail;
  try { detail = JSON.parse(detailJson || "[]"); } catch (e) { return cumul; }
  if (!detail || !detail.length || !detail.map) return cumul;
  var taches = tachesDe(exId);
  detail.forEach(function (d) {
    var t = taches.filter(function (x) { return (d.i && x.id === d.i) || (!d.i && (x.cell === d.c || x.plage === d.c)); })[0];
    if (!t) return;
    var k = estExerciceWeb(exId) ? WebEngine.competence(t) : estExerciceTheorie(exId) ? TheorieEngine.competence(t) : CalcEngine.competence(t);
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
    var aNettoyer = [[ONGLETS.ELEVES, 0], [ONGLETS.BOOSTERS, 1], [ONGLETS.CARTES, 1]];
    ["sommatif", "formatif", "progression", "connexions"].forEach(function (g) { ongletsTous(g).forEach(function (o) { aNettoyer.push([o, 1]); }); });
    ongletsTous("brouillons").forEach(function (o) { aNettoyer.push([o, 0]); });
    aNettoyer.forEach(function (x) {
      var data = lignes(x[0]), sh = onglet(x[0]);
      for (var i = data.length - 1; i >= 0; i--) {
        if (!codes[normaliserCode(data[i][x[1]])]) continue;
        // Brouillons : ligne vidée, jamais supprimée (les élèves y écrivent par numéro de ligne, même pendant une épreuve)
        if (ongletsTous("brouillons").indexOf(x[0]) >= 0) sh.getRange(i + 2, 1, 1, 6).setValues([["", "", "", "", "", ""]]); else sh.deleteRow(i + 2);
        n++;
      }
      oublier(x[0]);
    });
    var toutes = props.getProperties();
    Object.keys(toutes).forEach(function (k) {
      var m = /^(debut|bonus|rendu|cle|sanscle)_.+_([A-Z0-9]+)$/.exec(k);
      if ((m && codes[m[2]]) || (k.indexOf("kid_") === 0 && codes[String(toutes[k]).split("|")[0]])) props.deleteProperty(k);
    });
    oublierIndex();
  });
  oublierPartage(ONGLETS.ELEVES);
  return { ok: true, lignes: n };
}

function actionAdminSuivi(req) {
  exigerProf(req);
  var r = competencesEleves(String(req.classe || "").trim());
  var rem = remediationsClasse();
  r.eleves.forEach(function (e) { e.remediation = rem[normaliserCode(e.code)] || []; });
  r.ok = true;
  return r;
}

// Fin d'année (données personnelles) : vide les résultats, les sauvegardes, le journal et la liste des élèves.
// Menu Plateforme › Purger l'année scolaire. Conseil affiché : faire d'abord Fichier › Créer une copie pour archiver.
function purgerAnneeScolaire() {
  var ui = SpreadsheetApp.getUi();
  var rep = ui.alert("Purger l'année scolaire ?",
    "Les onglets Élèves, Formatif, Sommatif, Progression, Brouillons, Bulletin, Connexions sommatif, Cartes et Journal seront vidés (les en-têtes restent). " +
    "Pense à faire d'abord Fichier › Créer une copie si tu dois archiver les notes. Continuer ?", ui.ButtonSet.YES_NO);
  if (rep !== ui.Button.YES) return;
  purgerDonnees();
  ui.alert("Année purgée. Importe la nouvelle liste d'élèves depuis le panneau enseignant.");
}

function purgerDonnees() {
  avecVerrou(function () {
    [ONGLETS.ELEVES, ONGLETS.BULLETIN, ONGLETS.BOOSTERS, ONGLETS.CARTES, ONGLETS.JOURNAL].concat(ongletsTous("formatif"), ongletsTous("sommatif"), ongletsTous("progression"), ongletsTous("brouillons"), ongletsTous("connexions")).forEach(function (nom) {
      var sh = classeur().getSheetByName(nom);
      if (!sh) return;
      var n = sh.getLastRow();
      if (n > 1) sh.getRange(2, 1, n - 1, Math.max(1, sh.getLastColumn())).clearContent();
      oublier(nom);
    });
    var props = PropertiesService.getScriptProperties();
    var toutes = props.getProperties();
    Object.keys(toutes).forEach(function (k) { if (/^(debut_|bonus_|rendu_|cle_|kid_|sanscle_|jt_|js_)/.test(k)) props.deleteProperty(k); });
    oublierIndex();
  });
  oublierPartage(ONGLETS.ELEVES);
}

function actionAdminConfig(req) {
  exigerProf(req);
  var permis = { SommatifActif: 1, EtatSommatif: 1, FinSommatif: 1, CodeEpreuve: 1, PublierResultats: 1, UrlSite: 1, EssaisMaxFormatif: 1 };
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
      if (k === "PublierResultats" || k === "CodeEpreuve") v = String(v).toUpperCase() === "OUI" ? "OUI" : "NON";
      if (k === "SommatifActif" && !SOMMATIFS[v]) throw new ErreurUtilisateur("Épreuve inconnue : " + v);
      if (k === "FinSommatif") v = v ? new Date(v) : "";
      if (k === "EssaisMaxFormatif") v = String(Math.max(0, Math.min(50, parseInt(v, 10) || 0)));
      ecrireConfig(k, v);
    });
    // Nouvelle ouverture : nouveau secret, donc des codes d'épreuve que personne n'a encore vus.
    if (ouvrir) PropertiesService.getScriptProperties().setProperty("secret_epreuve", genererCode(16, {}));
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
      ajouterLigne(ONGLETS.ELEVES, [formaterCode(code), nom, prenom, classe, "OUI", new Date(), texteMessage(prenom, formaterCode(code), String(lireConfig().UrlSite || ""))]);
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

function texteMessage(prenom, code, url) {
  return "Bonjour " + prenom + ",\n\n" +
    "Voici ton accès à la plateforme d'exercices de tableur :\n" +
    "• Adresse : " + url + "\n" +
    "• Ton code personnel : " + code + "\n\n" +
    "Ce code est personnel : ne le partage pas, il sert à enregistrer tes résultats.\n" +
    "Bon travail !";
}

function messagesPour(liste) {
  var url = String(lireConfig().UrlSite || "");
  return liste.map(function (e) {
    return { code: e.code, nom: e.nom, prenom: e.prenom, classe: e.classe, texte: texteMessage(e.prenom, e.code, url) };
  });
}

// Onglet Élèves : crée le code des élèves tapés à la main (nom et prénom remplis, code vide)
// et (ré)écrit la colonne « Message à envoyer » de tout le monde. Menu Plateforme, et après chaque import.
function completerEleves() {
  var sh = onglet(ONGLETS.ELEVES);
  var entetes = ENTETES[ONGLETS.ELEVES];
  sh.getRange(1, 1, 1, entetes.length).setValues([entetes]);
  var n = sh.getLastRow();
  if (n < 2) return { codes: 0, messages: 0 };
  var url = String(lireConfig().UrlSite || "");
  var nouveaux = 0, messages = 0;
  avecVerrou(function () {
    var data = sh.getRange(2, 1, n - 1, entetes.length).getValues();
    var existants = {};
    data.forEach(function (l) { if (l[0]) existants[normaliserCode(l[0])] = true; });
    data.forEach(function (l) {
      if (!String(l[1] || "").trim() && !String(l[2] || "").trim()) return;
      if (!String(l[0] || "").trim()) {
        l[0] = formaterCode(genererCode(8, existants));
        if (!l[4]) l[4] = "OUI";
        if (!l[5]) l[5] = new Date();
        nouveaux++;
      }
      l[6] = texteMessage(String(l[2] || "").trim(), String(l[0]), url);
      messages++;
    });
    sh.getRange(2, 1, data.length, entetes.length).setValues(data);
  });
  oublier(ONGLETS.ELEVES); oublierPartage(ONGLETS.ELEVES);
  return { codes: nouveaux, messages: messages };
}

function completerElevesMenu() {
  var r = completerEleves();
  try { SpreadsheetApp.getUi().alert(r.codes + " code(s) créé(s). Message prêt pour " + r.messages + " élève(s) : colonne « Message à envoyer » de l'onglet Élèves."); } catch (e) { /* hors classeur */ }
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

// Formatifs qui comptent pour le bulletin : choix du professeur (onglet « Tableur - Formatifs comptés ») pour une
// période et une classe, sinon pour la période et toutes les classes. Sans choix, règle automatique équitable :
// un formatif compte pour une classe quand au moins la moitié de ses élèves actifs l'ont envoyé pendant la période
// (un indice débloqué seul ne compte pas comme un envoi). Un élève seul en avance ne fait donc plus tomber de 0 aux autres.
function lireComptes() {
  var out = {};
  lignes(ONGLETS.COMPTES).forEach(function (l) {
    if (!l[0]) return;
    var ids = String(l[2] || "").split(/[\s,;]+/).filter(function (id) { return id && FORMATIFS[id]; });
    out[String(l[0]) + "|" + String(l[1] || "").trim().toLowerCase()] = ids;
  });
  return out;
}

function maxFormatif(id, observe) {
  var ex = FORMATIFS[id];
  if (!ex) return observe || 0;
  return ex.taches.reduce(function (s, t) { return s + (t.points === undefined ? 2 : Number(t.points) || 0); }, 0) || observe || 0;
}

function formatifsComptes(periodes, eleves, formatif) {
  var comptes = lireComptes();
  var effectif = {}; // classe -> nombre d'élèves actifs
  lignes(ONGLETS.ELEVES).forEach(function (l) { if (String(l[4]).toUpperCase() !== "NON") { var c = String(l[3]); effectif[c] = (effectif[c] || 0) + 1; } });
  var envois = {}; // période -> classe -> ex -> { code: true }
  var observe = {};
  formatif.forEach(function (l) {
    if (String(l[11]) === "Indice débloqué") return;
    var t = l[0] instanceof Date ? l[0] : new Date(l[0]);
    var classe = String(l[4]), ex = String(l[5]);
    observe[ex] = Math.max(observe[ex] || 0, Number(l[8]) || 0);
    periodes.forEach(function (p) {
      if (t < p.debut || t > p.fin) return;
      var e = ((envois[p.nom] = envois[p.nom] || {})[classe] = envois[p.nom][classe] || {});
      (e[ex] = e[ex] || {})[normaliserCode(l[1])] = true;
    });
  });
  var classes = {};
  eleves.forEach(function (l) { classes[String(l[3])] = true; });
  var res = {}; // période -> classe -> { ids, source }
  periodes.forEach(function (p) {
    res[p.nom] = {};
    Object.keys(classes).forEach(function (c) {
      var choix = comptes[p.nom + "|" + c.toLowerCase()] || comptes[p.nom + "|"];
      if (choix) { res[p.nom][c] = { ids: choix, source: "choix" }; return; }
      var e = (envois[p.nom] || {})[c] || {};
      var n = effectif[c] || 0;
      var ids = Object.keys(e).filter(function (ex) { return n && Object.keys(e[ex]).length * 2 >= n; }).sort();
      res[p.nom][c] = { ids: ids, source: "auto" };
    });
  });
  return { parPeriode: res, observe: observe };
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

  // meilleur[période][code][exId] = score
  var meilleur = {};
  formatif.forEach(function (l) {
    if (String(l[11]) === "Indice débloqué") return;
    var t = l[0] instanceof Date ? l[0] : new Date(l[0]);
    var code = normaliserCode(l[1]), ex = String(l[5]);
    periodes.forEach(function (p) {
      if (t < p.debut || t > p.fin) return;
      var e = ((meilleur[p.nom] = meilleur[p.nom] || {})[code] = meilleur[p.nom][code] || {});
      var sc = Number(l[7]) || 0;
      if (e[ex] === undefined || sc > e[ex]) e[ex] = sc;
    });
  });
  var comptes = formatifsComptes(periodes, eleves, formatif);

  var entetes = ["Classe", "Nom", "Prénom", "Code"];
  periodes.forEach(function (p) { entetes.push(p.nom + " formatif (%)", p.nom + " exercices faits"); });
  epreuves.forEach(function (id) { entetes.push((SOMMATIFS[id] ? SOMMATIFS[id].titre : id) + " (/20)"); });
  entetes.push("Moyenne sommatif (/20)");

  var lignesB = eleves.map(function (l) {
    var code = normaliserCode(l[0]), classe = String(l[3]);
    var ligne = [classe, String(l[1]), String(l[2]), formaterCode(code)];
    periodes.forEach(function (p) {
      var ids = ((comptes.parPeriode[p.nom] || {})[classe] || { ids: [] }).ids;
      if (!ids.length) { ligne.push("", ""); return; }
      var tot = 0, mx = 0, faits = 0;
      ids.forEach(function (id) {
        var sc = ((meilleur[p.nom] || {})[code] || {})[id];
        mx += maxFormatif(id, comptes.observe[id]);
        if (sc !== undefined) { tot += sc; faits++; }
      });
      ligne.push(mx ? Math.round(tot / mx * 1000) / 10 : "", faits + " / " + ids.length);
    });
    // Copie « Hors délai » : affichée mais hors de la moyenne tant que le professeur ne l'a pas acceptée.
    var notes = [];
    epreuves.forEach(function (id) {
      var copie = sommatif.filter(function (s) { return normaliserCode(s[1]) === code && String(s[5]) === id; })[0];
      if (!copie) { ligne.push(""); return; }
      var n = Number(copie[8]);
      if (/^Hors délai/.test(String(copie[17] || "")) && String(copie[19] || "").toUpperCase() !== "OUI") { ligne.push("Hors délai (" + n + ")"); return; }
      ligne.push(n);
      notes.push(n);
    });
    ligne.push(notes.length ? Math.round(notes.reduce(function (a, b) { return a + b; }, 0) / notes.length * 10) / 10 : "");
    return ligne;
  });
  lignesB.sort(function (a, b) { return (a[0] + a[1] + a[2]).localeCompare(b[0] + b[1] + b[2], "fr"); });
  return { entetes: entetes, lignes: lignesB, periodes: periodes.map(function (p) { return p.nom; }), comptes: comptes.parPeriode };
}

function actionAdminBulletin(req) {
  exigerProf(req);
  ramasserCopies();
  var b = calculerBulletin(req.classe || "");
  return { ok: true, entetes: b.entetes, lignes: b.lignes, periodes: b.periodes, comptes: b.comptes,
    formatifs: Object.keys(FORMATIFS).map(function (id) { return { id: id, titre: FORMATIFS[id].titre }; }) };
}

// Le professeur choisit les formatifs qui comptent pour une période (et une classe, ou toutes si classe vide).
// formatifs = null : on revient à la règle automatique.
function actionAdminBulletinComptes(req) {
  exigerProf(req);
  var periode = String(req.periode || "");
  if (!lirePeriodes().some(function (p) { return p.nom === periode; })) throw new ErreurUtilisateur("Période inconnue.");
  var classe = String(req.classe || "").trim();
  var ids = req.formatifs === null ? null : (req.formatifs || []).map(String).filter(function (id) { return !!FORMATIFS[id]; });
  avecVerrou(function () {
    var sh = onglet(ONGLETS.COMPTES), data = lignes(ONGLETS.COMPTES);
    for (var i = data.length - 1; i >= 0; i--) {
      if (String(data[i][0]) === periode && String(data[i][1] || "").trim().toLowerCase() === classe.toLowerCase()) sh.deleteRow(i + 2);
    }
    if (ids) ajouterLigne(ONGLETS.COMPTES, [periode, classe, ids.join(", "), new Date()]);
    oublier(ONGLETS.COMPTES);
  });
  journaliser("admin.bulletin.comptes", "", periode + " / " + (classe || "toutes") + " : " + (ids ? ids.join(", ") || "aucun" : "automatique"));
  return actionAdminBulletin({ jeton: req.jeton, poste: req.poste, code: req.code, classe: req.classeBulletin || "" });
}

// Copie « Hors délai » : le professeur l'accepte (elle compte dans la moyenne) ou la refuse à nouveau.
function actionAdminCopieAccepter(req) {
  exigerProf(req);
  var code = normaliserCode(req.cible), exId = String(req.exId || "");
  var valeur = req.accepter === false ? "" : "OUI";
  var n = 0;
  avecVerrou(function () {
    ongletsTous("sommatif").forEach(function (nom) {
      var sh = onglet(nom);
      lignes(nom).forEach(function (l, i) {
        if (normaliserCode(l[1]) === code && (!exId || String(l[5]) === exId)) { sh.getRange(i + 2, 20).setValue(valeur); n++; }
      });
      oublier(nom);
    });
  });
  if (!n) throw new ErreurUtilisateur("Copie introuvable.");
  journaliser("admin.copie.accepter", code, exId + " : " + (valeur ? "acceptée" : "refusée"));
  return { ok: true, message: valeur ? "Copie acceptée : elle compte dans la moyenne." : "Copie hors délai à nouveau exclue de la moyenne." };
}

/** Écrit l'export dans l'onglet « Bulletin » (menu Plateforme › Générer l'export bulletin). */
function genererBulletin() {
  chargerExercices();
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
      .addItem("Créer les codes et messages des élèves", "completerElevesMenu")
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
  [ONGLETS.CONFIG, ONGLETS.ELEVES, ONGLETS.PERIODES, ONGLETS.BOOSTERS, ONGLETS.CARTES, ONGLETS.COMPTES, ONGLETS.JOURNAL].concat(ongletsTous("formatif"), ongletsTous("sommatif"), ongletsTous("progression"), ongletsTous("brouillons"), ongletsTous("connexions")).forEach(function (nom) {
    // Onglet existant d'une version précédente : les nouvelles colonnes reçoivent leur titre (ex. « Acceptée »).
    var sh = onglet(nom), ent = ENTETES[nom];
    if (ent && sh.getLastColumn && sh.getLastColumn() < ent.length) sh.getRange(1, 1, 1, ent.length).setValues([ent]).setFontWeight("bold");
  });
  ongletsTous("corriges").forEach(function (nom) { proteger(onglet(nom)); });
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
  completerEleves();
  try { installerDeclencheurs(); } catch (e) { Logger.log("Déclencheur de ramassage non installé : " + e); }
  Logger.log("Classeur prêt. Code professeur : " + lireConfig().CodeProfesseur);
}

// Remarque : setFormula attend la syntaxe anglaise (virgules), quelle que soit la langue du classeur.
function creerSynthese() {
  var sh = onglet(ONGLETS.SYNTHESE);
  sh.clear();
  sh.getRange("A1").setValue("Synthèse formatif (meilleur score par élève et par exercice)").setFontWeight("bold");
  sh.getRange("A2").setFormula(
    "=IFERROR(QUERY('Tableur - Formatif'!B:L,\"select B, C, D, E, F, max(H), max(I), max(G) where B is not null group by B, C, D, E, F label max(H) 'Score', max(I) 'Max', max(G) 'Essais'\",1),\"Pas encore de données\")"
  );
  sh.getRange("K1").setValue("Synthèse sommatif").setFontWeight("bold");
  sh.getRange("K2").setFormula(
    "=IFERROR(QUERY('Tableur - Sommatif'!B:J,\"select B, C, D, E, F, G, H, I, J where B is not null\",1),\"Pas encore de copies\")"
  );
}


// ===== Boosters.gs =====
/**
 * Boosters.gs — Cartes à collectionner : gains, tirage, ouverture, défis, échanges (voir Cartes.gs).
 *
 * Règles (toutes décidées ici, jamais dans le navigateur) :
 *   - un booster par exercice non sommatif, à la première réussite confirmée par le serveur
 *     (entraînement recorrigé ici avec ENTRAINEMENTS, formatif corrigé ici avec FORMATIFS) ;
 *   - le contenu est tiré au moment du gain et écrit dans l'onglet Boosters : recharger la page ne change rien ;
 *   - au-delà de BoostersParJour, les boosters gagnés attendent en réserve et arrivent les jours suivants ;
 *   - shiny : défi de la carte réussi, exercice parfait du premier coup, ou chance (TauxShiny) ;
 *   - pitié : après PitieBoosters boosters sans carte épique ou mieux, le suivant en contient une ;
 *   - doubles → éclats ; EclatsParCarte éclats = une carte manquante au choix (hors légendaire) ;
 *   - série complète → booster « Récompense » avec sa légendaire shiny ;
 *   - remédiation terminée (Remediation.gs) → booster de révision, avec des cartes de la compétence travaillée ;
 *   - aucun effet sur les notes ; pendant un sommatif ouvert, l'album est en pause pour l'élève qui compose ;
 *   - un album par module : un booster gagné sur un exercice web-… ne contient que des cartes « web » (appDuBooster).
 *
 * Onglets : Boosters (un booster par ligne) et Cartes (événements : shiny gagnée au défi, échange d'éclats).
 */

var RARETES = ["commune", "peu-commune", "rare", "epique", "legendaire"];
var TAILLE_BOOSTER = 5;
var TYPES_BOOSTER = {
  entrainement: { nom: "Booster", rarePlus: 1, bonus: 0 },
  parfait: { nom: "Booster parfait", rarePlus: 1, bonus: 0, shinyGaranti: true },
  formatif: { nom: "Booster formatif", rarePlus: 1, bonus: 1 },
  premium: { nom: "Booster premium", rarePlus: 2, bonus: 1, shinyGaranti: true },
  serie: { nom: "Booster de série (3 jours)", rarePlus: 1, bonus: 0 },
  cadeau: { nom: "Cadeau du professeur", rarePlus: 1, bonus: 0 },
  recompense: { nom: "Récompense de série", rarePlus: 0, bonus: 0 },
  revision: { nom: "Booster de révision", rarePlus: 1, bonus: 0 },
};
var COL_BOOSTERS = { CODE: 1, ID: 5, SOURCE: 6, TYPE: 7, CONTENU: 8, ETAT: 9, DELIVRE: 10, OUVERT: 11, ID_ENVOI: 12 };

function carteParId(id) {
  if (!carteParId.index) { carteParId.index = {}; CARTES.forEach(function (c) { carteParId.index[c.id] = c; }); }
  return carteParId.index[id] || null;
}

function cfgBoosters(cfg) {
  cfg = cfg || lireConfig();
  var nb = function (v, d) { var x = Number(String(v === undefined || v === "" ? d : v).replace(",", ".")); return isNaN(x) ? d : x; };
  return {
    actif: String(cfg.BoostersActifs === undefined ? "OUI" : cfg.BoostersActifs).toUpperCase() !== "NON",
    parJour: Math.max(1, Math.round(nb(cfg.BoostersParJour, 4))),
    tauxShiny: Math.max(0, Math.min(1, nb(cfg.TauxShiny, 0.025))),
    pitie: Math.max(2, Math.round(nb(cfg.PitieBoosters, 8))),
    eclatsParCarte: Math.max(1, Math.round(nb(cfg.EclatsParCarte, 10))),
  };
}

function jourDe(d) { d = d instanceof Date ? d : new Date(d); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
function jourDecale(n) { var d = new Date(); d.setDate(d.getDate() - n); return jourDe(d); }
function hasard(n) { return Math.floor(Math.random() * n); }
function contenuDe(l) { try { return JSON.parse(String(l[COL_BOOSTERS.CONTENU] || "[]")); } catch (e) { return []; } }
function boostersDe(code) { return lignesEleve(ONGLETS.BOOSTERS, code); } // COL_BOOSTERS.CODE = 1 (index par élève, Code.gs)

// Album (module) d'un booster, d'après sa source : exercice web-…, bonus « bonus3j:web:… », série « serie:<id> », sinon tableur.
function appDuBooster(source) {
  source = String(source || "");
  var a = /^(web|mat|log|cla|txt|dia)-/.exec(source) || /^(?:bonus3j|cadeau):(web|mat|log|cla|txt|dia):/.exec(source);
  if (a) return a[1]; // HTML et CSS (web), Le matériel (mat), Logiciels et systèmes (log)
  var m = /^serie:(.+)$/.exec(source);
  if (m) { var s = SERIES_CARTES.filter(function (x) { return x.id === m[1]; })[0]; if (s) return s.app; }
  return "calc";
}

// Modules où l'élève a déjà une activité (leçon vue, entraînement, formatif) : leurs séries de cartes sont ouvertes.
function modulesOuverts(code) {
  var m = {};
  MODULES_TOUJOURS_OUVERTS.forEach(function (x) { m[x] = true; });
  var noter = function (id) { var r = /^([a-z]+-\d+)-/.exec(String(id)); if (r) m[r[1]] = true; };
  ongletsTous("progression").concat(ongletsTous("formatif")).forEach(function (o) {
    lignesEleve(o, code).forEach(function (l) { noter(l[5]); });
  });
  return m;
}
function seriesOuvertes(code) { var m = modulesOuverts(code); return SERIES_CARTES.filter(function (s) { return m[s.module]; }); }

/** Collection d'un élève : { cartes: { id: { n, shiny, le } }, eclats, depenses } (boosters ouverts + événements). */
function collectionDe(code) {
  var cartes = {};
  var ajouter = function (id, shiny, le) {
    if (!carteParId(id)) return;
    var c = cartes[id] || (cartes[id] = { n: 0, shiny: false, le: le });
    c.n++; if (shiny) c.shiny = true;
  };
  boostersDe(code).forEach(function (l) {
    if (String(l[COL_BOOSTERS.ETAT]) !== "OUVERT") return;
    contenuDe(l).forEach(function (c) { ajouter(c.id, c.shiny, l[COL_BOOSTERS.OUVERT]); });
  });
  var depenses = 0;
  lignesEleve(ONGLETS.CARTES, code).forEach(function (l) {
    var id = String(l[2]), ev = String(l[3]);
    if (ev === "ECHANGE") { ajouter(id, false, l[0]); depenses += Number(l[4]) || 0; }
    if (ev === "SHINY" && cartes[id]) cartes[id].shiny = true;
  });
  var doubles = 0;
  Object.keys(cartes).forEach(function (id) { doubles += Math.max(0, cartes[id].n - 1); });
  return { cartes: cartes, eclats: Math.max(0, doubles - depenses) };
}

// ---------------------------------------------------------------------------- Tirage
function tirerRarete(poids) {
  var total = 0, k;
  for (k in poids) total += poids[k];
  var x = Math.random() * total;
  for (k in poids) { x -= poids[k]; if (x < 0) return k; }
  return "commune";
}

function piocher(pool, rarete, deja) {
  var i = RARETES.indexOf(rarete);
  // Rareté vide dans les séries ouvertes : on descend d'un cran (puis on remonte si besoin).
  var ordre = [];
  for (var a = i; a >= 0; a--) ordre.push(RARETES[a]);
  for (var b = i + 1; b < RARETES.length; b++) ordre.push(RARETES[b]);
  for (var o = 0; o < ordre.length; o++) {
    var choix = pool.filter(function (c) { return c.rarete === ordre[o] && !deja[c.id]; });
    if (choix.length) return choix[hasard(choix.length)];
  }
  var reste = pool.filter(function (c) { return !deja[c.id]; });
  return reste.length ? reste[hasard(reste.length)] : pool[hasard(pool.length)];
}

/** Tire le contenu d'un booster. Renvoie [{ id, shiny, apercu? }] (le plus rare en dernier).
 * cibles (facultatif) : cartes à mettre en avant (booster de révision) ; les manquantes passent d'abord. */
function tirerBooster(code, type, cb, cibles, app) {
  var def = TYPES_BOOSTER[type] || TYPES_BOOSTER.entrainement;
  app = app || "calc";
  var ouvertes = seriesOuvertes(code).filter(function (x) { return x.app === app; });
  var idsOuverts = {}; ouvertes.forEach(function (s) { idsOuverts[s.id] = true; });
  var pool = CARTES.filter(function (c) { return idsOuverts[c.serie]; });
  // Pitié : boosters consécutifs (les plus récents) sans carte épique ou mieux
  var sansEpique = 0, lignesB = boostersDe(code).filter(function (l) { return appDuBooster(l[COL_BOOSTERS.SOURCE]) === app; });
  for (var i = lignesB.length - 1; i >= 0; i--) {
    var haut = contenuDe(lignesB[i]).some(function (c) { var x = carteParId(c.id); return x && RARETES.indexOf(x.rarete) >= 3; });
    if (haut) break;
    sansEpique++;
  }
  var pitie = sansEpique >= cb.pitie - 1;
  var n = TAILLE_BOOSTER + (def.bonus || 0);
  var deja = {}, tirage = [];
  for (var s = 0; s < n; s++) {
    var rarete;
    var rarePlus = s >= n - def.rarePlus;
    if (s === n - 1 && pitie) rarete = Math.random() < 0.125 ? "legendaire" : "epique";
    else if (rarePlus) rarete = tirerRarete({ rare: 11, epique: 3.5, legendaire: 0.5 });
    else if (s < 3) rarete = tirerRarete({ commune: 70, "peu-commune": 30 });
    else rarete = tirerRarete({ commune: 60, "peu-commune": 25, rare: 11, epique: 3.5, legendaire: 0.5 });
    var carte = piocher(pool, rarete, deja);
    deja[carte.id] = true;
    tirage.push({ id: carte.id, shiny: Math.random() < cb.tauxShiny });
  }
  // Aperçu : une fois sur cinq, la première carte vient de la prochaine série encore fermée (elle dévoile la suite).
  var fermees = SERIES_CARTES.filter(function (x) { return x.app === app && !idsOuverts[x.id]; });
  if (fermees.length && Math.random() < 0.2) {
    var suivante = fermees[0];
    var communes = CARTES.filter(function (c) { return c.serie === suivante.id && c.rarete === "commune" && !deja[c.id]; });
    if (communes.length) tirage[0] = { id: communes[hasard(communes.length)].id, shiny: false, apercu: true };
  }
  if (cibles && cibles.length) {
    var possedees = collectionDe(code).cartes;
    var candidates = cibles.filter(function (id) { return carteParId(id) && !tirage.some(function (c) { return c.id === id; }); });
    var manquantes = candidates.filter(function (id) { return !possedees[id]; });
    var autres = candidates.filter(function (id) { return possedees[id]; });
    var choix = [];
    while (choix.length < REMEDIATION_CARTES_DANS_BOOSTER && (manquantes.length || autres.length)) {
      var src = manquantes.length ? manquantes : autres;
      choix.push(src.splice(hasard(src.length), 1)[0]);
    }
    // Les premières places (cartes ordinaires) sont remplacées : les places rares restent tirées au sort
    choix.forEach(function (id, i) { tirage[i] = { id: id, shiny: Math.random() < cb.tauxShiny, cible: true }; });
  }
  if (def.shinyGaranti && !tirage.some(function (c) { return c.shiny; })) tirage[hasard(tirage.length)].shiny = true;
  tirage.sort(function (a, b) { return RARETES.indexOf(carteParId(a.id).rarete) - RARETES.indexOf(carteParId(b.id).rarete); });
  return tirage;
}

// ---------------------------------------------------------------------------- Gains (appelés sous verrou)
function livresAujourdhui(code) {
  var j = jourDe(new Date());
  return boostersDe(code).filter(function (l) {
    var t = String(l[COL_BOOSTERS.TYPE]);
    return t !== "cadeau" && t !== "recompense" && l[COL_BOOSTERS.DELIVRE] && jourDe(l[COL_BOOSTERS.DELIVRE]) === j;
  }).length;
}

/**
 * Donne un booster à l'élève pour « source » (identifiant d'exercice, « cadeau:… », « serie:… »).
 * Une même source ne rapporte qu'une fois. Renvoie { id, type, nom, etat } ou null.
 */
function gagnerBooster(u, source, type, horsPlafond, cibles) {
  if (!u || u.role !== "eleve") return null;
  var cfg = lireConfig(), cb = cfgBoosters(cfg);
  if (!cb.actif) return null;
  if (boostersDe(u.code).some(function (l) { return String(l[COL_BOOSTERS.SOURCE]) === source; })) return null;
  var contenu;
  if (type === "recompense") {
    var serie = SERIES_CARTES.filter(function (x) { return "serie:" + x.id === source; })[0];
    if (!serie) return null;
    contenu = [{ id: serie.legendaire, shiny: true }];
  } else contenu = tirerBooster(u.code, type, cb, cibles, appDuBooster(source));
  var enReserve = !horsPlafond && livresAujourdhui(u.code) >= cb.parJour;
  var id = "B" + Date.now().toString(36).toUpperCase() + hasard(1296).toString(36).toUpperCase();
  var maintenant = new Date();
  ajouterLigne(ONGLETS.BOOSTERS, [maintenant, formaterCode(u.code), u.nom, u.prenom, u.classe, id, source, type, JSON.stringify(contenu),
    enReserve ? "RESERVE" : "FERME", enReserve ? "" : maintenant, "", ""]);
  return { id: id, type: type, nom: TYPES_BOOSTER[type].nom, etat: enReserve ? "RESERVE" : "FERME" };
}

// Série de 3 jours d'activité d'affilée (hier, avant-hier et aujourd'hui) : un booster bonus, au plus une fois par semaine.
function bonusSerie(u, app) {
  app = app || "calc";
  var jours = {};
  var noter = function (d) { if (d) jours[jourDe(d)] = true; };
  var mo = ONGLETS_MODULES[app] || ONGLETS_MODULES.calc; // Code.gs
  [mo.progression, mo.formatif].forEach(function (o) {
    lignesEleve(o, u.code).forEach(function (l) { noter(l[0]); });
  });
  if (!(jours[jourDecale(0)] && jours[jourDecale(1)] && jours[jourDecale(2)])) return null;
  var semaine = Date.now() - 7 * 864e5;
  var recent = boostersDe(u.code).some(function (l) { return String(l[COL_BOOSTERS.TYPE]) === "serie" && appDuBooster(l[COL_BOOSTERS.SOURCE]) === app && new Date(l[0]).getTime() > semaine; });
  return recent ? null : gagnerBooster(u, "bonus3j:" + (app !== "calc" ? app + ":" : "") + jourDecale(0), "serie");
}

/** Gains après une réussite (entraînement ou formatif). Renvoie la liste des boosters gagnés. */
function gainsReussite(u, exId, type) {
  var gains = [];
  // Académie (Academie.gs) : cristal + crédits pour la première réussite, bonus si parfait / du premier coup
  academieGagner(u, [{ source: "reussite:" + exId, bareme: "reussite" }].concat(type === "premium" || type === "parfait" ? [{ source: "parfait:" + exId, bareme: "parfait" }] : []));
  var g = gagnerBooster(u, exId, type);
  if (g) gains.push(g);
  var b = g ? bonusSerie(u, appDuBooster(exId)) : null;
  if (b) gains.push(b);
  return gains;
}

// Réserve : les boosters en attente arrivent dès qu'il reste de la place dans le plafond du jour.
function libererReserve(u, cb) {
  var place = cb.parJour - livresAujourdhui(u.code);
  if (place <= 0) return;
  var data = lignes(ONGLETS.BOOSTERS), sh = null;
  for (var i = 0; i < data.length && place > 0; i++) {
    if (normaliserCode(data[i][COL_BOOSTERS.CODE]) !== u.code || String(data[i][COL_BOOSTERS.ETAT]) !== "RESERVE") continue;
    sh = sh || onglet(ONGLETS.BOOSTERS);
    sh.getRange(i + 2, COL_BOOSTERS.ETAT + 1, 1, 2).setValues([["FERME", new Date()]]);
    place--;
  }
  if (sh) { oublier(ONGLETS.BOOSTERS); oublierIndexEleve(ONGLETS.BOOSTERS, u.code); }
}

function seriesCompletes(u) {
  var col = collectionDe(u.code).cartes, gains = [], academie = [];
  SERIES_CARTES.forEach(function (s) {
    var cartes = CARTES.filter(function (c) { return c.serie === s.id && c.rarete !== "legendaire"; });
    if (cartes.length && cartes.every(function (c) { return col[c.id]; })) {
      academie.push({ source: "serie:" + s.id, bareme: "serie" });
      var g = gagnerBooster(u, "serie:" + s.id, "recompense", true);
      if (g) gains.push(g);
    }
  });
  if (academie.length) academieGagner(u, academie);
  return gains;
}

// ---------------------------------------------------------------------------- Ce qui part vers le navigateur
function carteResume(c) { return { id: c.id, app: c.app, serie: c.serie, rarete: c.rarete, nom: c.nom, icone: c.icone }; }
function carteComplete(c) {
  var r = carteResume(c);
  r.theorie = c.theorie;
  if (c.exemple) r.exemple = c.exemple;
  if (c.defi && c.app === "web") r.defi = { consigne: c.defi.consigne, projet: c.defi.projet, medias: c.defi.medias || null,
    taches: c.defi.taches.map(function (t) { return { id: t.id, consigne: t.consigne, points: t.points }; }) };
  else if (c.defi && estAppTheorie(c.app)) r.defi = { consigne: c.defi.consigne, taches: c.defi.taches.map(TheorieEngine.publique) }; // Theorie.gs
  else if (c.defi) r.defi = { consigne: c.defi.consigne, grille: c.defi.grille, outils: !!c.defi.outils, largeurs: c.defi.largeurs || null,
    taches: c.defi.taches.map(function (t) { return { id: t.id, cell: t.cell, plage: t.plage, type: t.type || "formule", points: t.points }; }) };
  return r;
}

function pauseSommatif(u) {
  var cfg = lireConfig();
  return u.role === "eleve" && sommatifEstOuvert(cfg) && !copieRendue(u.code, String(cfg.SommatifActif));
}

function etatAlbum(u) {
  var cb = cfgBoosters();
  var prof = u.role !== "eleve";
  var col = prof ? { cartes: {}, eclats: 0 } : collectionDe(u.code);
  var ouvertes = {};
  (prof ? SERIES_CARTES : seriesOuvertes(u.code)).forEach(function (s) { ouvertes[s.id] = true; });
  var fermes = [], reserve = 0, reserveParApp = {};
  if (!prof) boostersDe(u.code).forEach(function (l) {
    var e = String(l[COL_BOOSTERS.ETAT]);
    if (e === "FERME") { var t = String(l[COL_BOOSTERS.TYPE]); fermes.push({ id: String(l[COL_BOOSTERS.ID]), type: t, app: appDuBooster(l[COL_BOOSTERS.SOURCE]), nom: (TYPES_BOOSTER[t] || TYPES_BOOSTER.entrainement).nom, source: String(l[COL_BOOSTERS.SOURCE]) }); }
    if (e === "RESERVE") { reserve++; reserveParApp[appDuBooster(l[COL_BOOSTERS.SOURCE])] = (reserveParApp[appDuBooster(l[COL_BOOSTERS.SOURCE])] || 0) + 1; }
  });
  return {
    ok: true,
    actif: cb.actif,
    apercuProf: prof,
    pause: pauseSommatif(u),
    boosters: fermes,
    reserve: reserve,
    reserveParApp: reserveParApp,
    parJour: cb.parJour,
    eclats: col.eclats,
    eclatsParCarte: cb.eclatsParCarte,
    collection: col.cartes,
    series: SERIES_CARTES.map(function (s) { return { id: s.id, app: s.app, module: s.module, nom: s.nom, icone: s.icone, legendaire: s.legendaire, ouverte: !!ouvertes[s.id] }; }),
    // Toutes les cartes en silhouette (nom, rareté) ; le verso seulement pour les cartes possédées.
    cartes: CARTES.map(function (c) { return prof || col.cartes[c.id] ? carteComplete(c) : carteResume(c); }),
  };
}

function exigerAlbum(req) {
  var u = exigerEleve(req);
  if (pauseSommatif(u)) throw new ErreurUtilisateur("Les boosters sont en pause pendant l'évaluation sommative. Ils reviennent dès que tu as rendu ta copie.");
  return u;
}

// ---------------------------------------------------------------------------- Actions
function actionBoostersEtat(req) {
  var u = exigerEleve(req);
  if (u.role === "eleve" && !pauseSommatif(u)) avecEleve(u, function () { libererReserve(u, cfgBoosters()); });
  return etatAlbum(u);
}

function actionBoostersOuvrir(req) {
  var u = exigerAlbum(req);
  var id = String(req.idBooster || "");
  return avecEleve(u, function () {
    var data = lignes(ONGLETS.BOOSTERS), ligne = -1;
    for (var i = 0; i < data.length; i++) if (normaliserCode(data[i][COL_BOOSTERS.CODE]) === u.code && String(data[i][COL_BOOSTERS.ID]) === id) { ligne = i; break; }
    if (ligne < 0) throw new ErreurUtilisateur("Booster introuvable.");
    var l = data[ligne], etat = String(l[COL_BOOSTERS.ETAT]);
    if (etat === "RESERVE") throw new ErreurUtilisateur("Ce booster arrivera demain (limite de boosters par jour atteinte).");
    var avant = collectionDe(u.code).cartes;
    var contenu = contenuDe(l);
    var gains = [];
    if (etat === "FERME") {
      onglet(ONGLETS.BOOSTERS).getRange(ligne + 2, COL_BOOSTERS.ETAT + 1).setValue("OUVERT");
      onglet(ONGLETS.BOOSTERS).getRange(ligne + 2, COL_BOOSTERS.OUVERT + 1).setValue(new Date());
      oublier(ONGLETS.BOOSTERS); oublierIndexEleve(ONGLETS.BOOSTERS, u.code);
      gains = seriesCompletes(u);
    }
    var vus = {};
    var cartes = contenu.map(function (c) {
      var r = carteComplete(carteParId(c.id));
      r.shiny = !!c.shiny; r.apercu = !!c.apercu;
      r.nouvelle = etat === "FERME" && !avant[c.id] && !vus[c.id];
      r.shinyNouvelle = etat === "FERME" && !!c.shiny && !(avant[c.id] && avant[c.id].shiny);
      vus[c.id] = true;
      return r;
    });
    var e = etatAlbum(u);
    e.ouvert = { id: id, type: String(l[COL_BOOSTERS.TYPE]), nom: (TYPES_BOOSTER[String(l[COL_BOOSTERS.TYPE])] || TYPES_BOOSTER.entrainement).nom, cartes: cartes };
    if (cartes.some(function (c) { return c.shinyNouvelle; })) verifierParchemin(u); // Parchemin.gs
    e.gains = gains;
    return e;
  });
}

function actionCarteDefi(req) {
  var u = exigerAlbum(req);
  var c = carteParId(String(req.carteId || ""));
  if (!c || !c.defi) throw new ErreurUtilisateur("Carte inconnue.");
  var col = u.role === "eleve" ? collectionDe(u.code).cartes : null;
  if (col && !col[c.id]) throw new ErreurUtilisateur("Tu n'as pas encore cette carte.");
  var correction;
  if (c.app === "web") correction = corrigerWeb(c.defi.taches, req.projet); // Web.gs
  else if (estAppTheorie(c.app)) correction = corrigerTheorie(c.defi.taches, req.reponses); // Theorie.gs
  else {
    var reponses = nettoyerReponses(req.reponses, c.defi.taches);
    var grille = CalcEngine.gridFromRows(c.defi.grille, "A1");
    correction = CalcEngine.gradeAll(c.defi.taches, reponses, grille, { variants: 3, seed: graine(c.id), format: nettoyerMiseEnForme(req.miseEnForme) });
  }
  var reussi = correction.total === correction.max;
  var shiny = false;
  if (reussi && col) {
    shiny = avecEleve(u, function () {
      var actuel = collectionDe(u.code).cartes[c.id];
      if (actuel && actuel.shiny) return false;
      ajouterLigne(ONGLETS.CARTES, [new Date(), formaterCode(u.code), c.id, "SHINY", "", idEnvoiPropre(req.idEnvoi)]);
      return true;
    });
  }
  if (shiny) { academieGagner(u, [{ source: "shiny:" + c.id, bareme: "shiny" }]); verifierParchemin(u); }
  var rep = c.app === "web" || estAppTheorie(c.app) ? reponseWeb(correction, correction.total, reussi, 1, 0) : reponseFormatif(correction, correction.total, reussi, 1, 0);
  rep.shiny = shiny;
  rep.album = u.role === "eleve" ? etatAlbum(u) : null;
  return rep;
}

function actionCarteEchanger(req) {
  var u = exigerAlbum(req);
  if (u.role !== "eleve") throw new ErreurUtilisateur("Réservé aux élèves.");
  var c = carteParId(String(req.carteId || ""));
  if (!c) throw new ErreurUtilisateur("Carte inconnue.");
  if (c.rarete === "legendaire") throw new ErreurUtilisateur("Une carte légendaire ne s'échange pas : complète sa série pour la gagner.");
  return avecEleve(u, function () {
    var cb = cfgBoosters();
    var col = collectionDe(u.code);
    if (col.cartes[c.id]) throw new ErreurUtilisateur("Tu as déjà cette carte.");
    if (!seriesOuvertes(u.code).some(function (s) { return s.id === c.serie; })) throw new ErreurUtilisateur("Cette série n'est pas encore ouverte : commence d'abord son module.");
    if (col.eclats < cb.eclatsParCarte) throw new ErreurUtilisateur("Il te faut " + cb.eclatsParCarte + " éclats (tu en as " + col.eclats + ").");
    ajouterLigne(ONGLETS.CARTES, [new Date(), formaterCode(u.code), c.id, "ECHANGE", cb.eclatsParCarte, ""]);
    var e = etatAlbum(u);
    e.gains = seriesCompletes(u);
    if (e.gains.length) e = Object.assign(etatAlbum(u), { gains: e.gains });
    return e;
  });
}

function graineEntrainement(g) {
  var n = parseInt(g, 10);
  return isNaN(n) ? null : Math.abs(n) % 4294967296;
}

// Recorrection d'un entraînement : seul le serveur décide qu'il est réussi (et donc qu'il rapporte un booster).
function actionEntrainementValider(req) {
  var u = exigerEleve(req);
  var ex = ENTRAINEMENTS[String(req.exId || "")];
  if (!ex) throw new ErreurUtilisateur("Entraînement inconnu.");
  var reponses = nettoyerReponses(req.reponses, ex.taches);
  // Données variables : la graine envoyée par le navigateur redonne exactement la grille que l'élève a eue.
  var grille = CalcEngine.gridFromRows(CalcEngine.genererGrille(ex, graineEntrainement(req.graine)), ex.origine || "A1");
  var correction = CalcEngine.gradeAll(ex.taches, reponses, grille, { variants: 3, format: nettoyerMiseEnForme(req.miseEnForme) });
  var reussi = correction.total === correction.max;
  if (u.role !== "eleve") return { ok: true, enregistre: false, reussi: reussi, score: correction.total, max: correction.max, gains: [], remediation: [] };
  var idEnvoi = idEnvoiPropre(req.idEnvoi);
  return avecEleve(u, function () { // réserve l'élève seulement (voir Code.gs) : la classe n'attend pas
    var gains = [];
    if (!ligneEnvoi(ONGLETS.PROGRESSION, COL.PROGRESSION_ID, idEnvoi)) {
      var avant = progressionActivites(u.code)[req.exId];
      var dejaReussi = avant && avant.etat === "reussi";
      ajouterLigne(ONGLETS.PROGRESSION, [new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, req.exId, "entrainement",
        reussi ? "reussi" : "commence", correction.total, correction.max, idEnvoi]);
      // Parfait = réussi sans aucun essai raté enregistré avant
      if (reussi && !dejaReussi) gains = gainsReussite(u, req.exId, avant ? "entrainement" : "parfait");
      if (reussi) gains = gains.concat(gainsRemediation(u));
    }
    return { ok: true, enregistre: true, reussi: reussi, score: correction.total, max: correction.max, activites: progressionActivites(u.code), gains: gains, remediation: remediationEleve(u.code) };
  });
}

// Panneau enseignant : albums de la classe et cadeau
function actionAdminBoosters(req) {
  exigerProf(req);
  var cb = cfgBoosters();
  var total = CARTES.length;
  var eleves = lignes(ONGLETS.ELEVES).filter(function (l) { return String(l[4]).toUpperCase() !== "NON"; }).map(function (l) {
    var code = normaliserCode(l[0]);
    var col = collectionDe(code);
    var ids = Object.keys(col.cartes);
    var b = boostersDe(code);
    return { nom: String(l[1]), prenom: String(l[2]), classe: String(l[3]), cartes: ids.length, total: total,
      shiny: ids.filter(function (id) { return col.cartes[id].shiny; }).length,
      fermes: b.filter(function (x) { return String(x[COL_BOOSTERS.ETAT]) !== "OUVERT"; }).length, gagnes: b.length };
  });
  return { ok: true, actif: cb.actif, parJour: cb.parJour, eleves: eleves };
}

function actionAdminBoostersOffrir(req) {
  exigerProf(req);
  var classe = String(req.classe || "");
  var id = "cadeau:" + Date.now().toString(36);
  var n = avecVerrou(function () {
    var c = 0;
    lignes(ONGLETS.ELEVES).forEach(function (l) {
      if (String(l[4]).toUpperCase() === "NON" || (classe && String(l[3]) !== classe)) return;
      if (gagnerBooster({ role: "eleve", code: normaliserCode(l[0]), nom: String(l[1]), prenom: String(l[2]), classe: String(l[3]) }, id, "cadeau", true)) c++;
    });
    return c;
  });
  var r = actionAdminBoosters(req);
  r.offerts = n;
  return r;
}

function actionAdminBoostersActiver(req) {
  exigerProf(req);
  avecVerrou(function () { ecrireConfig("BoostersActifs", req.actif ? "OUI" : "NON"); });
  oublierPartage(ONGLETS.CONFIG);
  return actionAdminBoosters(req);
}


// ===== Remediation.gs =====
/**
 * Remediation.gs — Remédiation automatique des compétences « à revoir ».
 *
 * Une compétence est « à revoir » quand l'élève réussit moins de la moitié de ses tâches (meilleur essai de
 * chaque formatif, comme dans « Mes résultats »). Pour chacune, l'élève reçoit une remédiation ciblée :
 *   - jusqu'à REMEDIATION_ENTRAINEMENTS entraînements qui travaillent cette compétence (leurs données changent
 *     à chaque essai : refaire un entraînement déjà réussi a donc du sens) ;
 *   - jusqu'à REMEDIATION_CARTES cartes de la compétence (théorie, exemple animé, défi shiny).
 * La remédiation est terminée quand chaque entraînement conseillé a été réussi (recorrigé par le serveur)
 * APRÈS le dernier essai de formatif raté sur cette compétence. Récompense : un « booster de révision »
 * dont plusieurs cartes viennent de la compétence. Aucun effet sur les notes.
 * Le professeur voit l'avancement dans le suivi par compétence (admin.suivi).
 */

var SEUIL_A_REVOIR = 0.5;
var REMEDIATION_ENTRAINEMENTS = 2;
var REMEDIATION_CARTES = 3;
var REMEDIATION_CARTES_DANS_BOOSTER = 2;

function tempsDe(d) { var t = d instanceof Date ? d.getTime() : new Date(d).getTime(); return isNaN(t) ? 0 : t; }

/** Entraînements et cartes de chaque compétence (calculé une fois par exécution). */
function indexRemediation() {
  if (indexRemediation.memo) return indexRemediation.memo;
  var ent = {}, cartes = {};
  Object.keys(ENTRAINEMENTS).forEach(function (id, rang) {
    var taches = ENTRAINEMENTS[id].taches || [], n = {};
    taches.forEach(function (t) { var k = CalcEngine.competence(t); n[k] = (n[k] || 0) + 1; });
    // Les entraînements les plus centrés sur la compétence d'abord, puis l'ordre du parcours
    Object.keys(n).forEach(function (k) { (ent[k] = ent[k] || []).push({ id: id, part: n[k] / taches.length, rang: rang }); });
  });
  Object.keys(ent).forEach(function (k) { ent[k].sort(function (a, b) { return b.part - a.part || a.rang - b.rang; }); });
  CARTES.forEach(function (c) {
    if (!c.defi || !c.defi.taches || !c.defi.taches.length || c.rarete === "legendaire") return;
    if ((c.app || "calc") !== "calc") return; // remédiation du tableur : ses cartes seulement
    var k = c.competence || CalcEngine.competence(c.defi.taches[0]);
    (cartes[k] = cartes[k] || []).push(c.id);
  });
  indexRemediation.memo = { entrainements: ent, cartes: cartes };
  return indexRemediation.memo;
}

/** Formatifs corrigés et entraînements réussis, regroupés par élève (une seule lecture des onglets). */
function donneesRemediation() {
  var parCode = {};
  var de = function (code) { return parCode[code] || (parCode[code] = { formatif: [], reussites: [] }); };
  lignes(ONGLETS.FORMATIF).forEach(function (l) { if (String(l[11]).charAt(0) === "[") de(normaliserCode(l[1])).formatif.push(l); });
  lignes(ONGLETS.PROGRESSION).forEach(function (l) { if (String(l[6]) === "entrainement" && String(l[7]) === "reussi") de(normaliserCode(l[1])).reussites.push(l); });
  return parCode;
}

/** Remédiations d'un élève, à partir de ses lignes : [{ competence, ok, total, depuis, entrainements, faite, source }] */
function remediationDe(d) {
  d = d || { formatif: [], reussites: [] };
  var meilleur = {}, dernierRate = {};
  d.formatif.forEach(function (l) {
    var ex = String(l[5]);
    if (!meilleur[ex] || Number(l[7]) >= Number(meilleur[ex][7])) meilleur[ex] = l;
    var detail;
    try { detail = JSON.parse(l[11]); } catch (e) { return; }
    if (!detail || !detail.forEach) return;
    var taches = tachesDe(ex), t0 = tempsDe(l[0]);
    detail.forEach(function (x) {
      if (x.ok) return;
      var t = taches.filter(function (y) { return (x.i && y.id === x.i) || (!x.i && (y.cell === x.c || y.plage === x.c)); })[0];
      if (!t) return;
      var k = CalcEngine.competence(t);
      dernierRate[k] = Math.max(dernierRate[k] || 0, t0);
    });
  });
  var cumul = {};
  Object.keys(meilleur).forEach(function (ex) { competencesDeLigne(ex, meilleur[ex][11], cumul); });
  var idx = indexRemediation();
  var liste = [];
  Object.keys(cumul).forEach(function (k) {
    var c = cumul[k];
    if (!c.total || c.ok / c.total >= SEUIL_A_REVOIR) return;
    var depuis = dernierRate[k] || 0;
    var ents = (idx.entrainements[k] || []).slice(0, REMEDIATION_ENTRAINEMENTS).map(function (e) {
      var fait = d.reussites.some(function (l) { return String(l[5]) === e.id && tempsDe(l[0]) > depuis; });
      return { id: e.id, titre: ENTRAINEMENTS[e.id].titre, fait: fait };
    });
    liste.push({
      competence: k, ok: c.ok, total: c.total,
      depuis: depuis ? new Date(depuis).toISOString() : "",
      entrainements: ents,
      faite: ents.length > 0 && ents.every(function (e) { return e.fait; }),
      source: "revision:" + k + ":" + depuis,
      cartes: (idx.cartes[k] || []).slice(),
    });
  });
  liste.sort(function (a, b) { return a.ok / a.total - b.ok / b.total; });
  return liste;
}

/** Ce que voit l'élève : remédiations avec ses cartes (possédées ou à gagner) et l'état de la récompense. */
function remediationEleve(code) {
  // Seulement les lignes de cet élève (index par élève, Code.gs) : pas de relecture des onglets entiers.
  var liste = remediationDe({
    formatif: lignesEleve(ONGLETS.FORMATIF, code).filter(function (l) { return String(l[11]).charAt(0) === "["; }),
    reussites: lignesEleve(ONGLETS.PROGRESSION, code).filter(function (l) { return String(l[6]) === "entrainement" && String(l[7]) === "reussi"; }),
  });
  if (!liste.length) return [];
  var col = collectionDe(code).cartes;
  var sources = {};
  boostersDe(code).forEach(function (l) { sources[String(l[COL_BOOSTERS.SOURCE])] = true; });
  return liste.map(function (r) {
    // D'abord les cartes à rendre shiny (défi), puis celles à gagner, puis celles déjà shiny (à relire)
    var rang = function (x) { return x.possedee && !x.shiny ? 0 : !x.possedee ? 1 : 2; };
    var cartes = r.cartes.map(function (id, i) {
      var c = carteParId(id), p = col[id];
      return { id: id, nom: c.nom, icone: c.icone, rarete: c.rarete, possedee: !!p, shiny: !!(p && p.shiny), i: i };
    }).sort(function (a, b) { return rang(a) - rang(b) || a.i - b.i; }).slice(0, REMEDIATION_CARTES);
    cartes.forEach(function (c) { delete c.i; });
    return { competence: r.competence, ok: r.ok, total: r.total, depuis: r.depuis, entrainements: r.entrainements, faite: r.faite,
      boosterGagne: !!sources[r.source], cartes: cartes };
  });
}

/** Appelé sous verrou après un entraînement réussi : booster de révision pour chaque remédiation qui vient de se terminer. */
function gainsRemediation(u) {
  if (!u || u.role !== "eleve") return [];
  var gains = [];
  remediationDe(donneesRemediation()[u.code]).forEach(function (r) {
    if (!r.faite) return;
    var g = gagnerBooster(u, r.source, "revision", false, r.cartes);
    if (g) { g.competence = r.competence; gains.push(g); }
  });
  return gains;
}

/** Résumé par élève pour le panneau enseignant : { CODE: [{ competence, faits, total, faite }] } */
function remediationsClasse() {
  var data = donneesRemediation(), r = {};
  Object.keys(data).forEach(function (code) {
    var liste = remediationDe(data[code]);
    if (!liste.length) return;
    r[code] = liste.map(function (x) {
      return { competence: x.competence, faits: x.entrainements.filter(function (e) { return e.fait; }).length, total: x.entrainements.length, faite: x.faite };
    });
  });
  return r;
}


// ===== Cmd.gs =====
// Cmd.gs — Module CMD (AstroCMD) : sauvegarde automatique de la partie dans le classeur.
// L'élève retrouve sa mission sur n'importe quel PC : la page du CMD envoie la partie complète (JSON) régulièrement,
// et la recharge au lancement si elle est plus récente que celle du PC.
// Onglet « CMD - Sauvegardes » : une ligne par élève (ou professeur), la partie découpée en morceaux de 45 000
// caractères (limite d'une cellule : 50 000). Chaque morceau commence par « § » pour que le classeur ne le prenne
// jamais pour une formule ou un nombre.
var ONGLET_CMD_SAUVEGARDES = "CMD - Sauvegardes";
var CMD_MORCEAU = 45000, CMD_MORCEAUX_MAX = 8;
var CMD_COL_PARTIE = 8; // colonne H : premier morceau

function entetesCmd() {
  var e = ["Code", "Nom", "Prénom", "Classe", "Mis à jour", "Horodatage de la partie", "Taille (caractères)"];
  for (var i = 1; i <= CMD_MORCEAUX_MAX; i++) e.push("Partie " + i);
  return e;
}

// Créé à la demande (ENTETES vit dans Code.gs, qui peut être chargé après ce fichier).
function ongletCmd() {
  ENTETES[ONGLET_CMD_SAUVEGARDES] = entetesCmd();
  return onglet(ONGLET_CMD_SAUVEGARDES);
}

// Numéro de ligne (2…) de la sauvegarde de ce code, ou 0. Ne lit que la colonne des codes.
function ligneCmd(sh, code) {
  var n = sh.getLastRow();
  if (n < 2) return 0;
  var codes = sh.getRange(2, 1, n - 1, 1).getValues();
  var cible = formaterCode(code);
  for (var i = 0; i < codes.length; i++) if (String(codes[i][0]) === cible) return i + 2;
  return 0;
}

function actionCmdSauver(req) {
  var u = exigerEleve(req);
  var partie = String(req.partie || "");
  if (!partie) throw new ErreurUtilisateur("Sauvegarde vide.");
  if (partie.length > CMD_MORCEAU * CMD_MORCEAUX_MAX) throw new ErreurUtilisateur("Sauvegarde trop volumineuse : supprime quelques fichiers créés dans le jeu.");
  var obj = null;
  try { obj = JSON.parse(partie); } catch (e) { obj = null; }
  if (!obj || typeof obj !== "object" || !obj.fs || obj.fs.type !== "dir") throw new ErreurUtilisateur("Sauvegarde illisible.");
  var le = Math.floor(Number(req.le) || Date.now());
  return avecEleve(u, function () {
    var r = avecVerrou(function () {
      var sh = ongletCmd();
      var ligne = ligneCmd(sh, u.code);
      if (ligne) {
        // Une sauvegarde plus récente existe déjà (autre PC) : on ne l'écrase pas.
        var dejaLe = Number(sh.getRange(ligne, 6, 1, 1).getValues()[0][0]) || 0;
        if (dejaLe > le) return { ok: true, enregistre: false, plusRecente: true, le: dejaLe };
      }
      var valeurs = [formaterCode(u.code), u.nom || "", u.prenom || "", u.classe || "", new Date(), le, partie.length];
      for (var i = 0; i < CMD_MORCEAUX_MAX; i++) {
        var morceau = partie.slice(i * CMD_MORCEAU, (i + 1) * CMD_MORCEAU);
        valeurs.push(morceau ? "§" + morceau : "");
      }
      if (ligne) sh.getRange(ligne, 1, 1, valeurs.length).setValues([valeurs]);
      else sh.appendRow(valeurs);
      oublier(ONGLET_CMD_SAUVEGARDES);
      return { ok: true, enregistre: true, le: le };
    });
    // Hors verrou (Academie.gs et Equipage.gs prennent le leur) : cristaux ★ et secteurs rapportent à l'Académie
    if (r.enregistre) { r.academie = academieGainsCmd(u, obj); verifierParchemin(u, obj); }
    return r;
  });
}

// Dernière partie enregistrée d'un élève : { partie (texte JSON) , le } ou null
function lirePartieCmd(code) {
  var sh = ongletCmd();
  var ligne = ligneCmd(sh, code);
  if (!ligne) return null;
  var l = sh.getRange(ligne, 1, 1, CMD_COL_PARTIE - 1 + CMD_MORCEAUX_MAX).getValues()[0];
  var partie = "";
  for (var i = 0; i < CMD_MORCEAUX_MAX; i++) {
    var m = String(l[CMD_COL_PARTIE - 1 + i] || "");
    if (m.charAt(0) === "§") partie += m.slice(1);
  }
  return { partie: partie || null, le: Number(l[5]) || 0 };
}
function partieCmdDe(code) { var p = lirePartieCmd(code); return p ? p.partie : null; }

function actionCmdCharger(req) {
  var u = exigerEleve(req);
  var p = lirePartieCmd(u.code);
  return p ? { ok: true, partie: p.partie, le: p.le } : { ok: true, partie: null, le: 0 };
}


// ===== Academie.gs =====
// Academie.gs — Gamification commune à tous les modules (« Académie spatiale Auralis »).
//   Cristaux : preuves de maîtrise, jamais dépensés. Ils débloquent l'accès aux articles et font monter en grade.
//   Crédits  : monnaie de la boutique de Bot-7 (thèmes de couleurs, ambiances musicales).
// Tout est tenu ici, dans le classeur (onglet « Académie - Profils », une ligne par élève) : l'élève retrouve tout
// en changeant de PC et personne ne peut se donner des crédits depuis son navigateur.
// Chaque gain a une « source » (exercice, carte, secteur du CMD…) qui ne rapporte qu'une seule fois.
// Aucun effet sur les notes ; rien n'est gagné pendant un sommatif (les exercices concernés sont alors fermés).
var ONGLET_ACADEMIE = "Académie - Profils";
var ACAD_COL = { CODE: 0, NOM: 1, PRENOM: 2, CLASSE: 3, CRISTAUX: 4, CREDITS: 5, GRADE: 6, ACHATS: 7, REGLAGES: 8, SOURCES: 9, MAJ: 10 };

var GRADES = [
  { id: "cadet", nom: "Cadet", cristaux: 0 },
  { id: "pilote", nom: "Pilote", cristaux: 5 },
  { id: "navigateur", nom: "Navigateur", cristaux: 15 },
  { id: "commandant", nom: "Commandant", cristaux: 30 },
  { id: "amiral", nom: "Amiral", cristaux: 50 },
];

// Boutique : visible dès « cristaux » cristaux, achetée pour « prix » crédits. Prix 0 = offert à tous.
var BOUTIQUE = [
  { id: "theme:auralis", type: "theme", nom: "Auralis (bleu nuit)", prix: 0, cristaux: 0, description: "Le thème de l'Académie." },
  { id: "theme:classique", type: "theme", nom: "Classique (clair)", prix: 0, cristaux: 0, description: "Fond clair, sans étoiles." },
  { id: "theme:nebuleuse", type: "theme", nom: "Nébuleuse", prix: 60, cristaux: 3, description: "Violet profond et reflets roses." },
  { id: "theme:aurore", type: "theme", nom: "Aurore boréale", prix: 100, cristaux: 6, description: "Vert et turquoise du grand Nord." },
  { id: "theme:soleil-rouge", type: "theme", nom: "Soleil rouge", prix: 150, cristaux: 10, description: "Une étoile géante à l'horizon." },
  { id: "theme:ambre", type: "theme", nom: "Ambre rétro", prix: 200, cristaux: 15, description: "Écran ambré des vieux terminaux." },
  { id: "theme:hologramme", type: "theme", nom: "Hologramme", prix: 350, cristaux: 25, description: "Cyan lumineux, le plus rare." },
  { id: "musique:station-calme", type: "musique", nom: "Station calme", prix: 0, cristaux: 0, description: "Nappes lentes, sans percussions." },
  { id: "musique:lofi-lunaire", type: "musique", nom: "Lo-fi lunaire", prix: 80, cristaux: 4, description: "Accords feutrés, tempo tranquille." },
  { id: "musique:nebuleuse", type: "musique", nom: "Nébuleuse", prix: 120, cristaux: 8, description: "Ambiance profonde et spatiale." },
  { id: "musique:retro-8bits", type: "musique", nom: "Rétro 8 bits", prix: 160, cristaux: 12, description: "Petites mélodies de console, tout doux." },
];

// Barème des gains (une fois par source)
var GAINS_ACADEMIE = {
  reussite: { cristaux: 1, credits: 15 },     // premier entraînement réussi ou formatif validé
  parfait: { cristaux: 0, credits: 10 },      // bonus : réussi du premier coup, sans indice
  shiny: { cristaux: 1, credits: 20 },        // défi de carte réussi (carte shiny)
  serie: { cristaux: 3, credits: 50 },        // série de cartes complète
  cmdCristal: { cristaux: 1, credits: 10 },   // cristal ★ trouvé dans le CMD
  cmdSecteur: { cristaux: 0, credits: 25 },   // secteur du CMD débloqué / mission terminée
};
var CMD_SECTEURS_GAIN = ["s3", "s4", "s5", "s6", "s7", "s8", "s9", "s10", "astral", "won", "astral_won"];
var CMD_CRISTAUX_MAX = 30;

function entetesAcademie() { return ["Code", "Nom", "Prénom", "Classe", "Cristaux", "Crédits", "Grade", "Achats (JSON)", "Réglages (JSON)", "Sources des gains (JSON)", "Mis à jour"]; }
function ongletAcademie() { ENTETES[ONGLET_ACADEMIE] = entetesAcademie(); return onglet(ONGLET_ACADEMIE); }
function jsonOu(v, defaut) { try { var x = JSON.parse(String(v || "")); return x === null || x === undefined ? defaut : x; } catch (e) { return defaut; } }
function gradeDe(cristaux) { var g = GRADES[0]; GRADES.forEach(function (x) { if (cristaux >= x.cristaux) g = x; }); return g; }
function articleParId(id) { return BOUTIQUE.filter(function (a) { return a.id === id; })[0] || null; }

// Profil de l'élève : { ligne (2… ou 0), cristaux, credits, achats[], reglages{}, sources{} }
function profilAcademie(u) {
  var sh = ongletAcademie();
  var n = sh.getLastRow(), cible = formaterCode(u.code);
  if (n >= 2) {
    var codes = sh.getRange(2, 1, n - 1, 1).getValues();
    for (var i = 0; i < codes.length; i++) {
      if (String(codes[i][0]) !== cible) continue;
      var l = sh.getRange(i + 2, 1, 1, entetesAcademie().length).getValues()[0];
      var src = {};
      jsonOu(l[ACAD_COL.SOURCES], []).forEach(function (s) { src[s] = true; });
      return { ligne: i + 2, cristaux: Number(l[ACAD_COL.CRISTAUX]) || 0, credits: Number(l[ACAD_COL.CREDITS]) || 0,
        achats: jsonOu(l[ACAD_COL.ACHATS], []), reglages: jsonOu(l[ACAD_COL.REGLAGES], {}), sources: src };
    }
  }
  return { ligne: 0, cristaux: 0, credits: 0, achats: [], reglages: {}, sources: {} };
}

function ecrireProfilAcademie(u, p) {
  var sh = ongletAcademie();
  var valeurs = [formaterCode(u.code), u.nom || "", u.prenom || "", u.classe || "", p.cristaux, p.credits, gradeDe(p.cristaux).nom,
    JSON.stringify(p.achats), JSON.stringify(p.reglages), JSON.stringify(Object.keys(p.sources)), new Date()];
  if (p.ligne) sh.getRange(p.ligne, 1, 1, valeurs.length).setValues([valeurs]);
  else avecVerrou(function () {
    // Relecture sous verrou : la ligne a pu être créée entre-temps par un autre envoi de cet élève
    var q = profilAcademie(u);
    if (q.ligne) { p.ligne = q.ligne; sh.getRange(p.ligne, 1, 1, valeurs.length).setValues([valeurs]); }
    else { sh.appendRow(valeurs); p.ligne = sh.getLastRow(); }
  });
  oublier(ONGLET_ACADEMIE);
}

/**
 * Ajoute des gains au profil, une seule fois par source. Liste [{source, bareme}] ; renvoie le total gagné.
 * Sans effet pour le professeur. N'interrompt jamais l'action qui l'appelle (une erreur est seulement journalisée).
 */
function academieGagner(u, gains) {
  if (!u || u.role !== "eleve" || !gains || !gains.length) return { cristaux: 0, credits: 0 };
  try {
    var p = profilAcademie(u), total = { cristaux: 0, credits: 0 }, pourVaisseau = [];
    gains.forEach(function (g) {
      if (!g || !g.source || p.sources[g.source] || !GAINS_ACADEMIE[g.bareme]) return;
      p.sources[g.source] = true;
      if (typeof ENERGIE_GAIN !== "undefined" && ENERGIE_GAIN[g.bareme]) pourVaisseau.push(g.bareme);
      total.cristaux += GAINS_ACADEMIE[g.bareme].cristaux;
      total.credits += GAINS_ACADEMIE[g.bareme].credits;
    });
    if (!total.cristaux && !total.credits) return total;
    p.cristaux += total.cristaux;
    p.credits += total.credits;
    ecrireProfilAcademie(u, p);
    // Chaque nouveau gain fait aussi avancer le vaisseau de la classe (Equipage.gs)
    if (pourVaisseau.length) total.energie = equipageContribuer(u, pourVaisseau);
    return total;
  } catch (e) {
    journaliser("academie", u.code, String(e && e.stack || e));
    return { cristaux: 0, credits: 0 };
  }
}

// Gains liés à une partie du CMD envoyée par cmd.sauver (cristaux ★ trouvés, secteurs atteints).
// La partie vient du navigateur : les gains sont plafonnés (30 cristaux, 11 étapes) et ne comptent qu'une fois.
function academieGainsCmd(u, partie) {
  var gains = [];
  var cristaux = Array.isArray(partie.crystals) ? partie.crystals.slice(0, CMD_CRISTAUX_MAX) : [];
  cristaux.forEach(function (c) { gains.push({ source: "cmd-cristal:" + String(c).slice(0, 40), bareme: "cmdCristal" }); });
  var f = partie.flags && typeof partie.flags === "object" ? partie.flags : {};
  CMD_SECTEURS_GAIN.forEach(function (k) { if (f[k] === true) gains.push({ source: "cmd-etape:" + k, bareme: "cmdSecteur" }); });
  return academieGagner(u, gains);
}

function etatAcademie(u) {
  var prof = u.role === "prof";
  var p = prof ? { cristaux: 999, credits: 0, achats: [], reglages: {}, sources: {} } : profilAcademie(u);
  if (prof) try { p.reglages = jsonOu(PropertiesService.getScriptProperties().getProperty("academie_reglages_prof"), {}); } catch (e) { /* ignore */ }
  var possede = function (a) { return prof || a.prix === 0 || p.achats.indexOf(a.id) >= 0; };
  var g = gradeDe(p.cristaux), suivant = GRADES.filter(function (x) { return x.cristaux > p.cristaux; })[0] || null;
  return {
    ok: true, prof: prof, cristaux: prof ? null : p.cristaux, credits: prof ? null : p.credits,
    grade: g.nom, gradeSuivant: suivant ? { nom: suivant.nom, cristaux: suivant.cristaux } : null,
    reglages: p.reglages,
    parchemin: prof || parcheminDebloque(u), // Parchemin.gs : easter egg final
    boutique: BOUTIQUE.map(function (a) {
      return { id: a.id, type: a.type, nom: a.nom, description: a.description, prix: a.prix, cristaux: a.cristaux,
        visible: prof || p.cristaux >= a.cristaux, possede: possede(a) };
    }),
    bareme: GAINS_ACADEMIE,
  };
}

function actionAcademieEtat(req) { return etatAcademie(exigerEleve(req)); }

function actionAcademieAcheter(req) {
  var u = exigerEleve(req);
  var a = articleParId(String(req.article || ""));
  if (!a) throw new ErreurUtilisateur("Article inconnu.");
  if (u.role !== "eleve") return etatAcademie(u);
  return avecEleve(u, function () {
    var p = profilAcademie(u);
    if (p.achats.indexOf(a.id) >= 0 || a.prix === 0) return etatAcademie(u);
    if (p.cristaux < a.cristaux) throw new ErreurUtilisateur("Il te faut " + a.cristaux + " cristaux pour débloquer cet article.");
    if (p.credits < a.prix) throw new ErreurUtilisateur("Pas assez de crédits : il t'en manque " + (a.prix - p.credits) + ".");
    p.credits -= a.prix;
    p.achats.push(a.id);
    // L'article acheté est équipé tout de suite
    p.reglages[a.type] = a.id.split(":")[1];
    ecrireProfilAcademie(u, p);
    var r = etatAcademie(u);
    r.achete = a.id;
    return r;
  });
}

// Réglages : thème et ambiance (seulement s'ils sont possédés), volume de la musique, grille du tableur.
function actionAcademieReglages(req) {
  var u = exigerEleve(req);
  var ch = req.reglages && typeof req.reglages === "object" ? req.reglages : {};
  var appliquer = function (p, prof) {
    ["theme", "musique"].forEach(function (type) {
      if (ch[type] === undefined) return;
      var a = articleParId(type + ":" + String(ch[type]));
      if (!a) throw new ErreurUtilisateur("Réglage inconnu.");
      if (!prof && a.prix > 0 && p.achats.indexOf(a.id) < 0) throw new ErreurUtilisateur("Achète d'abord cet article dans la boutique.");
      p.reglages[type] = String(ch[type]);
    });
    if (ch.volume !== undefined) { if (["douce", "normale", "coupee"].indexOf(ch.volume) < 0) throw new ErreurUtilisateur("Réglage inconnu."); p.reglages.volume = ch.volume; }
    if (ch.grille !== undefined) { if (["sombre", "claire"].indexOf(ch.grille) < 0) throw new ErreurUtilisateur("Réglage inconnu."); p.reglages.grille = ch.grille; }
  };
  if (u.role === "prof") {
    var props = PropertiesService.getScriptProperties();
    var p = { achats: [], reglages: jsonOu(props.getProperty("academie_reglages_prof"), {}) };
    appliquer(p, true);
    props.setProperty("academie_reglages_prof", JSON.stringify(p.reglages));
    return etatAcademie(u);
  }
  return avecEleve(u, function () {
    var p = profilAcademie(u);
    appliquer(p, false);
    ecrireProfilAcademie(u, p);
    return etatAcademie(u);
  });
}


// ===== Equipage.gs =====
// Equipage.gs — Motivation collective : chaque classe forme l'équipage d'un vaisseau.
//   Énergie ⚡ : chaque gain de l'Académie (réussite, shiny, série, CMD) apporte de l'énergie au vaisseau de la classe.
//                Plafond par élève et par jour : un élève seul ne fait pas avancer toute la classe.
//   Étapes    : le vaisseau se répare étape par étape (seuils proportionnels au nombre d'élèves de la classe).
//   Mission de la semaine : objectif commun qui change chaque lundi ; réussie = crédits pour chaque membre qui a aidé.
//   Équipage au complet : si 80 % de la classe a aidé cette semaine, chacun de ceux qui ont aidé gagne un cristal.
//   Pluie de météores : déclenchée par le professeur, l'énergie compte double pendant quelques minutes.
//   Journal de bord : les derniers événements du vaisseau.
// Coopératif seulement (décision du 13/12) : aucune classe n'est comparée aux autres, aucun élève n'est classé.
var ONGLET_EQUIPAGE = "Équipage - Vaisseaux";
var EQ_COL = { CLASSE: 0, ENERGIE: 1, ETAPE: 2, SEMAINES: 3, JOURNAL: 4, MAJ: 5 };

var ENERGIE_GAIN = { reussite: 10, parfait: 3, shiny: 8, serie: 15, cmdCristal: 3, cmdSecteur: 5 };
var ENERGIE_JOUR_MAX = 30;          // par élève et par jour (doublé pendant une pluie de météores)
var EQ_SEUIL_EQUIPAGE = 0.8;        // part de la classe qui doit avoir aidé dans la semaine

// Seuils par élève de la classe (énergie totale = seuil × nombre d'élèves)
var ETAPES_VAISSEAU = [
  { id: "epave", nom: "Épave au hangar", seuil: 0 },
  { id: "coque", nom: "Coque réparée", seuil: 15 },
  { id: "reacteurs", nom: "Réacteurs allumés", seuil: 40 },
  { id: "ailes", nom: "Ailes et radar", seuil: 75 },
  { id: "bouclier", nom: "Bouclier d'énergie", seuil: 120 },
  { id: "hyper", nom: "Hyperpropulseur", seuil: 180 },
  { id: "decollage", nom: "Décollage vers la nébuleuse", seuil: 250 },
];

// Missions de la semaine (une par semaine, à tour de rôle). Objectif proportionnel au nombre d'élèves.
var MISSIONS_EQUIPAGE = [
  { id: "carburant", titre: "Plein de carburant", texte: "Rassemblez {n} ⚡ d'énergie cette semaine.", texte1: "Rassemblez {n} ⚡ d'énergie cette semaine.", mesure: "energie", parEleve: 12 },
  { id: "reussites", titre: "Entraînement intensif", texte: "Réussissez {n} exercices cette semaine (tous ensemble).", texte1: "Réussissez {n} exercice cette semaine.", mesure: "reussites", parEleve: 1.5 },
  { id: "etoiles", titre: "Chasse aux étoiles brillantes", texte: "Réussissez {n} défis de cartes shiny cette semaine.", texte1: "Réussissez {n} défi de carte shiny cette semaine.", mesure: "shiny", parEleve: 0.4 },
  { id: "cmd", titre: "Exploration du secteur", texte: "Trouvez {n} cristaux ★ ou secteurs dans le CMD cette semaine.", texte1: "Trouvez {n} cristal ★ ou secteur dans le CMD cette semaine.", mesure: "cmd", parEleve: 0.6 },
];
GAINS_ACADEMIE.mission = { cristaux: 0, credits: 30 };     // mission de la semaine réussie (si l'élève a aidé)
GAINS_ACADEMIE.equipage = { cristaux: 1, credits: 20 };    // 80 % de la classe a aidé (si l'élève a aidé)

function entetesEquipage() { return ["Classe", "Énergie", "Étape", "Semaines (JSON)", "Journal de bord (JSON)", "Mis à jour"]; }
function ongletEquipage() { ENTETES[ONGLET_EQUIPAGE] = entetesEquipage(); return onglet(ONGLET_EQUIPAGE); }

// Semaine commençant le lundi (« S » + numéro depuis le 5 janvier 1970, un lundi) et jour (AAAA-MM-JJ)
function semaineEq(d) { return "S" + Math.floor(((d || new Date()).getTime() - Date.UTC(1970, 0, 5)) / (7 * 864e5)); }
function jourEq(d) { return (d || new Date()).toISOString().slice(0, 10); }
function missionDe(semaine) { return MISSIONS_EQUIPAGE[Number(String(semaine).slice(1)) % MISSIONS_EQUIPAGE.length]; }

function effectifClasse(classe) {
  var n = 0;
  lignesPartagees(ONGLETS.ELEVES).forEach(function (l) { if (String(l[3]) === classe && String(l[4]).toUpperCase() !== "NON") n++; });
  return Math.max(1, n);
}
function objectifMission(m, effectif) { return Math.max(1, Math.ceil(m.parEleve * effectif)); }
function etapeDe(energie, effectif) {
  var e = 0;
  ETAPES_VAISSEAU.forEach(function (x, i) { if (energie >= x.seuil * effectif) e = i; });
  return e;
}

function ligneVaisseau(classe) {
  var sh = ongletEquipage(), n = sh.getLastRow();
  if (n >= 2) {
    var cl = sh.getRange(2, 1, n - 1, 1).getValues();
    for (var i = 0; i < cl.length; i++) if (String(cl[i][0]) === classe) {
      var l = sh.getRange(i + 2, 1, 1, entetesEquipage().length).getValues()[0];
      return { ligne: i + 2, classe: classe, energie: Number(l[EQ_COL.ENERGIE]) || 0, etape: etapeDe(Number(l[EQ_COL.ENERGIE]) || 0, effectifClasse(classe)),
        semaines: jsonOu(l[EQ_COL.SEMAINES], {}), journal: jsonOu(l[EQ_COL.JOURNAL], []) };
    }
  }
  return { ligne: 0, classe: classe, energie: 0, etape: 0, semaines: {}, journal: [] };
}

// La colonne Étape montre le nom ; l'indice est recalculé depuis l'énergie à la lecture.
function ecrireVaisseau(v) {
  // On ne garde que les 3 dernières semaines et les 30 derniers événements
  var ks = Object.keys(v.semaines).sort(function (a, b) { return Number(a.slice(1)) - Number(b.slice(1)); });
  while (ks.length > 3) delete v.semaines[ks.shift()];
  v.journal = v.journal.slice(-30);
  var valeurs = [v.classe, v.energie, ETAPES_VAISSEAU[v.etape].nom, JSON.stringify(v.semaines), JSON.stringify(v.journal), new Date()];
  var sh = ongletEquipage();
  if (v.ligne) sh.getRange(v.ligne, 1, 1, valeurs.length).setValues([valeurs]);
  else { sh.appendRow(valeurs); v.ligne = sh.getLastRow(); }
  oublier(ONGLET_EQUIPAGE);
}

function statsSemaine(v, semaine) {
  return v.semaines[semaine] || (v.semaines[semaine] = { energie: 0, reussites: 0, shiny: 0, cmd: 0, aides: [], fini: {} });
}
function noterJournal(v, texte) { v.journal.push({ le: new Date().toISOString(), texte: texte }); }
function nomCourt(u) { return (u.prenom || "Un membre") + (u.nom ? " " + String(u.nom).charAt(0) + "." : ""); }

function meteores() { return jsonOu(PropertiesService.getScriptProperties().getProperty("eq_meteores"), {}); }
function meteoresActifs(classe) {
  var m = meteores(), fin = m[classe] || m["*"];
  return fin && new Date(fin).getTime() > Date.now() ? fin : null;
}

/**
 * Appelée par academieGagner après de nouveaux gains : ajoute l'énergie (plafonnée par jour) au vaisseau de la classe,
 * compte la contribution pour la mission de la semaine et note les étapes franchies. N'interrompt jamais l'appelant.
 */
function equipageContribuer(u, baremes) {
  if (!u || u.role !== "eleve" || !u.classe || !baremes.length) return 0;
  try {
    return avecVerrou(function () {
      var props = PropertiesService.getScriptProperties();
      var classe = String(u.classe), effectif = effectifClasse(classe), x2 = !!meteoresActifs(classe);
      var brut = 0;
      baremes.forEach(function (b) { brut += ENERGIE_GAIN[b] || 0; });
      // Plafond du jour pour cet élève
      var cle = "eq_j_" + u.code, jour = jourEq(), deja = 0;
      var p = String(props.getProperty(cle) || "").split("|");
      if (p[0] === jour) deja = Number(p[1]) || 0;
      var max = ENERGIE_JOUR_MAX * (x2 ? 2 : 1);
      var energie = Math.max(0, Math.min(brut * (x2 ? 2 : 1), max - deja));
      props.setProperty(cle, jour + "|" + (deja + energie));

      var v = ligneVaisseau(classe), sem = semaineEq(), s = statsSemaine(v, sem);
      var avant = etapeDe(v.energie, effectif);
      v.energie += energie;
      s.energie += energie;
      baremes.forEach(function (b) {
        if (b === "reussite") s.reussites++;
        if (b === "shiny") s.shiny++;
        if (b === "cmdCristal" || b === "cmdSecteur") s.cmd++;
      });
      if (s.aides.indexOf(u.code) < 0) {
        s.aides.push(u.code);
        if (s.aides.length === Math.ceil(EQ_SEUIL_EQUIPAGE * effectif)) noterJournal(v, "👥 Équipage au complet : 80 % de la classe a aidé cette semaine. Un cristal pour chacun d'eux !");
      }
      if (energie > 0) noterJournal(v, "⚡ " + nomCourt(u) + " a apporté " + energie + " d'énergie" + (x2 ? " (météores ×2)" : "") + ".");
      var m = missionDe(sem);
      if (!s.fini.mission && s[m.mesure] >= objectifMission(m, effectif)) { s.fini.mission = true; noterJournal(v, "🏁 Mission « " + m.titre + " » accomplie !"); }
      v.etape = etapeDe(v.energie, effectif);
      for (var e = avant + 1; e <= v.etape; e++) noterJournal(v, "🛠️ Nouvelle étape du vaisseau : " + ETAPES_VAISSEAU[e].nom + " !");
      ecrireVaisseau(v);
      return energie;
    }, true);
  } catch (e) {
    journaliser("equipage", u.code, String(e && e.stack || e));
    return 0;
  }
}

// Récompenses collectives (mission, équipage au complet) de cette semaine et de la précédente, pour un élève qui a aidé.
function recompensesEquipage(u, v, effectif) {
  if (u.role !== "eleve") return;
  var gains = [], courante = Number(semaineEq().slice(1));
  [courante, courante - 1].forEach(function (k) {
    var s = v.semaines["S" + k];
    if (!s || s.aides.indexOf(u.code) < 0) return;
    if (s.fini && s.fini.mission) gains.push({ source: "mission:" + v.classe + ":S" + k, bareme: "mission" });
    if (s.aides.length >= Math.ceil(EQ_SEUIL_EQUIPAGE * effectif)) gains.push({ source: "equipage:" + v.classe + ":S" + k, bareme: "equipage" });
  });
  if (gains.length) academieGagner(u, gains);
}

function etatVaisseau(classe, u) {
  var effectif = effectifClasse(classe), v = ligneVaisseau(classe), sem = semaineEq(), s = statsSemaine(v, sem);
  if (u) recompensesEquipage(u, v, effectif);
  var etape = etapeDe(v.energie, effectif), suivante = ETAPES_VAISSEAU[etape + 1] || null;
  var m = missionDe(sem), objectif = objectifMission(m, effectif);
  var fin = new Date(Date.UTC(1970, 0, 5) + (Number(sem.slice(1)) + 1) * 7 * 864e5);
  return {
    classe: classe, effectif: effectif, energie: v.energie,
    etape: etape, etapes: ETAPES_VAISSEAU.map(function (x) { return { id: x.id, nom: x.nom, seuil: x.seuil * effectif }; }),
    suivante: suivante ? { nom: suivante.nom, seuil: suivante.seuil * effectif } : null,
    distance: suivante ? 0 : v.energie - ETAPES_VAISSEAU[ETAPES_VAISSEAU.length - 1].seuil * effectif, // au-delà : voyage
    mission: { id: m.id, titre: m.titre, texte: (objectif > 1 ? m.texte : m.texte1).replace("{n}", objectif), objectif: objectif, valeur: Math.min(objectif, s[m.mesure] || 0),
      reussie: !!(s.fini && s.fini.mission), fin: fin.toISOString(), recompense: GAINS_ACADEMIE.mission },
    equipage: { aides: s.aides.length, objectif: Math.ceil(EQ_SEUIL_EQUIPAGE * effectif), recompense: GAINS_ACADEMIE.equipage,
      moi: u && u.role === "eleve" ? s.aides.indexOf(u.code) >= 0 : null },
    meteores: meteoresActifs(classe),
    journal: v.journal.slice(-15).reverse(),
    energieJour: u && u.role === "eleve" ? energieDuJour(u) : null,
    energieJourMax: ENERGIE_JOUR_MAX * (meteoresActifs(classe) ? 2 : 1),
  };
}

function energieDuJour(u) {
  var p = String(PropertiesService.getScriptProperties().getProperty("eq_j_" + u.code) || "").split("|");
  return p[0] === jourEq() ? Number(p[1]) || 0 : 0;
}

function classesConnues() {
  var c = {};
  lignesPartagees(ONGLETS.ELEVES).forEach(function (l) { if (String(l[3]) && String(l[4]).toUpperCase() !== "NON") c[String(l[3])] = true; });
  return Object.keys(c).sort();
}

// L'élève voit le vaisseau de sa classe ; le professeur choisit la classe (req.classe).
function actionEquipageEtat(req) {
  var u = exigerEleve(req);
  if (u.role === "prof") {
    var classes = classesConnues();
    var classe = classes.indexOf(String(req.classe || "")) >= 0 ? String(req.classe) : classes[0];
    var r = classe ? etatVaisseau(classe, null) : null;
    return { ok: true, prof: true, classes: classes, vaisseau: r, energieGains: ENERGIE_GAIN };
  }
  if (!u.classe) throw new ErreurUtilisateur("Tu n'as pas encore de classe : demande à ton professeur.");
  return { ok: true, prof: false, vaisseau: etatVaisseau(String(u.classe), u), energieGains: ENERGIE_GAIN };
}

// Pluie de météores : énergie ×2 pendant 5 à 60 minutes, pour une classe ou pour toutes (« * »).
function actionAdminEquipageMeteores(req) {
  exigerProf(req);
  var classe = String(req.classe || "*"), minutes = Math.round(Number(req.minutes) || 15);
  if (minutes < 5 || minutes > 60) throw new ErreurUtilisateur("Durée : entre 5 et 60 minutes.");
  if (classe !== "*" && classesConnues().indexOf(classe) < 0) throw new ErreurUtilisateur("Classe inconnue.");
  return avecVerrou(function () {
    var props = PropertiesService.getScriptProperties();
    var m = meteores(), fin = new Date(Date.now() + minutes * 60000).toISOString();
    m[classe] = fin;
    props.setProperty("eq_meteores", JSON.stringify(m));
    (classe === "*" ? classesConnues() : [classe]).forEach(function (c) {
      var v = ligneVaisseau(c);
      noterJournal(v, "☄️ Pluie de météores pendant " + minutes + " minutes : l'énergie compte double !");
      ecrireVaisseau(v);
    });
    return { ok: true, fin: fin, classe: classe };
  }, true);
}


// ===== Parchemin.gs =====
// Parchemin.gs — Easter egg final : le parchemin de Shadowheart.
// Réservé à l'élite : il se débloque quand TOUTES les cartes de TOUS les albums sont shiny
// (albums de Cartes.gs par application, et cartes du CMD). Une fois débloqué, il le reste.
// Le texte n'est envoyé qu'aux élèves qui l'ont débloqué (et au professeur) ; il n'est ni dans le dépôt ni dans le site.
// Le texte vit dans les propriétés du script (« parchemin_texte »), importé par le fichier privé Import-parchemin.gs.
// Ici, seulement un exemple : le dépôt et le site sont publics.
var PARCHEMIN_EXEMPLE = {
  soliloque: ["(Texte du parchemin pas encore importé :", "lancer importerParchemin() dans Apps Script.)"],
  adieu: ["…"],
  magicien: { nom: "Shadowheart", titre: "Archmage of Code, Keeper of the Auralis Academy" },
};
function texteParchemin() {
  try { var t = JSON.parse(PropertiesService.getScriptProperties().getProperty("parchemin_texte") || "null"); if (t && t.soliloque) return t; } catch (e) { /* exemple */ }
  return PARCHEMIN_EXEMPLE;
}

// Cartes du CMD (CARDS_CATALOG de modules/cmd/index.html)
var CMD_CARTES = ["hub", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9", "s10", "astral",
  "c_cosmo", "c_bot7", "c_vega", "c_lyra", "c_kryx", "c_calmar", "c_tri", "c_joker", "c_tresor"];
var NOMS_ALBUMS = { calc: "Tableur", web: "HTML et CSS", word: "Traitement de texte", commun: "Cartes communes", cmd: "Invite de commande", mat: "Le matériel", log: "Logiciels et systèmes", cla: "Utiliser le clavier", txt: "Traitement de texte (AstroTexte)", dia: "Présentations" };
// Albums des modules encore MASQUÉS aux élèves (modules/modules.json) : ils ne comptent pas pour le parchemin.
// À l'ouverture d'un module, retirer son album de cette liste (sinon le parchemin s'obtiendrait sans lui).
var ALBUMS_HORS_PARCHEMIN = []; // albums des modules encore masqués (ne comptent pas pour le parchemin)

function cleParchemin(code) { return "parchemin_" + code; }
function parcheminDebloque(u) {
  if (!u || u.role !== "eleve") return false;
  try { return !!PropertiesService.getScriptProperties().getProperty(cleParchemin(u.code)); } catch (e) { return false; }
}

// Cartes du CMD de l'élève : partie passée par cmd.sauver, sinon la dernière sauvegarde du classeur
function cartesCmd(code, partie) {
  var p = partie || null;
  if (!p) try { var t = partieCmdDe(code); p = t ? JSON.parse(t) : null; } catch (e) { p = null; }
  return p && p.cards && typeof p.cards === "object" ? p.cards : {};
}

/** Progression de chaque album : [{ id, nom, shiny, total }]. */
function albumsParchemin(code, partieCmd) {
  var col = collectionDe(code).cartes, parApp = {};
  CARTES.forEach(function (c) {
    if (ALBUMS_HORS_PARCHEMIN.indexOf(c.app) >= 0) return;
    var a = parApp[c.app] || (parApp[c.app] = { id: c.app, nom: NOMS_ALBUMS[c.app] || c.app, shiny: 0, total: 0 });
    a.total++;
    if (col[c.id] && col[c.id].shiny) a.shiny++;
  });
  var cmd = cartesCmd(code, partieCmd), nCmd = 0;
  CMD_CARTES.forEach(function (id) { if (cmd[id] && cmd[id].shiny === true) nCmd++; });
  var albums = Object.keys(parApp).map(function (k) { return parApp[k]; });
  albums.push({ id: "cmd", nom: NOMS_ALBUMS.cmd, shiny: nCmd, total: CMD_CARTES.length });
  return albums;
}

/**
 * Vérifie si l'élève vient de tout obtenir en shiny ; appelée après un nouveau shiny (booster, défi) et après une
 * sauvegarde du CMD. Le plus rapide d'abord (CMD), puis l'album. Ne lève jamais d'erreur.
 */
function verifierParchemin(u, partieCmd) {
  if (!u || u.role !== "eleve" || parcheminDebloque(u)) return false;
  try {
    var cmd = cartesCmd(u.code, partieCmd);
    for (var i = 0; i < CMD_CARTES.length; i++) if (!(cmd[CMD_CARTES[i]] && cmd[CMD_CARTES[i]].shiny === true)) return false;
    var albums = albumsParchemin(u.code, partieCmd);
    if (!albums.every(function (a) { return a.total > 0 && a.shiny >= a.total; })) return false;
    PropertiesService.getScriptProperties().setProperty(cleParchemin(u.code), new Date().toISOString());
    journaliser("parchemin", u.code, "Parchemin débloqué : toutes les cartes shiny");
    return true;
  } catch (e) {
    journaliser("parchemin", u.code, String(e && e.stack || e));
    return false;
  }
}

function actionParcheminEtat(req) {
  var u = exigerEleve(req);
  if (u.role === "prof") return { ok: true, prof: true, debloque: true, texte: texteParchemin() };
  if (!parcheminDebloque(u)) verifierParchemin(u);
  var ok = parcheminDebloque(u);
  // Tant qu'il est scellé, rien n'est révélé : ni le texte, ni la règle exacte.
  return ok ? { ok: true, debloque: true, le: PropertiesService.getScriptProperties().getProperty(cleParchemin(u.code)), texte: texteParchemin() } : { ok: true, debloque: false };
}


// ===== WebEngine.gs =====
// WebEngine.gs — COPIE AUTOMATIQUE de modules/html-css/js/moteur/web-engine.js (ne pas modifier ici : lancer node tools/sync-engine.js)
/*
 * web-engine.js — Moteur HTML/CSS pédagogique (messages en français).
 *
 * Ce fichier est PARTAGÉ entre :
 *   - le site (chargé par <script src="modules/html-css/js/moteur/web-engine.js">) ;
 *   - Google Apps Script (copie identique dans apps-script/html-css/WebEngine.gs).
 * Il ne doit donc utiliser ni DOM, ni modules ES, ni API propre au navigateur :
 * Apps Script ne sait pas lire du HTML, ce moteur le fait à sa place.
 *
 * Fonctions principales (objet global WebEngine) :
 *   - parseHTML(source)            → { document, erreurs }   arbre de balises + erreurs de syntaxe (ligne, message)
 *   - parseCSS(source)             → { regles, erreurs }     règles CSS + erreurs (accolade, point-virgule, propriété inconnue…)
 *   - analyser({ html, css })      → page analysée (arbre + feuilles de style liées ou internes + styles en ligne)
 *   - selectionner(page, sélecteur) → éléments correspondants (type, .classe, #id, [attr], descendant, >, +, ~, :first-child…)
 *   - style(page, élément, prop)   → valeur calculée (cascade, spécificité, !important, héritage, raccourcis)
 *   - gradeAll(tâches, fichiers)   → correction détaillée { score, max, details }
 *   - diagnose(fichiers)           → conseils pédagogiques (erreurs fréquentes)
 *
 * Aucune réponse attendue n'est stockée ici : les corrigés vivent dans les entraînements (sans enjeu)
 * ou dans l'onglet caché « Web - Corrigés » du classeur (formatifs, sommatifs).
 */
(function (root) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Connaissances HTML
  // ---------------------------------------------------------------------------
  var VIDES = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, source: 1, track: 1, wbr: 1 };
  var TEXTE_BRUT = { style: 1, script: 1, title: 1, textarea: 1 };
  // Balises fermées implicitement par l'ouverture d'une autre (règles simplifiées du HTML5)
  var FERME_P = "address article aside blockquote div dl fieldset footer form h1 h2 h3 h4 h5 h6 header hr main nav ol p pre section table ul figure figcaption".split(" ");
  var IMPLICITES = { li: { li: 1 }, dt: { dt: 1, dd: 1 }, dd: { dt: 1, dd: 1 }, option: { option: 1 }, tr: { tr: 1, td: 1, th: 1 }, td: { td: 1, th: 1 }, th: { td: 1, th: 1 } };
  var CONNUES = ("html head body title meta link style script base main header footer nav section article aside div span p a img br hr " +
    "h1 h2 h3 h4 h5 h6 ul ol li dl dt dd strong em b i u s small mark sub sup code pre kbd blockquote q cite abbr time address " +
    "table thead tbody tfoot tr td th caption colgroup col form label input button select option optgroup textarea fieldset legend " +
    "figure figcaption picture source video audio track iframe canvas svg noscript template details summary dialog progress meter output data wbr embed object area map").split(" ");
  var BALISES = {}; CONNUES.forEach(function (t) { BALISES[t] = 1; });

  function Erreur(ligne, message, gravite) { return { ligne: ligne, message: message, gravite: gravite || "erreur" }; }

  // ---------------------------------------------------------------------------
  // 2. Analyse HTML (tolérante, comme un navigateur, mais qui note chaque erreur)
  // ---------------------------------------------------------------------------
  function noeudElement(tag, attrs, ligne, parent) {
    return { type: "element", tag: tag, attrs: attrs, enfants: [], parent: parent, ligne: ligne, fermeExplicite: false };
  }

  function parseHTML(source) {
    source = String(source == null ? "" : source);
    var erreurs = [];
    var doc = { type: "document", tag: "#document", attrs: {}, enfants: [], parent: null, ligne: 1, doctype: false };
    var pile = [doc];
    var i = 0, n = source.length, ligne = 1;
    var courant = function () { return pile[pile.length - 1]; };
    function avancer(jusque) { for (; i < jusque; i++) if (source.charCodeAt(i) === 10) ligne++; }
    function ajouterTexte(t) {
      if (!t) return;
      var p = courant(), dernier = p.enfants[p.enfants.length - 1];
      if (dernier && dernier.type === "texte") dernier.texte += t;
      else p.enfants.push({ type: "texte", texte: t, parent: p, ligne: ligne });
    }
    function fermerImplicite(tag) {
      var p = courant();
      if (p.tag === "p" && FERME_P.indexOf(tag) >= 0) { pile.pop(); return; }
      // ex. un nouveau <tr> ferme la cellule puis la ligne en cours
      while (IMPLICITES[tag] && IMPLICITES[tag][courant().tag] && pile.length > 1) pile.pop();
    }

    while (i < n) {
      var lt = source.indexOf("<", i);
      if (lt < 0) { var reste = source.slice(i); avancer(n); ajouterTexte(reste); break; }
      if (lt > i) { var t = source.slice(i, lt); avancer(lt); ajouterTexte(t); }
      // Commentaire
      if (source.substr(i, 4) === "<!--") {
        var fin = source.indexOf("-->", i + 4);
        var l0 = ligne;
        if (fin < 0) { erreurs.push(Erreur(l0, "Commentaire jamais fermé : il manque « --> ».")); avancer(n); break; }
        courant().enfants.push({ type: "commentaire", texte: source.slice(i + 4, fin), parent: courant(), ligne: l0 });
        avancer(fin + 3); continue;
      }
      // Doctype
      if (/^<!doctype/i.test(source.substr(i, 9))) {
        var fd = source.indexOf(">", i);
        if (doc.enfants.some(function (e) { return e.type === "element"; })) erreurs.push(Erreur(ligne, "<!DOCTYPE html> doit être la toute première ligne du fichier.", "avertissement"));
        doc.doctype = true; avancer(fd < 0 ? n : fd + 1); continue;
      }
      // Balise fermante
      var mFin = /^<\/\s*([a-zA-Z][a-zA-Z0-9-]*)\s*>/.exec(source.slice(i, i + 200));
      if (mFin) {
        var tagF = mFin[1].toLowerCase();
        var lf = ligne;
        avancer(i + mFin[0].length);
        if (VIDES[tagF]) { erreurs.push(Erreur(lf, "<" + tagF + "> est une balise orpheline : elle ne se ferme pas avec </" + tagF + ">.", "avertissement")); continue; }
        var k = pile.length - 1;
        while (k > 0 && pile[k].tag !== tagF) k--;
        if (k === 0) { erreurs.push(Erreur(lf, "</" + tagF + "> ferme une balise <" + tagF + "> qui n'a jamais été ouverte.")); continue; }
        for (var j = pile.length - 1; j > k; j--) {
          var oublie = pile[j];
          // p, li, td… peuvent se fermer seules : ce n'est pas une erreur en HTML5
          if (!(oublie.tag in { p: 1, li: 1, dt: 1, dd: 1, option: 1, tr: 1, td: 1, th: 1 }))
            erreurs.push(Erreur(oublie.ligne, "La balise <" + oublie.tag + "> (ligne " + oublie.ligne + ") n'est pas fermée avant </" + tagF + ">. Il manque </" + oublie.tag + ">."));
        }
        pile[k].fermeExplicite = true;
        pile.length = k;
        continue;
      }
      // Balise ouvrante
      var mDeb = /^<([a-zA-Z][a-zA-Z0-9-]*)/.exec(source.slice(i, i + 100));
      if (!mDeb) { avancer(i + 1); ajouterTexte("<"); continue; }
      var tag = mDeb[1].toLowerCase(), lo = ligne;
      var j2 = i + mDeb[0].length, attrs = {}, auto = false, ferme = false;
      while (j2 < n) {
        while (j2 < n && /\s/.test(source[j2])) j2++;
        if (source[j2] === ">") { ferme = true; j2++; break; }
        if (source[j2] === "/" && source[j2 + 1] === ">") { auto = true; ferme = true; j2 += 2; break; }
        if (source[j2] === "<") break; // « > » oublié
        var mA = /^([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/.exec(source.slice(j2, j2 + 2000));
        if (!mA) { j2++; continue; }
        var nom = mA[1].toLowerCase();
        var val = mA[2] != null ? mA[2] : mA[3] != null ? mA[3] : mA[4] != null ? mA[4] : "";
        if (mA[0].indexOf("=") >= 0 && mA[2] == null && mA[3] == null && mA[4] == null)
          erreurs.push(Erreur(lo, "L'attribut " + nom + " de <" + tag + "> n'a pas de valeur après le « = »."));
        if (/=\s*"/.test(mA[0]) === false && /=\s*'/.test(mA[0]) === false && mA[4] != null && /[\s]/.test(source[j2 + mA[0].length] || "") === false && source[j2 + mA[0].length] === '"')
          erreurs.push(Erreur(lo, "Guillemet mal placé dans l'attribut " + nom + " de <" + tag + ">."));
        if (Object.prototype.hasOwnProperty.call(attrs, nom)) erreurs.push(Erreur(lo, "L'attribut " + nom + " est écrit deux fois dans <" + tag + "> : seul le premier compte.", "avertissement"));
        else attrs[nom] = val;
        j2 += mA[0].length;
      }
      if (!ferme) erreurs.push(Erreur(lo, "La balise <" + tag + "> n'est pas terminée : il manque le « > »."));
      avancer(j2);
      if (!BALISES[tag]) erreurs.push(Erreur(lo, "<" + tag + "> n'est pas une balise HTML connue (faute de frappe ?).", "avertissement"));
      fermerImplicite(tag);
      var el = noeudElement(tag, attrs, lo, courant());
      courant().enfants.push(el);
      if (VIDES[tag]) continue;
      if (auto) { erreurs.push(Erreur(lo, "<" + tag + " /> : en HTML, seules les balises orphelines (img, br, hr, input, meta, link) peuvent s'écrire ainsi.", "avertissement")); pile.push(el); continue; }
      if (TEXTE_BRUT[tag]) {
        var finBrut = source.toLowerCase().indexOf("</" + tag, i);
        var contenu = source.slice(i, finBrut < 0 ? n : finBrut);
        el.enfants.push({ type: "texte", texte: contenu, parent: el, ligne: ligne });
        el.ligneContenu = ligne;
        avancer(finBrut < 0 ? n : finBrut);
        if (finBrut < 0) { erreurs.push(Erreur(lo, "<" + tag + "> n'est jamais fermée : il manque </" + tag + ">.")); break; }
        var fb = source.indexOf(">", finBrut);
        avancer(fb < 0 ? n : fb + 1);
        el.fermeExplicite = true;
        continue;
      }
      pile.push(el);
    }
    for (var q = pile.length - 1; q > 0; q--) {
      var o = pile[q];
      if (!(o.tag in { p: 1, li: 1, dt: 1, dd: 1, option: 1, tr: 1, td: 1, th: 1, html: 1, body: 1, head: 1 }))
        erreurs.push(Erreur(o.ligne, "La balise <" + o.tag + "> (ligne " + o.ligne + ") n'est jamais fermée : il manque </" + o.tag + ">."));
    }
    return { document: doc, erreurs: erreurs };
  }

  // ---------------------------------------------------------------------------
  // 3. Analyse CSS
  // ---------------------------------------------------------------------------
  var PROPRIETES = ("color background background-color background-image background-repeat background-position background-size background-attachment " +
    "font font-family font-size font-weight font-style font-variant line-height letter-spacing word-spacing text-align text-decoration text-transform text-indent text-shadow white-space vertical-align " +
    "width height min-width max-width min-height max-height margin margin-top margin-right margin-bottom margin-left padding padding-top padding-right padding-bottom padding-left " +
    "border border-width border-style border-color border-top border-right border-bottom border-left border-radius border-collapse border-spacing " +
    "border-top-width border-right-width border-bottom-width border-left-width border-top-style border-right-style border-bottom-style border-left-style border-top-color border-right-color border-bottom-color border-left-color " +
    "border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius outline box-shadow box-sizing " +
    "display position top right bottom left z-index float clear overflow overflow-x overflow-y visibility opacity cursor list-style list-style-type list-style-position list-style-image " +
    "flex flex-direction flex-wrap flex-flow justify-content align-items align-content align-self flex-grow flex-shrink flex-basis order gap row-gap column-gap " +
    "grid grid-template-columns grid-template-rows grid-template-areas grid-column grid-row grid-area " +
    "transition transform animation content object-fit table-layout caption-side empty-cells quotes resize user-select pointer-events filter").split(" ");
  var PROPS = {}; PROPRIETES.forEach(function (p) { PROPS[p] = 1; });
  var CONFUSIONS = { colour: "color", "background-colour": "background-color", "text-color": "color", "font-color": "color", "font-colour": "color", "text-size": "font-size", "font-weight-bold": "font-weight", "align": "text-align", "text-align-center": "text-align", "border-colour": "border-color", "colors": "color", "couleur": "color", "taille": "font-size", "fond": "background-color", "police": "font-family", "bordure": "border", "marge": "margin", "largeur": "width", "hauteur": "height" };

  function lignesAvant(s, pos) { var l = 1; for (var k = 0; k < pos; k++) if (s.charCodeAt(k) === 10) l++; return l; }

  function parseCSS(source, ligneDepart) {
    source = String(source == null ? "" : source);
    var decal = (ligneDepart || 1) - 1;
    var erreurs = [], regles = [];
    // Commentaires remplacés par des espaces (garde les numéros de ligne)
    var s = source.replace(/\/\*[\s\S]*?(\*\/|$)/g, function (c, f) {
      if (!f) erreurs.push(Erreur(decal + lignesAvant(source, source.indexOf(c)), "Commentaire CSS jamais fermé : il manque « */ »."));
      return c.replace(/[^\n]/g, " ");
    });
    var ordre = 0;
    function lireBloc(debut, fin, media) {
      var pos = debut;
      while (pos < fin) {
        var acc = s.indexOf("{", pos);
        var accF = s.indexOf("}", pos);
        if (accF >= 0 && accF < fin && (acc < 0 || accF < acc)) {
          if (s.slice(pos, accF).trim()) erreurs.push(Erreur(decal + lignesAvant(s, pos), "Texte « " + s.slice(pos, accF).trim().slice(0, 30) + " » sans accolade ouvrante « { »."));
          else erreurs.push(Erreur(decal + lignesAvant(s, accF), "Accolade fermante « } » en trop."));
          pos = accF + 1; continue;
        }
        if (acc < 0 || acc >= fin) {
          if (s.slice(pos, fin).trim()) erreurs.push(Erreur(decal + lignesAvant(s, pos), "« " + s.slice(pos, fin).trim().slice(0, 30) + " » : il manque l'accolade ouvrante « { » et les déclarations."));
          return;
        }
        var tete = s.slice(pos, acc).trim();
        var ligneRegle = decal + lignesAvant(s, pos + (s.slice(pos, acc).length - s.slice(pos, acc).replace(/^\s+/, "").length));
        // Fin du bloc : accolade correspondante
        var prof = 1, k = acc + 1;
        while (k < fin && prof > 0) { if (s[k] === "{") prof++; else if (s[k] === "}") prof--; if (prof > 0) k++; }
        var ferme = prof === 0;
        if (!ferme) erreurs.push(Erreur(ligneRegle, "La règle « " + (tete || "?") + " » n'est jamais fermée : il manque « } »."));
        if (/^@media/i.test(tete)) { lireBloc(acc + 1, k, tete.replace(/^@media\s*/i, "")); pos = k + 1; continue; }
        if (/^@/.test(tete)) { pos = k + 1; continue; }
        var corps = s.slice(acc + 1, k);
        if (!ferme) { var autre = corps.search(/[^;{}]*\{/); if (autre > 0) { corps = corps.slice(0, autre); k = acc + 1 + autre - 1; } }
        if (!tete) erreurs.push(Erreur(ligneRegle, "Une règle n'a pas de sélecteur avant « { »."));
        var selecteurs = tete.split(",").map(function (x) { return x.trim().replace(/\s+/g, " "); }).filter(Boolean);
        selecteurs.forEach(function (sel) { try { analyserSelecteur(sel); } catch (e) { erreurs.push(Erreur(ligneRegle, "Sélecteur incorrect : « " + sel + " »" + (e.message ? " (" + e.message + ")" : "") + ".")); } });
        var decls = lireDeclarations(corps, decal + lignesAvant(s, acc + 1) - 1, erreurs);
        regles.push({ selecteurs: selecteurs, texteSelecteur: tete, declarations: decls, ligne: ligneRegle, media: media || null, ordre: ordre++ });
        pos = k + 1;
      }
    }
    lireBloc(0, s.length, null);
    return { regles: regles, erreurs: erreurs };
  }

  function lireDeclarations(corps, ligneBase, erreurs) {
    var decls = [];
    var morceaux = [], pos = 0, guill = null;
    for (var k = 0; k <= corps.length; k++) {
      var c = corps[k];
      if (guill) { if (c === guill) guill = null; continue; }
      if (c === '"' || c === "'") { guill = c; continue; }
      if (c === ";" || k === corps.length) { morceaux.push({ texte: corps.slice(pos, k), debut: pos, finale: k === corps.length }); pos = k + 1; }
    }
    morceaux.forEach(function (m) {
      var brut = m.texte;
      if (!brut.trim()) return;
      var l = ligneBase + lignesAvant(corps, m.debut + (brut.length - brut.replace(/^\s+/, "").length));
      var deux = brut.indexOf(":");
      if (deux < 0) { erreurs.push(Erreur(l, "« " + brut.trim().slice(0, 40) + " » : il manque les deux-points « : » entre la propriété et la valeur.")); return; }
      var prop = brut.slice(0, deux).trim().toLowerCase();
      var valeur = brut.slice(deux + 1).trim();
      // Point-virgule oublié : deux déclarations collées (« color: red background: blue »)
      var colle = /^(.*?)\s+([a-z-]+)\s*:\s*(.+)$/i.exec(valeur);
      if (colle && PROPS[colle[2].toLowerCase()]) {
        erreurs.push(Erreur(l, "Il manque un point-virgule « ; » après « " + prop + ": " + colle[1] + " ». Sans lui, la ligne suivante est ignorée."));
        valeur = colle[1];
      }
      var important = /!\s*important\s*$/i.test(valeur);
      if (important) valeur = valeur.replace(/!\s*important\s*$/i, "").trim();
      if (!prop) { erreurs.push(Erreur(l, "Une déclaration n'a pas de nom de propriété avant « : ».")); return; }
      if (!valeur) { erreurs.push(Erreur(l, "La propriété « " + prop + " » n'a pas de valeur.")); return; }
      if (!PROPS[prop] && !/^--/.test(prop) && !/^-(webkit|moz|ms)-/.test(prop)) {
        erreurs.push(Erreur(l, "« " + prop + " » n'est pas une propriété CSS" + (CONFUSIONS[prop] ? " : écris plutôt « " + CONFUSIONS[prop] + " »." : " connue (faute de frappe ?)."), "erreur"));
        return;
      }
      if (/\d\s+(px|em|rem|%|pt|vh|vw)\b/i.test(valeur)) erreurs.push(Erreur(l, "« " + valeur + " » : pas d'espace entre le nombre et l'unité (écris par exemple 12px).", "erreur"));
      else if (/^(width|height|margin|padding|font-size|top|left|right|bottom|border-width|border-radius|gap)/.test(prop) && /(^|\s)[1-9]\d*(\.\d+)?(\s|$)/.test(valeur) && prop !== "line-height")
        erreurs.push(Erreur(l, "« " + prop + ": " + valeur + " » : il manque l'unité (px, em, %…). Seul 0 peut s'écrire sans unité.", "erreur"));
      decls.push({ prop: prop, valeur: valeur, important: important, ligne: l });
    });
    return decls;
  }

  // ---------------------------------------------------------------------------
  // 4. Sélecteurs
  // ---------------------------------------------------------------------------
  // Un sélecteur complexe = suite de composés séparés par des combinateurs (" ", ">", "+", "~")
  function analyserSelecteur(sel) {
    var parts = [], i = 0, s = sel.trim(), comb = null;
    if (!s) throw new Error("vide");
    while (i < s.length) {
      var ws = /^\s*([>+~])\s*|^\s+/.exec(s.slice(i));
      if (ws && ws[0]) { comb = ws[1] || " "; i += ws[0].length; continue; }
      var comp = { tag: null, id: null, classes: [], attrs: [], pseudos: [] }, lu = false;
      while (i < s.length && !/[\s>+~]/.test(s[i])) {
        var r = s.slice(i), m;
        if ((m = /^\*/.exec(r))) { comp.tag = "*"; }
        else if ((m = /^[a-zA-Z][a-zA-Z0-9-]*/.exec(r))) { comp.tag = m[0].toLowerCase(); }
        else if ((m = /^#([a-zA-Z_-][\w-]*)/.exec(r))) { comp.id = m[1]; }
        else if ((m = /^\.([a-zA-Z_-][\w-]*)/.exec(r))) { comp.classes.push(m[1]); }
        else if ((m = /^\[\s*([\w-]+)\s*(?:([~|^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+)))?\s*\]/.exec(r))) { comp.attrs.push({ nom: m[1].toLowerCase(), op: m[2] || null, val: m[3] != null ? m[3] : m[4] != null ? m[4] : m[5] }); }
        else if ((m = /^::?([a-zA-Z-]+)(\([^)]*\))?/.exec(r))) { comp.pseudos.push({ nom: m[1].toLowerCase(), arg: m[2] ? m[2].slice(1, -1).trim() : null, element: r[1] === ":" }); }
        else throw new Error("caractère « " + r[0] + " » inattendu");
        i += m[0].length; lu = true;
      }
      if (!lu) throw new Error("combinateur sans élément");
      parts.push({ comb: parts.length ? comb || " " : null, comp: comp });
      comb = null;
    }
    if (comb) throw new Error("se termine par « " + comb + " »");
    return parts;
  }

  function specificite(sel) {
    var a = 0, b = 0, c = 0;
    analyserSelecteur(sel).forEach(function (p) {
      if (p.comp.id) a++;
      b += p.comp.classes.length + p.comp.attrs.length + p.comp.pseudos.filter(function (x) { return !x.element; }).length;
      if (p.comp.tag && p.comp.tag !== "*") c++;
      c += p.comp.pseudos.filter(function (x) { return x.element; }).length;
    });
    return [a, b, c];
  }

  function freresElements(e) { return e.parent ? e.parent.enfants.filter(function (x) { return x.type === "element"; }) : [e]; }
  // États interactifs (:hover, :focus…) : l'élément « peut » être dans cet état ; on les traite à part (option etats).
  var ETATS = { hover: 1, focus: 1, active: 1, visited: 1, link: 1, "focus-within": 1, "focus-visible": 1, checked: 1 };

  function correspondCompose(e, comp, opts) {
    if (!e || e.type !== "element") return false;
    if (comp.tag && comp.tag !== "*" && comp.tag !== e.tag) return false;
    if (comp.id && e.attrs.id !== comp.id) return false;
    var cls = (e.attrs["class"] || "").split(/\s+/);
    for (var k = 0; k < comp.classes.length; k++) if (cls.indexOf(comp.classes[k]) < 0) return false;
    for (k = 0; k < comp.attrs.length; k++) {
      var a = comp.attrs[k], v = e.attrs[a.nom];
      if (v == null) return false;
      if (a.op === "=" && v !== a.val) return false;
      if (a.op === "~=" && v.split(/\s+/).indexOf(a.val) < 0) return false;
      if (a.op === "^=" && v.indexOf(a.val) !== 0) return false;
      if (a.op === "$=" && v.slice(-a.val.length) !== a.val) return false;
      if (a.op === "*=" && v.indexOf(a.val) < 0) return false;
    }
    for (k = 0; k < comp.pseudos.length; k++) {
      var p = comp.pseudos[k], fr = freresElements(e), idx = fr.indexOf(e);
      if (p.element) { if (!(opts && opts.pseudoElements)) return false; continue; }
      if (ETATS[p.nom]) { if (!(opts && opts.etats)) return false; continue; }
      if (p.nom === "first-child" && idx !== 0) return false;
      if (p.nom === "last-child" && idx !== fr.length - 1) return false;
      if (p.nom === "only-child" && fr.length !== 1) return false;
      if (p.nom === "nth-child" && !nth(p.arg, idx + 1)) return false;
      if (p.nom === "not") { try { if (correspond(e, p.arg, opts)) return false; } catch (err) { return false; } }
    }
    return true;
  }
  function nth(arg, pos) {
    arg = String(arg || "").replace(/\s/g, "").toLowerCase();
    if (arg === "odd") return pos % 2 === 1;
    if (arg === "even") return pos % 2 === 0;
    var m = /^(-?\d*)n([+-]\d+)?$/.exec(arg);
    if (m) { var a = m[1] === "" ? 1 : m[1] === "-" ? -1 : +m[1], b = +(m[2] || 0); return a === 0 ? pos === b : (pos - b) / a >= 0 && (pos - b) % a === 0; }
    return pos === +arg;
  }
  function correspondParts(e, parts, k, opts) {
    if (!correspondCompose(e, parts[k].comp, opts)) return false;
    if (k === 0) return true;
    var comb = parts[k].comb;
    if (comb === ">") return correspondParts(e.parent, parts, k - 1, opts);
    if (comb === " ") { for (var p = e.parent; p && p.type === "element"; p = p.parent) if (correspondParts(p, parts, k - 1, opts)) return true; return false; }
    var fr = freresElements(e), idx = fr.indexOf(e);
    if (comb === "+") return idx > 0 && correspondParts(fr[idx - 1], parts, k - 1, opts);
    if (comb === "~") { for (var q = idx - 1; q >= 0; q--) if (correspondParts(fr[q], parts, k - 1, opts)) return true; return false; }
    return false;
  }
  function correspond(e, sel, opts) {
    return String(sel).split(",").some(function (s) { var parts = analyserSelecteur(s); return correspondParts(e, parts, parts.length - 1, opts); });
  }

  function tousElements(racine) {
    var out = [];
    (function visiter(n) { n.enfants.forEach(function (c) { if (c.type === "element") { out.push(c); visiter(c); } }); })(racine);
    return out;
  }

  // ---------------------------------------------------------------------------
  // 5. Valeurs CSS : normalisation (couleurs, longueurs, raccourcis)
  // ---------------------------------------------------------------------------
  var COULEURS = { black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080",
    gray: "#808080", grey: "#808080", silver: "#c0c0c0", maroon: "#800000", navy: "#000080", teal: "#008080", olive: "#808000", lime: "#00ff00", aqua: "#00ffff", cyan: "#00ffff",
    fuchsia: "#ff00ff", magenta: "#ff00ff", pink: "#ffc0cb", brown: "#a52a2a", gold: "#ffd700", beige: "#f5f5dc", ivory: "#fffff0", khaki: "#f0e68c", coral: "#ff7f50",
    salmon: "#fa8072", tomato: "#ff6347", crimson: "#dc143c", indigo: "#4b0082", violet: "#ee82ee", turquoise: "#40e0d0", skyblue: "#87ceeb", lightblue: "#add8e6",
    darkblue: "#00008b", darkgreen: "#006400", darkred: "#8b0000", lightgray: "#d3d3d3", lightgrey: "#d3d3d3", darkgray: "#a9a9a9", darkgrey: "#a9a9a9",
    lightgreen: "#90ee90", lightyellow: "#ffffe0", whitesmoke: "#f5f5f5", steelblue: "#4682b4", royalblue: "#4169e1", dodgerblue: "#1e90ff", chocolate: "#d2691e",
    tan: "#d2b48c", lavender: "#e6e6fa", mintcream: "#f5fffa", aliceblue: "#f0f8ff", slategray: "#708090", forestgreen: "#228b22", seagreen: "#2e8b57", firebrick: "#b22222",
    hotpink: "#ff69b4", deeppink: "#ff1493", orchid: "#da70d6", plum: "#dda0dd", wheat: "#f5deb3", linen: "#faf0e6", snow: "#fffafa", honeydew: "#f0fff0", transparent: "transparent" };
  var COULEURS_FR = { rouge: "red", bleu: "blue", vert: "green", jaune: "yellow", noir: "black", blanc: "white", gris: "gray", violet: "violet", rose: "pink", marron: "brown" };

  function hex2(n) { n = Math.max(0, Math.min(255, Math.round(n))); return (n < 16 ? "0" : "") + n.toString(16); }
  function couleur(v) {
    v = String(v || "").trim().toLowerCase();
    if (COULEURS[v]) return COULEURS[v];
    var m;
    if ((m = /^#([0-9a-f]{3})$/.exec(v))) return "#" + m[1].split("").map(function (c) { return c + c; }).join("");
    if ((m = /^#([0-9a-f]{6})$/.exec(v))) return v;
    if ((m = /^#([0-9a-f]{8})$/.exec(v))) return "#" + m[1].slice(0, 6);
    if ((m = /^rgba?\(\s*(\d+(?:\.\d+)?)(%?)\s*[, ]\s*(\d+(?:\.\d+)?)(%?)\s*[, ]\s*(\d+(?:\.\d+)?)(%?)\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/.exec(v))) {
      var c = [[m[1], m[2]], [m[3], m[4]], [m[5], m[6]]].map(function (x) { return x[1] ? (+x[0]) * 2.55 : +x[0]; });
      return "#" + c.map(hex2).join("");
    }
    if ((m = /^hsla?\(\s*([\d.]+)(?:deg)?\s*[, ]\s*([\d.]+)%\s*[, ]\s*([\d.]+)%/.exec(v))) {
      var h = (+m[1]) / 360, s2 = (+m[2]) / 100, l = (+m[3]) / 100;
      var q2 = l < 0.5 ? l * (1 + s2) : l + s2 - l * s2, p2 = 2 * l - q2;
      var f = function (t) { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p2 + (q2 - p2) * 6 * t : t < 1 / 2 ? q2 : t < 2 / 3 ? p2 + (q2 - p2) * (2 / 3 - t) * 6 : p2; };
      return "#" + [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(function (x) { return hex2(x * 255); }).join("");
    }
    return null;
  }
  function estCouleur(v) { return couleur(v) !== null; }

  function normaliser(prop, v) {
    v = String(v == null ? "" : v).trim().replace(/\s+/g, " ").toLowerCase();
    if (/color$/.test(prop) || prop === "background-color") { var c = couleur(v); return c || v; }
    v = v.replace(/(^|[\s(,])0(px|em|rem|%|pt|vh|vw)\b/g, "$10");
    v = v.replace(/(^|[\s(,])0?\.(\d)/g, "$10.$2");
    if (prop === "font-weight") return v === "bold" ? "700" : v === "normal" ? "400" : v;
    if (prop === "font-family") return v.replace(/["']/g, "").replace(/\s*,\s*/g, ", ");
    return v.replace(/\s*,\s*/g, ", ");
  }

  // Raccourcis → propriétés détaillées (pour que « margin: 10px » réponde à margin-top, etc.)
  function quatre(vals) { var v = vals.split(" "); return [v[0], v[1] || v[0], v[2] || v[0], v[3] || v[1] || v[0]]; }
  var COTES = ["top", "right", "bottom", "left"];
  var STYLES_BORDURE = { none: 1, hidden: 1, solid: 1, dashed: 1, dotted: 1, double: 1, groove: 1, ridge: 1, inset: 1, outset: 1 };
  function deplier(prop, valeur) {
    var v = String(valeur).trim().replace(/\s+/g, " "), out = {};
    out[prop] = v;
    if (prop === "margin" || prop === "padding") { quatre(v).forEach(function (x, k) { out[prop + "-" + COTES[k]] = x; }); }
    else if (prop === "border-width" || prop === "border-style" || prop === "border-color") {
      var suffixe = prop.slice(7); quatre(v).forEach(function (x, k) { out["border-" + COTES[k] + "-" + suffixe] = x; });
    } else if (prop === "border" || /^border-(top|right|bottom|left)$/.test(prop)) {
      var w = "medium", st = "none", co = "currentcolor";
      v.split(" ").forEach(function (x) { if (STYLES_BORDURE[x.toLowerCase()]) st = x; else if (estCouleur(x)) co = x; else w = x; });
      var cotes = prop === "border" ? COTES : [prop.slice(7)];
      if (prop === "border") { out["border-width"] = w; out["border-style"] = st; out["border-color"] = co; }
      cotes.forEach(function (c) { out["border-" + c + "-width"] = w; out["border-" + c + "-style"] = st; out["border-" + c + "-color"] = co; });
    } else if (prop === "background") {
      v.split(" ").forEach(function (x) { if (estCouleur(x)) out["background-color"] = x; });
      var mi = /url\([^)]*\)/.exec(v); if (mi) out["background-image"] = mi[0];
    } else if (prop === "font") {
      var mf = /^(.*?)(\d[\w.%]*)(?:\/([\w.%]+))?\s+(.+)$/.exec(v);
      if (mf) {
        out["font-size"] = mf[2]; if (mf[3]) out["line-height"] = mf[3]; out["font-family"] = mf[4];
        mf[1].trim().split(" ").forEach(function (x) { if (/^(bold|bolder|lighter|\d00)$/.test(x)) out["font-weight"] = x; if (/^(italic|oblique)$/.test(x)) out["font-style"] = x; });
      }
    } else if (prop === "list-style") {
      v.split(" ").forEach(function (x) { if (/^(none|disc|circle|square|decimal|lower-alpha|upper-alpha|lower-roman|upper-roman)$/.test(x)) out["list-style-type"] = x; });
    } else if (prop === "flex") {
      var fv = v.split(" "); if (/^\d/.test(fv[0])) out["flex-grow"] = fv[0];
    }
    return out;
  }

  var HERITEES = { color: 1, "font-family": 1, "font-size": 1, "font-weight": 1, "font-style": 1, "line-height": 1, "text-align": 1, "text-transform": 1, "letter-spacing": 1, "word-spacing": 1, "white-space": 1, "list-style-type": 1, "visibility": 1, "cursor": 1, "text-indent": 1 };
  // Valeurs par défaut des navigateurs (les plus utiles en classe)
  var DEFAUTS_BALISE = {
    h1: { "font-size": "2em", "font-weight": "700" }, h2: { "font-size": "1.5em", "font-weight": "700" }, h3: { "font-size": "1.17em", "font-weight": "700" },
    h4: { "font-weight": "700" }, h5: { "font-size": "0.83em", "font-weight": "700" }, h6: { "font-size": "0.67em", "font-weight": "700" },
    strong: { "font-weight": "700" }, b: { "font-weight": "700" }, th: { "font-weight": "700", "text-align": "center" }, em: { "font-style": "italic" }, i: { "font-style": "italic" },
    a: { color: "#0000ee", "text-decoration": "underline" }, u: { "text-decoration": "underline" }, ul: { "list-style-type": "disc" }, ol: { "list-style-type": "decimal" },
  };
  var BLOCS = { html: 1, body: 1, div: 1, p: 1, h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1, ul: 1, ol: 1, li: 1, header: 1, footer: 1, main: 1, nav: 1, section: 1, article: 1, aside: 1, form: 1, table: 1, figure: 1, blockquote: 1, pre: 1, hr: 1, address: 1, fieldset: 1, dl: 1, dt: 1, dd: 1, figcaption: 1 };

  // ---------------------------------------------------------------------------
  // 6. Page analysée et cascade
  // ---------------------------------------------------------------------------
  // ---------------------------------------------------------------------------
  // 6. Projet (arborescence de fichiers), chemins et page analysée
  // ---------------------------------------------------------------------------
  // Un projet = { "index.html": "…", "css/style.css": "…", "images/chat.png": "" , "pages/": "" (dossier vide) }.
  // Ancienne forme acceptée : { html, css } (index.html + style.css à la racine).
  function normaliserProjet(fichiers) {
    fichiers = fichiers || {};
    if (fichiers.projet) return { projet: fichiers.projet, page: fichiers.page || "index.html" };
    if ("html" in fichiers || "css" in fichiers) {
      var p = { "index.html": fichiers.html || "" };
      if (fichiers.css != null) p["style.css"] = fichiers.css;
      return { projet: p, page: "index.html" };
    }
    return { projet: fichiers, page: "index.html" };
  }
  function dossierDe(chemin) { var k = chemin.lastIndexOf("/"); return k < 0 ? "" : chemin.slice(0, k + 1); }
  function estExterne(href) { return /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(href); }
  // Chemin d'un lien vu depuis la page `depuis` → chemin dans le projet (ou null s'il sort du site)
  function resoudre(depuis, href) {
    href = String(href || "").trim().split("#")[0].split("?")[0];
    if (!href) return depuis;
    if (estExterne(href)) return null;
    var parts = (href.charAt(0) === "/" ? "" : dossierDe(depuis)).concat(href.replace(/^\//, "")).split("/"), out = [];
    for (var k = 0; k < parts.length; k++) {
      var x = parts[k];
      if (x === "." || (x === "" && k < parts.length - 1)) continue;
      if (x === "..") { if (!out.length) return null; out.pop(); continue; }
      out.push(x);
    }
    return out.join("/");
  }
  function existe(projet, chemin) {
    if (chemin == null) return false;
    if (Object.prototype.hasOwnProperty.call(projet, chemin)) return true;
    // Un lien vers un dossier ouvre son index.html
    return Object.prototype.hasOwnProperty.call(projet, chemin.replace(/\/?$/, "/") + "index.html");
  }
  // Chemin relatif correct de `depuis` vers `cible` (pour les conseils)
  function relatif(depuis, cible) {
    var a = dossierDe(depuis).split("/").filter(Boolean), b = cible.split("/"), nom = b.pop();
    var k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++;
    return new Array(a.length - k + 1).join("../") + b.slice(k).concat(nom).join("/");
  }

  function analyser(fichiers) {
    var np = normaliserProjet(fichiers), projet = np.projet, chemin = np.page;
    var h = parseHTML(projet[chemin] || "");
    var feuilles = [], erreursCss = [], lienCss = false, liens = [];
    var elements = tousElements(h.document);
    elements.forEach(function (e) {
      if (e.tag === "link" && /(^|\s)stylesheet(\s|$)/i.test(e.attrs.rel || "")) {
        var cible = resoudre(chemin, e.attrs.href);
        if (cible && /\.css$/i.test(cible) && existe(projet, cible)) {
          lienCss = true;
          var pc = parseCSS(projet[cible]);
          feuilles.push({ origine: cible, regles: pc.regles });
          pc.erreurs.forEach(function (x) { x.fichier = cible; erreursCss.push(x); });
        }
      }
      if (e.tag === "style") {
        var txt = e.enfants.map(function (c) { return c.texte || ""; }).join("");
        var pi = parseCSS(txt, e.ligneContenu || e.ligne);
        feuilles.push({ origine: chemin, regles: pi.regles });
        pi.erreurs.forEach(function (x) { x.fichier = chemin; erreursCss.push(x); });
      }
      var attr = e.tag === "a" || e.tag === "link" ? "href" : e.tag === "img" || e.tag === "script" || e.tag === "source" ? "src" : null;
      if (attr && e.attrs[attr] != null) {
        var v = String(e.attrs[attr]).trim();
        liens.push({ element: e, attribut: attr, valeur: v, externe: estExterne(v) || /^#/.test(v), cible: resoudre(chemin, v) });
      }
    });
    var regles = [], rang = 0;
    feuilles.forEach(function (f) { f.regles.forEach(function (r) { r.rang = rang++; r.origine = f.origine; regles.push(r); }); });
    h.erreurs.forEach(function (x) { x.fichier = chemin; });
    return { document: h.document, elements: elements, regles: regles, erreurs: h.erreurs.concat(erreursCss), lienCss: lienCss, liens: liens, projet: projet, chemin: chemin, cache: {} };
  }

  function selectionner(page, sel, opts) {
    try { return page.elements.filter(function (e) { return correspond(e, sel, opts); }); }
    catch (err) { return []; }
  }

  // Déclarations qui s'appliquent à un élément, triées de la plus faible à la plus forte
  function declarationsPour(page, e, opts) {
    var out = [];
    page.regles.forEach(function (r) {
      if (r.media && !(opts && opts.media)) return;
      r.selecteurs.forEach(function (sel) {
        var ok; try { ok = correspond(e, sel, opts); } catch (err) { ok = false; }
        if (!ok) return;
        var sp = specificite(sel);
        r.declarations.forEach(function (d, k) {
          var dep = deplier(d.prop, d.valeur);
          Object.keys(dep).forEach(function (p) { out.push({ prop: p, valeur: dep[p], important: d.important, poids: [d.important ? 1 : 0, 0].concat(sp, [r.rang, k]), regle: r, selecteur: sel, ligne: d.ligne }); });
        });
      });
    });
    if (e.attrs.style) {
      lireDeclarations(e.attrs.style, e.ligne - 1, []).forEach(function (d, k) {
        var dep = deplier(d.prop, d.valeur);
        Object.keys(dep).forEach(function (p) { out.push({ prop: p, valeur: dep[p], important: d.important, poids: [d.important ? 1 : 0, 1, 0, 0, 0, 1e9, k], enLigne: true, ligne: e.ligne }); });
      });
    }
    out.sort(function (a, b) { for (var k = 0; k < a.poids.length; k++) if (a.poids[k] !== b.poids[k]) return a.poids[k] - b.poids[k]; return 0; });
    return out;
  }

  // Valeur calculée (simplifiée) d'une propriété pour un élément : cascade, puis héritage, puis valeur par défaut.
  function style(page, e, prop, opts) {
    prop = String(prop).toLowerCase();
    var decls = declarationsPour(page, e, opts).filter(function (d) { return d.prop === prop; });
    var gagnante = decls[decls.length - 1];
    if (gagnante && !/^(inherit)$/i.test(gagnante.valeur)) return { valeur: normaliser(prop, gagnante.valeur), brute: gagnante.valeur, source: gagnante };
    if ((HERITEES[prop] || (gagnante && /^inherit$/i.test(gagnante.valeur))) && e.parent && e.parent.type === "element") {
      var hp = style(page, e.parent, prop, opts);
      if (hp.valeur != null) return { valeur: hp.valeur, brute: hp.brute, source: hp.source, herite: true };
    }
    var d = DEFAUTS_BALISE[e.tag] && DEFAUTS_BALISE[e.tag][prop];
    if (d != null) return { valeur: normaliser(prop, d), brute: d, source: null, defaut: true };
    if (prop === "display") return { valeur: BLOCS[e.tag] ? "block" : e.tag === "li" ? "list-item" : e.tag === "table" ? "table" : "inline", source: null, defaut: true };
    // Valeurs initiales utiles : un côté sans bordure, des marges nulles, un fond transparent
    if (/^border-(top|right|bottom|left)-style$/.test(prop) || prop === "border-style") return { valeur: "none", source: null, defaut: true };
    if (/^(padding|margin)(-(top|right|bottom|left))?$/.test(prop) && !(e.tag === "body" && /^margin/.test(prop))) return { valeur: "0", source: null, defaut: true };
    if (prop === "background-color") return { valeur: "transparent", source: null, defaut: true };
    if (prop === "border-collapse") return { valeur: "separate", source: null, defaut: true };
    return { valeur: null, source: null };
  }

  function texte(e) {
    if (e.type === "texte") return e.texte;
    if (e.type !== "element") return "";
    return e.enfants.map(texte).join("");
  }
  function texteNet(e) { return texte(e).replace(/\s+/g, " ").trim(); }

  // ---------------------------------------------------------------------------
  // 7. Correction
  // ---------------------------------------------------------------------------
  function comparer(attendu, obtenu, prop) {
    if (obtenu == null) return false;
    var o = normaliser(prop || "", obtenu);
    var liste = Array.isArray(attendu) ? attendu : [attendu];
    return liste.some(function (a) { return normaliser(prop || "", a) === o; });
  }
  function comparerTexte(a, b, sensible) {
    var n = function (x) { x = String(x == null ? "" : x).replace(/\s+/g, " ").trim(); return sensible ? x : x.toLowerCase(); };
    return n(a) === n(b);
  }

  // Une tâche : { id, type, selecteur, …, points, consigne, competence }
  function gradeTask(t, page) {
    var els = t.selecteur ? selectionner(page, t.selecteur, t.etats ? { etats: true } : null) : [];
    var r = { id: t.id, points: t.points || 1, ok: false, message: "" };
    var nom = t.libelle || t.selecteur;
    switch (t.type) {
      case "doctype":
        r.ok = !!page.document.doctype; r.message = r.ok ? "" : "Il manque <!DOCTYPE html> tout en haut du fichier."; break;
      case "valide": {
        var errs = page.erreurs.filter(function (x) { return x.gravite === "erreur" && (!t.fichier || x.fichier === t.fichier); });
        r.ok = errs.length === 0; r.message = r.ok ? "" : errs.length + " erreur(s) de syntaxe, par exemple ligne " + errs[0].ligne + " : " + errs[0].message; break;
      }
      case "lienCss": {
        var css = Object.keys(page.projet).filter(function (c) { return /\.css$/i.test(c); });
        r.ok = page.lienCss;
        r.message = r.ok ? "" : "La page n'est pas reliée à sa feuille de style : ajoute <link rel=\"stylesheet\" href=\"" + (css.length ? relatif(page.chemin, css[0]) : "style.css") + "\"> dans <head>.";
        break;
      }
      case "chemin": {
        // Les éléments `selecteur` doivent pointer (href ou src) vers le fichier `vers` du projet, par un chemin qui fonctionne
        if (!els.length) { r.message = "Je ne trouve pas d'élément « " + nom + " »."; break; }
        var att = t.attribut || (els[0].tag === "img" ? "src" : "href");
        var bons = els.filter(function (e) { var c = resoudre(page.chemin, e.attrs[att]); return e.attrs[att] != null && c != null && existe(page.projet, c) && (!t.vers || c === t.vers || c.replace(/\/?$/, "/") + "index.html" === t.vers); });
        r.ok = t.tous ? bons.length === els.length : bons.length > 0;
        if (!r.ok) {
          var e0 = els.filter(function (e) { return bons.indexOf(e) < 0; })[0], v0 = e0 && e0.attrs[att];
          r.message = v0 == null ? "« " + nom + " » n'a pas d'attribut " + att + "." : "Le chemin « " + v0 + " » ne mène pas au bon fichier" + (t.vers ? " (depuis " + page.chemin + ", il faut écrire « " + relatif(page.chemin, t.vers) + " »)" : "") + ".";
          if (t.vers && !t.indice) r.message = "Le chemin « " + (v0 || "") + " » ne mène pas au fichier demandé.";
        }
        break;
      }
      case "fichier": {
        // Arborescence : le fichier ou le dossier (se termine par « / ») doit exister dans le projet
        var cibleF = String(t.chemin);
        r.ok = /\/$/.test(cibleF) ? Object.keys(page.projet).some(function (c) { return c.indexOf(cibleF) === 0; }) : existe(page.projet, cibleF);
        r.message = r.ok ? "" : "Je ne trouve pas " + (/\/$/.test(cibleF) ? "le dossier « " + cibleF.slice(0, -1) + " »" : "le fichier « " + cibleF + " »") + " dans l'explorateur.";
        break;
      }
      case "element": {
        var min = t.min != null ? t.min : 1, max = t.max != null ? t.max : Infinity;
        r.ok = els.length >= min && els.length <= max;
        r.message = r.ok ? "" : els.length < min ? (els.length ? "Il en faut au moins " + min + " (" + nom + "), tu en as " + els.length + "." : "Je ne trouve pas d'élément « " + nom + " ».") : "Il y a trop d'éléments « " + nom + " » (" + els.length + ", maximum " + max + ").";
        break;
      }
      case "texte": {
        if (!els.length) { r.message = "Je ne trouve pas d'élément « " + nom + " »."; break; }
        r.ok = els.some(function (e) {
          var tx = texteNet(e);
          if (t.egal != null) return comparerTexte(tx, t.egal, t.sensibleCasse);
          if (t.contient != null) return (t.sensibleCasse ? tx : tx.toLowerCase()).indexOf(t.sensibleCasse ? t.contient : String(t.contient).toLowerCase()) >= 0;
          if (t.motif != null) return new RegExp(t.motif, t.sensibleCasse ? "" : "i").test(tx);
          return tx.length > 0;
        });
        r.message = r.ok ? "" : "Le texte de « " + nom + " » ne correspond pas à ce qui est demandé.";
        break;
      }
      case "attribut": {
        if (!els.length) { r.message = "Je ne trouve pas d'élément « " + nom + " »."; break; }
        var tous = t.tous !== false;
        var verifier = function (e) {
          var v = e.attrs[t.nom];
          if (v == null) return false;
          if (t.egal != null) return comparerTexte(v, t.egal, true);
          if (t.contient != null) return v.toLowerCase().indexOf(String(t.contient).toLowerCase()) >= 0;
          if (t.motif != null) return new RegExp(t.motif, "i").test(v);
          if (t.nonVide) return v.trim().length > 0;
          return true;
        };
        r.ok = tous ? els.every(verifier) : els.some(verifier);
        r.message = r.ok ? "" : "L'attribut « " + t.nom + " » de « " + nom + " » est absent ou n'a pas la bonne valeur.";
        break;
      }
      case "parent": {
        // Chaque élément « selecteur » doit être (directement si direct) dans « dans »
        if (!els.length) { r.message = "Je ne trouve pas d'élément « " + nom + " »."; break; }
        r.ok = els.every(function (e) {
          for (var p = e.parent; p && p.type === "element"; p = t.direct ? null : p.parent) { if (correspond(p, t.dans)) return true; if (t.direct) break; }
          return false;
        });
        r.message = r.ok ? "" : "« " + nom + " » doit être placé à l'intérieur de « " + t.dans + " ».";
        break;
      }
      case "ordre": {
        // Les sélecteurs de t.liste doivent apparaître dans cet ordre dans la page
        var pos = t.liste.map(function (s) { var e = selectionner(page, s)[0]; return e ? page.elements.indexOf(e) : -1; });
        r.ok = pos.every(function (p, k) { return p >= 0 && (k === 0 || p > pos[k - 1]); });
        r.message = r.ok ? "" : "Les éléments ne sont pas dans l'ordre demandé (" + t.liste.join(", puis ") + ").";
        break;
      }
      case "style": {
        if (!els.length) { r.message = "Je ne trouve pas d'élément « " + nom + " » à mettre en forme."; break; }
        var opts = { etats: !!t.etats };
        var mauvais = null;
        r.ok = els.every(function (e) {
          var s = style(page, e, t.propriete, opts), ok;
          if (t.valeur != null) ok = comparer(t.valeur, s.valeur, t.propriete);
          else if (t.different != null) ok = s.valeur != null && !comparer(t.different, s.valeur, t.propriete);
          else if (t.min != null || t.max != null) { var num = parseFloat(s.valeur); ok = !isNaN(num) && (t.min == null || num >= t.min) && (t.max == null || num <= t.max) && (!t.unite || String(s.valeur).indexOf(t.unite) > 0); }
          else ok = s.valeur != null && !s.defaut;
          if (ok && t.sansEnLigne && s.source && s.source.enLigne) ok = false;
          if (!ok && !mauvais) mauvais = s;
          return ok;
        });
        if (!r.ok) r.message = mauvais && mauvais.source && mauvais.source.enLigne && t.sansEnLigne
          ? "Mets ce style dans la feuille CSS, pas dans l'attribut style=\"…\" de la balise."
          : "La propriété « " + t.propriete + " » de « " + nom + " » n'a pas la valeur demandée" + (mauvais && mauvais.brute ? " (actuellement : " + mauvais.brute + ")" : " (elle n'est pas définie)") + ".";
        break;
      }
      case "regle": {
        // Une règle écrite avec ce sélecteur exact (utile pour :hover, ou pour exiger une classe plutôt qu'un style en ligne)
        var cible = String(t.selecteur).replace(/\s+/g, " ").trim();
        var trouvees = page.regles.filter(function (rg) { return rg.selecteurs.indexOf(cible) >= 0 && (!t.media || rg.media); });
        var decl = null;
        trouvees.forEach(function (rg) { rg.declarations.forEach(function (d) { var dep = deplier(d.prop, d.valeur); if (t.propriete in dep && (t.valeur == null || comparer(t.valeur, dep[t.propriete], t.propriete))) decl = d; }); });
        r.ok = t.propriete ? !!decl : trouvees.length > 0;
        r.message = r.ok ? "" : trouvees.length ? "La règle « " + cible + " » existe mais ne contient pas « " + t.propriete + (t.valeur ? ": " + (Array.isArray(t.valeur) ? t.valeur[0] : t.valeur) : "") + " »." : "Je ne trouve pas de règle CSS « " + cible + " { … } ».";
        break;
      }
      case "sansStyleEnLigne": {
        var en = page.elements.filter(function (e) { return e.attrs.style != null; });
        r.ok = en.length === 0; r.message = r.ok ? "" : "Évite l'attribut style=\"…\" (ligne " + en[0].ligne + ") : la mise en forme va dans le CSS.";
        break;
      }
      default:
        r.message = "Type de tâche inconnu : " + t.type;
    }
    r.score = r.ok ? r.points : 0;
    return r;
  }

  function gradeAll(taches, fichiers) {
    var pages = {};
    var np = normaliserProjet(fichiers);
    var pagePour = function (c) { c = c || np.page; return pages[c] || (pages[c] = analyser({ projet: np.projet, page: c })); };
    var details = (taches || []).map(function (t) { return gradeTask(t, pagePour(t.page)); });
    var page = pagePour();
    var score = 0, max = 0;
    details.forEach(function (d) { score += d.score; max += d.points; });
    return { score: score, max: max, details: details, erreurs: page.erreurs };
  }

  // ---------------------------------------------------------------------------
  // 8. Conseils pédagogiques (erreurs fréquentes, au-delà de la syntaxe)
  // ---------------------------------------------------------------------------
  // Conseils pour TOUTES les pages HTML du projet (une feuille de style partagée est jugée sur l'ensemble des pages)
  function diagnose(fichiers) {
    var np = normaliserProjet(fichiers);
    var chemins = Object.keys(np.projet).filter(function (c) { return /\.html?$/i.test(c); });
    if (!chemins.length) chemins = [np.page];
    var pages = chemins.map(function (c) { return analyser({ projet: np.projet, page: c }); });
    var tous = [], vus = {};
    pages.forEach(function (p) {
      diagnosePage(p, pages).forEach(function (c) { var k = c.fichier + "|" + c.ligne + "|" + c.message; if (!vus[k]) { vus[k] = 1; tous.push(c); } });
    });
    // Feuilles de style que personne ne relie : leurs erreurs ne sont pas vues par analyser()
    Object.keys(np.projet).filter(function (c) { return /\.css$/i.test(c); }).forEach(function (c) {
      if (pages.some(function (p) { return p.regles.some(function (r) { return r.origine === c; }); })) return;
      parseCSS(np.projet[c]).erreurs.forEach(function (x) { tous.push({ fichier: c, ligne: x.ligne, message: x.message, gravite: x.gravite }); });
    });
    return tous;
  }

  function diagnosePage(page, pages) {
    var conseils = [];
    page.erreurs.forEach(function (e) { conseils.push({ fichier: e.fichier, ligne: e.ligne, message: e.message, gravite: e.gravite }); });
    var html = String(page.projet[page.chemin] || "");
    if (html.trim() && !page.document.doctype) conseils.push({ fichier: page.chemin, ligne: 1, message: "Commence ta page par <!DOCTYPE html> : le navigateur saura que c'est du HTML moderne.", gravite: "conseil" });
    page.elements.forEach(function (e) {
      if (e.tag === "img" && e.attrs.alt == null) conseils.push({ fichier: page.chemin, ligne: e.ligne, message: "<img> sans attribut alt : décris l'image pour les personnes qui ne la voient pas.", gravite: "avertissement" });
      if (e.tag === "img" && e.attrs.src == null) conseils.push({ fichier: page.chemin, ligne: e.ligne, message: "<img> sans attribut src : le navigateur ne sait pas quelle image afficher.", gravite: "erreur" });
      if (e.tag === "a" && e.attrs.href == null) conseils.push({ fichier: page.chemin, ligne: e.ligne, message: "<a> sans attribut href : ce n'est pas encore un lien cliquable.", gravite: "avertissement" });
      /* liens et images : voir plus bas */
      if (e.tag === "li" && e.parent && e.parent.tag !== "ul" && e.parent.tag !== "ol") conseils.push({ fichier: page.chemin, ligne: e.ligne, message: "<li> doit être placé dans une liste <ul> ou <ol>.", gravite: "avertissement" });
      if (e.attrs["class"] && /^\./.test(e.attrs["class"])) conseils.push({ fichier: page.chemin, ligne: e.ligne, message: "Dans class=\"…\", on écrit le nom sans le point : class=\"" + e.attrs["class"].slice(1) + "\". Le point ne sert que dans le CSS.", gravite: "erreur" });
      if (e.attrs.id && /^#/.test(e.attrs.id)) conseils.push({ fichier: page.chemin, ligne: e.ligne, message: "Dans id=\"…\", on écrit le nom sans # : id=\"" + e.attrs.id.slice(1) + "\". Le # ne sert que dans le CSS.", gravite: "erreur" });
    });
    // Liens, images et feuilles de style qui ne mènent à aucun fichier du projet
    page.liens.forEach(function (l) {
      if (l.externe || existe(page.projet, l.cible)) return;
      var quoi = l.element.tag === "img" ? "L'image" : l.element.tag === "link" ? "La feuille de style" : "Le lien";
      var nomF = String(l.valeur).split("#")[0].split("/").pop();
      var candidats = Object.keys(page.projet).filter(function (c) { return c.split("/").pop().toLowerCase() === nomF.toLowerCase(); });
      var msg = l.cible == null && /\.\./.test(l.valeur) ? quoi + " « " + l.valeur + " » remonte plus haut que le dossier du site."
        : quoi + " « " + l.valeur + " » ne mène à aucun fichier" + (candidats.length ? " : depuis " + (dossierDe(page.chemin) || "la racine du site") + ", écris « " + relatif(page.chemin, candidats[0]) + " »." : ".");
      if (candidats.length && candidats[0].split("/").pop() !== nomF) msg = quoi + " « " + l.valeur + " » : attention aux majuscules, le fichier s'appelle « " + candidats[0].split("/").pop() + " » (sur un serveur web, Chat.png et chat.png sont deux fichiers différents).";
      conseils.push({ fichier: page.chemin, ligne: l.element.ligne, message: msg, gravite: "erreur" });
    });
    // Sélecteurs CSS qui ne trouvent aucun élément (souvent : point oublié devant une classe)
    page.regles.forEach(function (r) {
      r.selecteurs.forEach(function (sel) {
        if (/:/.test(sel)) return;
        var trouve; try { trouve = pages.some(function (p) { return p.elements.some(function (e) { return correspond(e, sel); }); }); } catch (err) { return; }
        if (trouve) return;
        var nom = /^[a-zA-Z][\w-]*$/.test(sel) ? sel : null;
        var classe = nom && page.elements.some(function (e) { return (e.attrs["class"] || "").split(/\s+/).indexOf(nom) >= 0; });
        var ident = nom && page.elements.some(function (e) { return e.attrs.id === nom; });
        var msg = classe ? "« " + sel + " » cherche une balise <" + sel + ">. Pour la classe " + sel + ", écris « ." + sel + " »."
          : ident ? "« " + sel + " » cherche une balise <" + sel + ">. Pour l'identifiant " + sel + ", écris « #" + sel + " »."
          : "Le sélecteur « " + sel + " » ne correspond à aucun élément de la page.";
        conseils.push({ fichier: r.origine, ligne: r.ligne, message: msg, gravite: classe || ident ? "erreur" : "avertissement" });
      });
      r.declarations.forEach(function (d) {
        if (/color$/.test(d.prop) && !estCouleur(d.valeur) && !/^(inherit|initial|currentcolor|unset)$/i.test(d.valeur)) {
          var fr = COULEURS_FR[String(d.valeur).toLowerCase()];
          conseils.push({ fichier: r.origine, ligne: d.ligne, message: "« " + d.valeur + " » n'est pas une couleur CSS" + (fr ? " : en CSS, les couleurs s'écrivent en anglais (" + fr + ")." : " : utilise un nom anglais (red, blue…) ou un code #rrggbb."), gravite: "erreur" });
        }
      });
    });
    return conseils;
  }

  // Compétences (pour le suivi et la remédiation, comme au tableur)
  function competence(t) {
    if (t.competence) return t.competence;
    if (t.type === "doctype" || t.type === "valide" || t.type === "ordre" || t.type === "parent") return "Structure HTML";
    if (t.type === "lienCss") return "Relier le CSS";
    if (t.type === "attribut") return /^(src|alt)$/.test(t.nom) ? "Images" : t.nom === "href" ? "Liens" : "Attributs";
    if (t.type === "element" || t.type === "texte") return "Balises HTML";
    if (t.type === "style" || t.type === "regle" || t.type === "sansStyleEnLigne") {
      var p = String(t.propriete || "");
      if (/^(color|background)/.test(p)) return "Couleurs";
      if (/^(font|text|line-height|letter)/.test(p)) return "Texte et polices";
      if (/^(margin|padding|border|width|height|box)/.test(p)) return "Boîtes (marges, bordures)";
      if (/^(display|flex|justify|align|gap|grid|position|float)/.test(p)) return "Mise en page";
      return "Sélecteurs et règles CSS";
    }
    return "Autre";
  }

  var WebEngine = {
    parseHTML: parseHTML,
    parseCSS: parseCSS,
    analyserSelecteur: analyserSelecteur,
    specificite: specificite,
    analyser: analyser,
    selectionner: selectionner,
    style: style,
    texte: texteNet,
    resoudre: resoudre,
    relatif: relatif,
    couleur: couleur,
    normaliser: normaliser,
    gradeTask: gradeTask,
    gradeAll: gradeAll,
    diagnose: diagnose,
    competence: competence,
    proprietes: function () { return PROPRIETES.slice(); },
    balises: function () { return CONNUES.slice(); },
  };

  root.WebEngine = WebEngine;
  if (typeof module !== "undefined" && module.exports) module.exports = WebEngine;
})(typeof globalThis !== "undefined" ? globalThis : this);


// ===== WebEntrainements.gs =====
// WebEntrainements.gs — COPIE AUTOMATIQUE des entraînements HTML/CSS publics (modules/html-css/contenu). Ne pas modifier : lancer node tools/sync-engine.js
var WEB_ENTRAINEMENTS = {
 "web-01-e1": {
  "titre": "Ranger le site du club",
  "module": "web-01",
  "taches": [
   {
    "id": "t1",
    "type": "fichier",
    "chemin": "css/"
   },
   {
    "id": "t2",
    "type": "fichier",
    "chemin": "css/style.css"
   },
   {
    "id": "t3",
    "type": "fichier",
    "chemin": "pages/"
   },
   {
    "id": "t4",
    "type": "fichier",
    "chemin": "pages/agenda.html"
   },
   {
    "id": "t5",
    "type": "fichier",
    "chemin": "pages/membres.html"
   }
  ]
 },
 "web-01-e2": {
  "titre": "Réparer les chemins",
  "module": "web-01",
  "taches": [
   {
    "id": "t1",
    "type": "chemin",
    "libelle": "l'image de l'accueil",
    "selecteur": "img",
    "attribut": "src",
    "vers": "images/livre.svg"
   },
   {
    "id": "t2",
    "type": "chemin",
    "libelle": "le lien de l'accueil",
    "selecteur": "a",
    "vers": "pages/agenda.html"
   },
   {
    "id": "t3",
    "type": "lienCss",
    "page": "pages/agenda.html"
   },
   {
    "id": "t4",
    "type": "chemin",
    "page": "pages/agenda.html",
    "libelle": "l'image de l'agenda",
    "selecteur": "img",
    "attribut": "src",
    "vers": "images/livre.svg"
   },
   {
    "id": "t5",
    "type": "chemin",
    "page": "pages/agenda.html",
    "libelle": "le lien « Retour »",
    "selecteur": "a",
    "vers": "index.html"
   }
  ]
 },
 "web-02-e1": {
  "titre": "Ma première page",
  "module": "web-02",
  "taches": [
   {
    "id": "t1",
    "type": "texte",
    "libelle": "le titre de l'onglet",
    "selecteur": "title",
    "egal": "Club de lecture"
   },
   {
    "id": "t2",
    "type": "texte",
    "libelle": "un grand titre <h1> dans <body>",
    "selecteur": "body > h1",
    "egal": "Bienvenue au club de lecture"
   },
   {
    "id": "t3",
    "type": "element",
    "libelle": "paragraphe <p> dans <body>",
    "selecteur": "body > p",
    "min": 2
   },
   {
    "id": "t4",
    "type": "element",
    "libelle": "<strong> dans un paragraphe",
    "selecteur": "p strong"
   },
   {
    "id": "t5",
    "type": "valide"
   }
  ]
 },
 "web-02-e2": {
  "titre": "Chasse aux erreurs",
  "module": "web-02",
  "taches": [
   {
    "id": "t1",
    "type": "texte",
    "libelle": "le titre <h1>",
    "selecteur": "h1",
    "egal": "Recette des crêpes"
   },
   {
    "id": "t2",
    "type": "element",
    "libelle": "<strong> dans le premier paragraphe",
    "selecteur": "p > strong"
   },
   {
    "id": "t3",
    "type": "texte",
    "libelle": "le sous-titre <h2>",
    "selecteur": "h2",
    "egal": "Ingrédients"
   },
   {
    "id": "t4",
    "type": "element",
    "libelle": "paragraphe",
    "selecteur": "body > p",
    "min": 3,
    "max": 3
   },
   {
    "id": "t5",
    "type": "valide"
   }
  ]
 },
 "web-03-e1": {
  "titre": "Le menu du club",
  "module": "web-03",
  "taches": [
   {
    "id": "t1",
    "type": "element",
    "libelle": "liste à puces <ul>",
    "selecteur": "body > ul"
   },
   {
    "id": "t2",
    "type": "element",
    "libelle": "élément de liste <li>",
    "selecteur": "ul > li",
    "min": 3
   },
   {
    "id": "t3",
    "type": "chemin",
    "libelle": "lien du menu",
    "selecteur": "li a",
    "vers": "index.html"
   },
   {
    "id": "t4",
    "type": "chemin",
    "libelle": "lien du menu",
    "selecteur": "li a",
    "vers": "pages/agenda.html"
   },
   {
    "id": "t5",
    "type": "chemin",
    "libelle": "lien du menu",
    "selecteur": "li a",
    "vers": "pages/membres.html"
   },
   {
    "id": "t6",
    "type": "texte",
    "libelle": "lien du menu",
    "selecteur": "li a",
    "motif": "\\S"
   }
  ]
 },
 "web-03-e2": {
  "titre": "La page du chat mascotte",
  "module": "web-03",
  "taches": [
   {
    "id": "t1",
    "type": "chemin",
    "libelle": "image",
    "selecteur": "img",
    "attribut": "src",
    "vers": "images/chat.svg"
   },
   {
    "id": "t2",
    "type": "attribut",
    "libelle": "image",
    "selecteur": "img",
    "nom": "alt",
    "nonVide": true
   },
   {
    "id": "t3",
    "type": "attribut",
    "libelle": "image",
    "selecteur": "img",
    "nom": "width",
    "motif": "^\\d+$"
   },
   {
    "id": "t4",
    "type": "element",
    "libelle": "liste numérotée <ol> avec au moins 3 <li>",
    "selecteur": "ol > li",
    "min": 3
   },
   {
    "id": "t5",
    "type": "attribut",
    "libelle": "lien",
    "selecteur": "a",
    "nom": "href",
    "motif": "^https?://",
    "tous": false
   },
   {
    "id": "t6",
    "type": "valide"
   }
  ]
 },
 "web-04-e1": {
  "titre": "Le palmarès du concours de lecture",
  "module": "web-04",
  "taches": [
   {
    "id": "t1",
    "type": "element",
    "libelle": "tableau <table>",
    "selecteur": "body > table",
    "max": 1
   },
   {
    "id": "t2",
    "type": "texte",
    "libelle": "titre du tableau <caption>",
    "selecteur": "table > caption",
    "contient": "palmarès"
   },
   {
    "id": "t3",
    "type": "element",
    "libelle": "cellule d'en-tête <th>",
    "selecteur": "table th",
    "min": 3,
    "max": 3
   },
   {
    "id": "t4",
    "type": "element",
    "libelle": "ligne <tr> du tableau",
    "selecteur": "table tr",
    "min": 4
   },
   {
    "id": "t5",
    "type": "element",
    "libelle": "cellule <td>",
    "selecteur": "table td",
    "min": 9
   },
   {
    "id": "t6",
    "type": "valide"
   }
  ]
 },
 "web-05-e1": {
  "titre": "Structurer la page d'accueil",
  "module": "web-05",
  "taches": [
   {
    "id": "t1",
    "type": "parent",
    "libelle": "le titre <h1>",
    "selecteur": "h1",
    "dans": "header"
   },
   {
    "id": "t2",
    "type": "element",
    "libelle": "<main>",
    "selecteur": "body > main",
    "min": 1,
    "max": 1
   },
   {
    "id": "t3",
    "type": "element",
    "libelle": "<div class=\"carte\"> dans <main>",
    "selecteur": "main > div.carte",
    "min": 2
   },
   {
    "id": "t4",
    "type": "parent",
    "libelle": "chaque sous-titre <h2>",
    "selecteur": "h2",
    "dans": "div.carte",
    "direct": true
   },
   {
    "id": "t5",
    "type": "element",
    "libelle": "<footer id=\"contact\">",
    "selecteur": "body > footer#contact"
   },
   {
    "id": "t6",
    "type": "ordre",
    "liste": [
     "header",
     "main",
     "footer"
    ]
   },
   {
    "id": "t7",
    "type": "valide"
   }
  ]
 },
 "web-06-e1": {
  "titre": "Les couleurs du club",
  "module": "web-06",
  "taches": [
   {
    "id": "t1",
    "type": "style",
    "libelle": "la page (body)",
    "selecteur": "body",
    "propriete": "background-color",
    "valeur": [
     "#fff8ec"
    ],
    "sansEnLigne": true
   },
   {
    "id": "t2",
    "type": "style",
    "libelle": "le paragraphe",
    "selecteur": "p",
    "propriete": "font-family",
    "valeur": [
     "arial, sans-serif",
     "arial"
    ],
    "sansEnLigne": true
   },
   {
    "id": "t3",
    "type": "style",
    "libelle": "le titre <h1>",
    "selecteur": "h1",
    "propriete": "color",
    "valeur": [
     "navy"
    ],
    "sansEnLigne": true
   },
   {
    "id": "t4",
    "type": "style",
    "libelle": "le titre <h1>",
    "selecteur": "h1",
    "propriete": "text-align",
    "valeur": "center"
   },
   {
    "id": "t5",
    "type": "style",
    "libelle": "les sous-titres <h2>",
    "selecteur": "h2",
    "propriete": "font-size",
    "valeur": "22px"
   },
   {
    "id": "t6",
    "type": "style",
    "libelle": "les liens du menu",
    "selecteur": "#menu a",
    "propriete": "text-decoration",
    "valeur": [
     "none"
    ]
   },
   {
    "id": "t7",
    "type": "valide"
   }
  ]
 },
 "web-06-e2": {
  "titre": "Classes et identifiants en CSS",
  "module": "web-06",
  "taches": [
   {
    "id": "t1",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte:not(.important)",
    "propriete": "background-color",
    "valeur": [
     "white",
     "#ffffff"
    ]
   },
   {
    "id": "t2",
    "type": "style",
    "libelle": "la carte importante",
    "selecteur": ".important",
    "propriete": "background-color",
    "valeur": [
     "lightyellow",
     "#ffffe0"
    ]
   },
   {
    "id": "t3",
    "type": "style",
    "libelle": "le menu",
    "selecteur": "#menu",
    "propriete": "background-color",
    "different": "transparent"
   },
   {
    "id": "t4",
    "type": "style",
    "libelle": "le texte en note",
    "selecteur": ".note",
    "propriete": "font-weight",
    "valeur": "bold"
   },
   {
    "id": "t5",
    "type": "style",
    "libelle": "le pied de page",
    "selecteur": "footer",
    "propriete": "color",
    "valeur": [
     "gray",
     "grey",
     "#808080"
    ]
   },
   {
    "id": "t6",
    "type": "sansStyleEnLigne"
   }
  ]
 },
 "web-07-e1": {
  "titre": "Quadriller l'horaire",
  "module": "web-07",
  "taches": [
   {
    "id": "t1",
    "type": "style",
    "libelle": "les cellules <td>",
    "selecteur": "td",
    "propriete": "border-top-style",
    "valeur": "solid"
   },
   {
    "id": "t2",
    "type": "style",
    "libelle": "les cellules <td>",
    "selecteur": "td",
    "propriete": "border-top-width",
    "valeur": "1px"
   },
   {
    "id": "t3",
    "type": "style",
    "libelle": "les cellules d'en-tête <th>",
    "selecteur": "th",
    "propriete": "border-top-style",
    "valeur": "solid"
   },
   {
    "id": "t4",
    "type": "style",
    "libelle": "le tableau",
    "selecteur": "table",
    "propriete": "border-collapse",
    "valeur": "collapse"
   },
   {
    "id": "t5",
    "type": "style",
    "libelle": "les cellules <td>",
    "selecteur": "td",
    "propriete": "padding-left",
    "min": 6,
    "unite": "px"
   },
   {
    "id": "t6",
    "type": "style",
    "libelle": "les cellules d'en-tête <th>",
    "selecteur": "th",
    "propriete": "background-color",
    "different": "transparent"
   },
   {
    "id": "t7",
    "type": "valide"
   }
  ]
 },
 "web-07-e2": {
  "titre": "Des cartes bien espacées",
  "module": "web-07",
  "taches": [
   {
    "id": "t1",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte",
    "propriete": "border-top-style",
    "valeur": [
     "solid",
     "dashed",
     "dotted",
     "double"
    ]
   },
   {
    "id": "t2",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte",
    "propriete": "border-radius",
    "min": 1,
    "unite": "px"
   },
   {
    "id": "t3",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte",
    "propriete": "padding-top",
    "valeur": "10px"
   },
   {
    "id": "t4",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte",
    "propriete": "padding-left",
    "valeur": "10px"
   },
   {
    "id": "t5",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte",
    "propriete": "margin-bottom",
    "valeur": "20px"
   },
   {
    "id": "t6",
    "type": "style",
    "libelle": "les cartes",
    "selecteur": ".carte",
    "propriete": "width",
    "valeur": "300px"
   },
   {
    "id": "t7",
    "type": "style",
    "libelle": "le menu",
    "selecteur": "#menu",
    "propriete": "border-bottom-style",
    "valeur": "solid"
   },
   {
    "id": "t8",
    "type": "style",
    "libelle": "le menu",
    "selecteur": "#menu",
    "propriete": "border-top-style",
    "valeur": [
     "none"
    ]
   },
   {
    "id": "t9",
    "type": "valide"
   }
  ]
 }
};


// ===== Web.gs =====
// Web.gs — Module HTML et CSS : correction côté serveur des entraînements et des formatifs.
// Le moteur (WebEngine.gs) est une COPIE AUTOMATIQUE de modules/html-css/js/moteur/web-engine.js (tools/sync-engine.js).
// Les vrais corrigés des formatifs vivent dans l'onglet caché « Web - Corrigés » (une ligne par exercice, comme le tableur),
// rempli par le fichier privé Import-corriges-web.gs. Le dépôt public ne contient que les énoncés, sans les critères.
// Onglets : « Web - Formatif » et « Web - Progression », mêmes colonnes que leurs équivalents du tableur.

var WEB_FORMATIFS = {};
var WEB_SOMMATIFS = {};
var TAILLE_MAX_CELLULE = 45000; // une cellule du classeur contient au plus 50 000 caractères (brouillon d'épreuve)
var SOURCE_WEB = { source: "vide", erreurs: [] };
var TAILLE_MAX_PROJET = 200000; // caractères (tous les fichiers du projet de l'élève)

function estExerciceWeb(exId) { return /^web-/.test(String(exId || "")); }
function ongletProgression(exId) { return ONGLETS_MODULES[moduleDe(exId)].progression; } // Code.gs : un onglet par module

function lireCorrigesWeb() {
  var sh = classeur().getSheetByName(ONGLETS.WEB_CORRIGES);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().filter(function (l) { return String(l[0]).trim(); })
    .map(function (l) { return [String(l[0]).trim(), String(l[1]).trim().toLowerCase(), String(l[3])]; });
}

function chargerExercicesWeb() {
  var c = cacheScript(), lignesC = null;
  if (c) { var v = c.get("corriges_web"); if (v) try { lignesC = JSON.parse(v); } catch (e) { lignesC = null; } }
  if (!lignesC) {
    lignesC = lireCorrigesWeb();
    if (c) try { c.put("corriges_web", JSON.stringify(lignesC), 120); } catch (e) { /* trop gros : pas de cache */ }
  }
  var f = {}, so = {}, erreurs = [];
  lignesC.forEach(function (l) {
    var ex;
    try { ex = JSON.parse(l[2]); } catch (e) { erreurs.push(l[0] + " : JSON illisible"); return; }
    if (!ex || !ex.taches || !ex.taches.length) { erreurs.push(l[0] + " : tâches manquantes"); return; }
    if (l[1] === "formatif") f[l[0]] = ex; else if (l[1] === "sommatif") so[l[0]] = ex; else erreurs.push(l[0] + " : type inconnu (formatif ou sommatif)");
  });
  // Tests et démonstration locale : corrigés privés générés par tools/corriges-web.js (jamais publiés)
  if (!Object.keys(f).length && !Object.keys(so).length && typeof WEB_FORMATIFS_PRIVES !== "undefined") {
    f = WEB_FORMATIFS_PRIVES; so = typeof WEB_SOMMATIFS_PRIVES !== "undefined" ? WEB_SOMMATIFS_PRIVES : {};
    SOURCE_WEB = { source: "local", erreurs: erreurs };
  } else SOURCE_WEB = { source: Object.keys(f).length || Object.keys(so).length ? "classeur" : "vide", erreurs: erreurs };
  WEB_FORMATIFS = f; WEB_SOMMATIFS = so;
  // Les épreuves HTML/CSS rejoignent la liste commune des sommatifs (un seul sommatif actif à la fois, choisi par le professeur)
  Object.keys(so).forEach(function (id) { var e = {}; Object.keys(so[id]).forEach(function (k) { e[k] = so[id][k]; }); e.moteur = "web"; SOMMATIFS[id] = e; });
}

/** Écrit des formatifs HTML/CSS dans l'onglet « Web - Corrigés » (appelé par le fichier privé Import-corriges-web.gs). */
function importerCorrigesWeb(formatifs, sommatifs) {
  var sh = onglet(ONGLETS.WEB_CORRIGES);
  var existants = {};
  lignes(ONGLETS.WEB_CORRIGES).forEach(function (l, i) { if (l[0]) existants[String(l[0])] = i + 2; });
  var n = 0;
  [["formatif", formatifs || {}], ["sommatif", sommatifs || {}]].forEach(function (x) {
    Object.keys(x[1]).forEach(function (id) {
      if (!estExerciceWeb(id)) throw new Error("Identifiant inattendu pour le module HTML/CSS : " + id);
      var ex = x[1][id];
      var ligne = [id, x[0], ex.titre || "", JSON.stringify(ex), new Date()];
      if (existants[id]) sh.getRange(existants[id], 1, 1, 5).setValues([ligne]);
      else { sh.appendRow(ligne); existants[id] = sh.getLastRow(); }
      n++;
    });
  });
  oublier(ONGLETS.WEB_CORRIGES); oublierCorriges();
  proteger(sh);
  return n;
}

/** Projet envoyé par le navigateur : uniquement des fichiers texte .html/.css (et des dossiers), taille bornée. */
function nettoyerProjetWeb(projet) {
  if (!projet || typeof projet !== "object" || Array.isArray(projet)) throw new ErreurUtilisateur("Projet illisible : recharge la page et réessaie.");
  var propre = {}, total = 0, n = 0;
  Object.keys(projet).forEach(function (chemin) {
    if (++n > 60) throw new ErreurUtilisateur("Trop de fichiers dans le projet.");
    var c = String(chemin).slice(0, 200);
    if (!/^[A-Za-z0-9 _.\/-]+$/.test(c) || c.indexOf("..") >= 0) return;
    var v = projet[chemin];
    if (/\/$/.test(c)) { propre[c] = ""; return; }
    if (!/\.(html|css)$/i.test(c)) { if (typeof v === "string" && v.length < 100) propre[c] = v; return; } // images : simple marqueur
    v = v === undefined || v === null ? "" : String(v);
    total += v.length;
    propre[c] = v;
  });
  if (total > TAILLE_MAX_PROJET) throw new ErreurUtilisateur("Ton projet est trop gros pour être corrigé.");
  return propre;
}

function corrigerWeb(taches, projet) {
  var res = WebEngine.gradeAll(taches, { projet: nettoyerProjetWeb(projet) });
  // Même forme que la correction du tableur (detailCorrection, reponseFormatif)
  return {
    total: res.score, max: res.max,
    results: res.details.map(function (d) {
      return { id: d.id, ok: d.ok, points: d.score, max: d.points, value: "", resume: d.ok ? "ok" : String(d.message || "").slice(0, 200), conseils: d.ok ? [] : [d.message || "À revoir."], message: d.message || "", type: "web" };
    }),
  };
}

function exigerCorrigeWeb(ex) {
  var manque = ex.taches.some(function (t) { return !t.type; });
  if (manque) throw new ErreurUtilisateur("Les corrigés de cet exercice ne sont pas encore dans le classeur : préviens ton professeur (onglet « Web - Corrigés »).");
}

function reponseWeb(correction, score, valide, essai, penalite) {
  return {
    ok: true, enregistre: true, score: score, max: correction.max, valide: valide, essai: essai, penalite: penalite,
    resultats: correction.results.map(function (r) { return { id: r.id, ok: r.ok, points: r.points, max: r.max, message: r.message }; }),
  };
}

function actionWebFormatifSoumettre(req) {
  var u = exigerEleve(req);
  var ex = WEB_FORMATIFS[req.exId];
  if (!ex) throw new ErreurUtilisateur("Exercice inconnu, ou corrigé pas encore dans le classeur (onglet « Web - Corrigés »).");
  exigerCorrigeWeb(ex);
  var correction = corrigerWeb(ex.taches, req.projet);
  var idEnvoi = idEnvoiPropre(req.idEnvoi);
  return avecEleve(u, function () {
    var deja = u.role === "eleve" ? ligneEnvoi(ONGLETS.WEB_FORMATIF, COL.FORMATIF_ID, idEnvoi) : null;
    if (deja) return reponseWeb(correction, Number(deja[7]) || 0, String(deja[10]).toUpperCase() === "OUI", Number(deja[6]) || 1, 0);
    var prog = progressionFormatif(u.code)[req.exId] || { essais: 0, indice: false, valide: false, score: 0 };
    var cfg = lireConfig();
    var essaisMax = essaisPermis(cfg, u.code, req.exId);
    if (u.role === "eleve" && essaisMax && prog.essais >= essaisMax) {
      throw new ErreurUtilisateur("Tu as utilisé tes " + essaisMax + " essais pour ce formatif. Ton meilleur score est gardé. Si tu veux réessayer, demande à ton professeur.");
    }
    var penalite = prog.indice ? Number(String(cfg.PenaliteIndice || "0.5").replace(",", ".")) : 0;
    var valide = correction.total === correction.max;
    var score = valide ? Math.max(0, correction.total - penalite) : correction.total;
    var essai = prog.essais + 1;
    if (u.role === "eleve") {
      ajouterLigne(ONGLETS.WEB_FORMATIF, [new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, req.exId, essai, score, correction.max,
        prog.indice ? "OUI" : "NON", valide ? "OUI" : "NON", detailCorrection(correction), idEnvoi]);
    }
    var r = reponseWeb(correction, score, valide, essai, valide ? penalite : 0);
    r.essaisMax = essaisMax;
    // Album du module HTML/CSS (Boosters.gs) : premier formatif réussi = booster (premium si du premier coup sans indice)
    r.gains = valide && !prog.valide && u.role === "eleve" ? gainsReussite(u, req.exId, essai === 1 && !prog.indice ? "premium" : "formatif") : [];
    return r;
  });
}

function actionWebFormatifIndice(req) {
  var u = exigerEleve(req);
  var ex = WEB_FORMATIFS[req.exId];
  if (!ex) throw new ErreurUtilisateur("Exercice inconnu.");
  if (u.role === "eleve") {
    avecEleve(u, function () {
      var prog = progressionFormatif(u.code)[req.exId];
      if (!prog || !prog.indice) {
        ajouterLigne(ONGLETS.WEB_FORMATIF, [new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, req.exId, prog ? prog.essais : 0, prog ? prog.score : 0,
          ex.taches.reduce(function (s, t) { return s + (t.points || 1); }, 0), "OUI", "NON", "Indice débloqué"]);
      }
    });
  }
  return { ok: true, indice: ex.indice || "Relis la consigne attentivement." };
}

// Entraînements (publics, sans enjeu) : le serveur recorrige avant d'écrire « réussi ».
function actionWebEntrainementValider(req) {
  var u = exigerEleve(req);
  var ex = typeof WEB_ENTRAINEMENTS !== "undefined" ? WEB_ENTRAINEMENTS[String(req.exId || "")] : null;
  if (!ex) throw new ErreurUtilisateur("Entraînement inconnu.");
  var correction = corrigerWeb(ex.taches, req.projet);
  var reussi = correction.total === correction.max;
  if (u.role !== "eleve") return { ok: true, enregistre: false, reussi: reussi, score: correction.total, max: correction.max, gains: [], remediation: [] };
  var idEnvoi = idEnvoiPropre(req.idEnvoi);
  return avecEleve(u, function () {
    var gains = [];
    if (!ligneEnvoi(ONGLETS.WEB_PROGRESSION, COL.PROGRESSION_ID, idEnvoi)) {
      var avant = progressionActivites(u.code)[req.exId];
      ajouterLigne(ONGLETS.WEB_PROGRESSION, [new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, req.exId, "entrainement",
        reussi ? "reussi" : "commence", correction.total, correction.max, idEnvoi]);
      // Album du module HTML/CSS : première réussite = booster (parfait si aucun essai raté enregistré avant)
      if (reussi && !(avant && avant.etat === "reussi")) gains = gainsReussite(u, req.exId, avant ? "entrainement" : "parfait");
    }
    return { ok: true, enregistre: true, reussi: reussi, score: correction.total, max: correction.max, activites: progressionActivites(u.code), gains: gains, remediation: [] };
  });
}

// ---------------------------------------------------------------------------
// Sommatif HTML/CSS : mêmes règles que le tableur (ouverture par le professeur, code d'épreuve, PC lié, heure limite,
// sauvegardes, ramassage) ; seuls l'énoncé, le brouillon (le projet) et la correction changent.
// ---------------------------------------------------------------------------
function ouvrirSommatifWeb(u, exId, s, cfg) {
  return {
    ok: true, moteur: "web", exId: exId, titre: s.titre, consigne: s.enonce || s.consigne || "",
    projet: s.projet || { "index.html": "" }, medias: s.medias || {}, arborescence: !!s.arborescence, version: "A",
    taches: s.taches.map(function (t) { return { id: t.id, consigne: t.consigne, points: t.points || 1 }; }),
    brouillon: u.role === "eleve" ? lireBrouillon(u.code, exId) : null,
    fin: finSommatif(cfg) ? finSommatif(cfg).toISOString() : "",
    maintenant: new Date().toISOString(),
  };
}

/** Projet de l'élève pour la colonne « Réponses (JSON) » des brouillons (une cellule : 50 000 caractères au plus). */
function projetPourCellule(projet) {
  var t = JSON.stringify(nettoyerProjetWeb(projet || {}));
  if (t.length > TAILLE_MAX_CELLULE) throw new ErreurUtilisateur("Ton projet est trop gros pour être sauvegardé : retire du texte inutile.");
  return t;
}


// ===== TheorieEngine.gs =====
// TheorieEngine.gs — COPIE AUTOMATIQUE de modules/theorie/js/moteur/theorie-engine.js (ne pas modifier ici : lancer node tools/sync-engine.js)
/*
 * theorie-engine.js — Correction des activités des modules « théoriques » (Le matériel, Logiciels et systèmes).
 *
 * Ce fichier est PARTAGÉ entre :
 *   - le site (chargé par <script src="modules/theorie/js/moteur/theorie-engine.js">) ;
 *   - Google Apps Script (copie identique dans apps-script/theorie/TheorieEngine.gs, par tools/sync-engine.js).
 * Il ne doit donc utiliser ni DOM, ni modules ES, ni API propre au navigateur.
 *
 * Une tâche : { id, type, consigne, points, competence?, partiel?, … } ; une réponse par tâche (objet reponses[id]).
 *   qcm           choix[], bonnes[] (indices)                        réponse : [indices cochés]
 *   associer      gauche[], droite[], paires[] (indice droite par gauche)  réponse : [indice droite ou null par gauche]
 *   classer       categories[], elements[], solution[] (catégorie par élément)  réponse : [catégorie ou null par élément]
 *   ordonner      elements[] (affichés mélangés), ordre[] (indices dans le bon ordre)  réponse : [indices dans l'ordre choisi]
 *   etiqueter     schema, zones[{ id, x, y }], etiquettes[], solution[] (étiquette par zone)  réponse : [étiquette par zone]
 *   nombre        attendu, tolerance?, unite?                         réponse : texte (« 2,5 »)
 *   texte         acceptes[]                                          réponse : texte
 *   configurateur categories[{ id, nom, options[{ id, nom, prix, … }] }], verifs[]   réponse : { idCategorie: idOption }
 *   explorateur   depart { chemin: contenu } (dossiers finissent par « / »), verifs[]  réponse : { fichiers, corbeille[] }
 *   processus     processus[{ id, nom, … }], verifs[]                 réponse : { fermes: [ids] }
 *   frappe        modele (texte à recopier), precision (% minimum), vitesse? (mots/min, entraînements)  réponse : { texte, duree (s) }
 *   raccourci     acceptes[] (« Ctrl+C »…)                            réponse : combinaison (« Ctrl+C »)
 *   touche        acceptes[] (codes de touches : « AltRight »…)       réponse : code de la touche cliquée
 *   document      depart (HTML du document de départ), verifs[]       réponse : modèle du document (voir « Document » plus bas)
 *   diaporama     depart (plan de la présentation de départ), verifs[]  réponse : modèle de la présentation (voir « Diaporama » plus bas)
 *
 * Les champs de solution (bonnes, paires, solution, ordre, attendu, tolerance, acceptes, verifs) ne sont publics que pour
 * les entraînements (sans enjeu). Pour les formatifs et les sommatifs, ils ne vivent que dans les onglets cachés
 * « Matériel - Corrigés » et « Logiciels - Corrigés » du classeur ; le navigateur reçoit l'énoncé sans eux (publique()).
 */
(function (root) {
  "use strict";

  var CHAMPS_SOLUTION = ["bonnes", "paires", "solution", "ordre", "attendu", "tolerance", "acceptes", "verifs", "astuce"];
  var MULTI = { associer: 1, classer: 1, etiqueter: 1, configurateur: 1, explorateur: 1, processus: 1, document: 1, diaporama: 1, frappe: 1 };

  function sansAccents(s) {
    return String(s == null ? "" : s).normalize ? String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "") : String(s == null ? "" : s);
  }
  function normaliser(s) { return sansAccents(s).toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim(); }
  function lireNombre(v) {
    if (typeof v === "number") return v;
    var t = String(v == null ? "" : v).replace(/\s|\u00a0|\u202f/g, "").replace(",", ".");
    if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return NaN;
    return parseFloat(t);
  }
  function tableau(v) { return Object.prototype.toString.call(v) === "[object Array]" ? v : []; }
  function entier(v) { var n = Number(v); return v === null || v === "" || v === undefined || !isFinite(n) ? null : Math.floor(n); }
  function liste(noms) {
    if (noms.length <= 1) return noms.join("");
    return noms.slice(0, -1).join(", ") + " et " + noms[noms.length - 1];
  }
  function arrondiDemi(x) { return Math.round(x * 2) / 2; }

  // ---------------------------------------------------------------------------
  // Explorateur de fichiers : état { fichiers: { chemin: contenu }, corbeille: [{ nom, origine, dossier? }] }
  // Un dossier se termine par « / » ; ses fichiers ont un chemin qui commence par le sien.
  // ---------------------------------------------------------------------------
  function nettoyerFichiers(etat) {
    var src = etat && typeof etat === "object" && etat.fichiers && typeof etat.fichiers === "object" ? etat.fichiers : {};
    var f = {}, n = 0;
    Object.keys(src).forEach(function (c) {
      if (++n > 300) return;
      var ch = String(c).slice(0, 200);
      if (!/^[^<>:"\\|?*\u0000-\u001f]+$/.test(ch) || /(^|\/)\.\.?(\/|$)/.test(ch) || /^\//.test(ch)) return;
      var v = src[c];
      f[ch] = /\/$/.test(ch) ? "" : String(v == null ? "" : v).slice(0, 500);
    });
    var corbeille = tableau(etat && etat.corbeille).slice(0, 100).map(function (x) {
      return { nom: String(x && x.nom || "").slice(0, 120), origine: String(x && x.origine || "").slice(0, 200), dossier: !!(x && x.dossier) };
    });
    return { fichiers: f, corbeille: corbeille };
  }
  function cle(ch, casse) { return casse ? String(ch) : String(ch).toLowerCase(); }
  function trouver(fichiers, chemin, casse) {
    var k = cle(chemin, casse);
    var noms = Object.keys(fichiers);
    for (var i = 0; i < noms.length; i++) if (cle(noms[i], casse) === k) return noms[i];
    if (/\/$/.test(chemin)) { // dossier implicite (un fichier dedans)
      for (var j = 0; j < noms.length; j++) if (cle(noms[j], casse).indexOf(k) === 0) return chemin;
    }
    return null;
  }
  function verifierExplorateur(v, etat) {
    var f = etat.fichiers, casse = !!v.casse;
    switch (v.type) {
      case "existe": return !!trouver(f, v.chemin, casse);
      case "absent": return !trouver(f, v.chemin, casse);
      case "corbeille": return etat.corbeille.some(function (x) { return cle(x.nom, casse) === cle(v.nom, casse); });
      case "pasCorbeille": return !etat.corbeille.some(function (x) { return cle(x.nom, casse) === cle(v.nom, casse); });
      case "contenu": { var c = trouver(f, v.chemin, casse); return !!c && normaliser(f[c]).indexOf(normaliser(v.contient)) >= 0; }
      case "compte": {
        // n fichiers d'extension donnée directement dans le dossier
        var d = cle(v.dossier || "", casse), ext = String(v.extension || "").toLowerCase();
        var n = Object.keys(f).filter(function (c) {
          var k = cle(c, casse);
          if (/\/$/.test(c) || k.indexOf(d) !== 0) return false;
          var reste = k.slice(d.length);
          return reste.indexOf("/") < 0 && (!ext || reste.toLowerCase().slice(-ext.length) === ext);
        }).length;
        return v.n != null ? n === v.n : n >= (v.min || 1);
      }
      case "aucunHors": {
        // aucun fichier de cette extension en dehors du dossier
        var dd = cle(v.dossier || "", casse), e2 = String(v.extension || "").toLowerCase();
        return !Object.keys(f).some(function (c) { var k = cle(c, casse); return !/\/$/.test(c) && k.slice(-e2.length) === e2 && k.indexOf(dd) !== 0; });
      }
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Configurateur : choix { idCategorie: idOption }
  // ---------------------------------------------------------------------------
  function optionChoisie(t, choix, idCat) {
    var cat = tableau(t.categories).filter(function (c) { return c.id === idCat; })[0];
    if (!cat) return null;
    var id = choix && choix[idCat];
    return tableau(cat.options).filter(function (o) { return o.id === id; })[0] || null;
  }
  function verifierConfig(v, t, choix) {
    var cats = tableau(t.categories);
    switch (v.type) {
      case "complet": return cats.every(function (c) { return !!optionChoisie(t, choix, c.id); });
      case "max": case "minTotal": {
        var s = 0;
        cats.forEach(function (c) { var o = optionChoisie(t, choix, c.id); if (o) s += Number(o[v.attr]) || 0; });
        return v.type === "max" ? s <= v.valeur : s >= v.valeur;
      }
      case "min": { var o1 = optionChoisie(t, choix, v.categorie); return !!o1 && Number(o1[v.attr]) >= v.valeur; }
      case "egal": { var o2 = optionChoisie(t, choix, v.categorie); return !!o2 && normaliser(o2[v.attr]) === normaliser(v.valeur); }
      case "parmi": { var o3 = optionChoisie(t, choix, v.categorie); return !!o3 && tableau(v.options).indexOf(o3.id) >= 0; }
    }
    return false;
  }


  // ---------------------------------------------------------------------------
  // Frappe (module Clavier) : précision = 1 − distance d'édition / longueur du modèle
  // ---------------------------------------------------------------------------
  function distance(a, b) {
    var m = a.length, n = b.length, prec = [], cour, i, j;
    if (!m) return n;
    if (!n) return m;
    for (j = 0; j <= n; j++) prec[j] = j;
    for (i = 1; i <= m; i++) {
      cour = [i];
      for (j = 1; j <= n; j++) cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      prec = cour;
    }
    return prec[n];
  }
  function texteFrappe(s) { return String(s == null ? "" : s).replace(/\r\n?/g, "\n").replace(/[’]/g, "'").replace(/[ \t ]+/g, " ").replace(/ *\n */g, "\n").trim(); }
  function mesurerFrappe(modele, rep) {
    var m = texteFrappe(modele), t = texteFrappe(rep && typeof rep === "object" ? rep.texte : rep);
    var erreurs = distance(t, m);
    var precision = m.length ? Math.max(0, Math.round((1 - erreurs / m.length) * 1000) / 10) : 0;
    var duree = Number(rep && rep.duree) || 0;
    var mots = t ? t.length / 5 : 0; // un « mot » = 5 caractères (mesure habituelle)
    var vitesse = duree > 0 ? Math.round(mots / (duree / 60)) : 0;
    var premiere = -1;
    for (var k = 0; k < Math.max(m.length, t.length); k++) if (m.charAt(k) !== t.charAt(k)) { premiere = k; break; }
    return { erreurs: erreurs, precision: precision, vitesse: vitesse, longueur: t.length, attendu: m.length, premiere: premiere, modele: m, tape: t };
  }

  // ---------------------------------------------------------------------------
  // Raccourcis et touches (module Clavier)
  // ---------------------------------------------------------------------------
  var ALIAS_TOUCHES = { control: "Ctrl", ctrl: "Ctrl", ctl: "Ctrl", alt: "Alt", altgr: "AltGr", "alt gr": "AltGr", maj: "Maj", shift: "Maj", "majuscule": "Maj",
    systeme: "Système", "système": "Système", meta: "Système", win: "Système", windows: "Système", os: "Système", tab: "Tab", tabulation: "Tab",
    entree: "Entrée", "entrée": "Entrée", enter: "Entrée", echap: "Échap", "échap": "Échap", escape: "Échap", esc: "Échap", suppr: "Suppr", delete: "Suppr",
    espace: "Espace", space: "Espace", " ": "Espace", debut: "Début", "début": "Début", home: "Début", fin: "Fin", end: "Fin",
    gauche: "←", droite: "→", haut: "↑", bas: "↓", arrowleft: "←", arrowright: "→", arrowup: "↑", arrowdown: "↓", "retour arrière": "Retour arrière", backspace: "Retour arrière", "impr écran": "Impr écran", printscreen: "Impr écran" };
  var ORDRE_MODIF = ["Ctrl", "Alt", "AltGr", "Maj", "Système"];
  function normaliserRaccourci(v) {
    var parts = String(v == null ? "" : v).split("+").map(function (p) { return p.trim(); }).filter(function (p) { return p !== ""; });
    if (/\+\s*$/.test(String(v || "")) && String(v).length > 1) parts.push("+");
    var mods = [], touche = "";
    parts.forEach(function (p) {
      var a = ALIAS_TOUCHES[p.toLowerCase()] || p;
      if (ORDRE_MODIF.indexOf(a) >= 0) { if (mods.indexOf(a) < 0) mods.push(a); } else touche = a.length === 1 ? a.toUpperCase() : a.charAt(0).toUpperCase() + a.slice(1);
    });
    mods.sort(function (x, y) { return ORDRE_MODIF.indexOf(x) - ORDRE_MODIF.indexOf(y); });
    return mods.concat(touche ? [touche] : []).join("+");
  }

  // ---------------------------------------------------------------------------
  // Document (module Traitement de texte). Le navigateur lit le document de l'élève et envoie son MODÈLE :
  //   { blocs: [bloc], page: { orientation, marges { h, b, g, d } (cm), entete, pied, numeros } }
  //   bloc texte : { t: "p" | "h1" | "h2" | "h3" | "li", al: "gauche" | "centre" | "droite" | "justifie", il: interligne,
  //                  ret: retrait (cm), liste: "puces" | "numeros" (t = "li"), runs: [run] }
  //   run : { x: texte, g, i, s, b (gras, italique, souligné, barré : 1 ou absent), p: police, z: taille (pt), c: couleur, f: surlignage }
  //   bloc tableau : { t: "tableau", lignes: [[{ runs: [run], fond }]] } ; image : { t: "image", src, l (cm), al } ; saut de page : { t: "saut" }
  // ---------------------------------------------------------------------------
  var TYPES_BLOCS = { p: 1, h1: 1, h2: 1, h3: 1, li: 1, tableau: 1, image: 1, saut: 1 };
  function couleur(v) { var c = String(v == null ? "" : v).toLowerCase().trim(); return /^#[0-9a-f]{6}$/.test(c) ? c : ""; }
  function propreRuns(runs) {
    return tableau(runs).slice(0, 200).map(function (r) {
      r = r && typeof r === "object" ? r : {};
      var o = { x: String(r.x == null ? "" : r.x).slice(0, 3000) };
      ["g", "i", "s", "b"].forEach(function (k) { if (r[k]) o[k] = 1; });
      if (r.p) o.p = String(r.p).slice(0, 40);
      if (isFinite(Number(r.z)) && Number(r.z) > 0) o.z = Math.min(200, Math.round(Number(r.z) * 2) / 2);
      if (couleur(r.c)) o.c = couleur(r.c);
      if (couleur(r.f)) o.f = couleur(r.f);
      return o;
    }).filter(function (r) { return r.x !== ""; });
  }
  function nettoyerDocument(d) {
    d = d && typeof d === "object" ? d : {};
    var blocs = tableau(d.blocs).slice(0, 400).map(function (b) {
      b = b && typeof b === "object" ? b : {};
      var t = TYPES_BLOCS[b.t] ? b.t : "p";
      if (t === "saut") return { t: t };
      if (t === "image") return { t: t, src: String(b.src || "").slice(0, 120), l: Math.max(0, Math.min(30, Number(b.l) || 0)), al: ["gauche", "centre", "droite", "justifie"].indexOf(b.al) >= 0 ? b.al : "gauche" };
      if (t === "tableau") return { t: t, lignes: tableau(b.lignes).slice(0, 40).map(function (l) { return tableau(l).slice(0, 12).map(function (c) { c = c && typeof c === "object" ? c : {}; var o = { runs: propreRuns(c.runs) }; if (couleur(c.fond)) o.fond = couleur(c.fond); if (["gauche", "centre", "droite", "justifie"].indexOf(c.al) >= 0) o.al = c.al; return o; }); }) };
      var o = { t: t, al: ["gauche", "centre", "droite", "justifie"].indexOf(b.al) >= 0 ? b.al : "gauche", il: Math.max(0.5, Math.min(4, Number(b.il) || 1)), ret: Math.max(0, Math.min(20, Number(b.ret) || 0)), runs: propreRuns(b.runs) };
      if (t === "li") o.liste = b.liste === "numeros" ? "numeros" : "puces";
      return o;
    });
    var p = d.page && typeof d.page === "object" ? d.page : {};
    var m = p.marges && typeof p.marges === "object" ? p.marges : {};
    var marge = function (x) { var n = Number(x); return isFinite(n) ? Math.max(0, Math.min(10, n)) : 2.5; };
    return { blocs: blocs, page: { orientation: p.orientation === "paysage" ? "paysage" : "portrait", marges: { h: marge(m.h), b: marge(m.b), g: marge(m.g), d: marge(m.d) },
      entete: String(p.entete || "").slice(0, 300), pied: String(p.pied || "").slice(0, 300), numeros: !!p.numeros } };
  }
  function texteRuns(runs) { return tableau(runs).map(function (r) { return r.x; }).join(""); }
  function texteDoc(s) { return String(s == null ? "" : s).replace(/[’]/g, "'").replace(/[\s ]+/g, " ").toLowerCase(); }
  function blocsTexte(doc) { // blocs de texte, cellules de tableaux comprises (pour chercher un texte)
    var r = [];
    doc.blocs.forEach(function (b, i) {
      if (b.runs) r.push({ bloc: b, runs: b.runs, index: i });
      if (b.t === "tableau") b.lignes.forEach(function (l) { l.forEach(function (c) { r.push({ bloc: b, cellule: c, runs: c.runs, index: i }); }); });
    });
    return r;
  }
  function trouverBloc(doc, txt) {
    var cible = texteDoc(txt), tous = blocsTexte(doc);
    for (var i = 0; i < tous.length; i++) if (texteDoc(texteRuns(tous[i].runs)).indexOf(cible) >= 0) return tous[i];
    return null;
  }
  // Caractères (avec leurs attributs) de toutes les occurrences d'un texte
  function caracteresDe(doc, txt) {
    var cible = texteDoc(txt), res = [];
    if (!cible) return res;
    blocsTexte(doc).forEach(function (bt) {
      var chars = [];
      bt.runs.forEach(function (r) { for (var k = 0; k < r.x.length; k++) chars.push({ ch: r.x.charAt(k), r: r }); });
      var plat = texteDoc(chars.map(function (c) { return c.ch; }).join(""));
      if (plat.length !== chars.length) { // espaces multiples : on compare caractère par caractère sans fusion
        plat = chars.map(function (c) { return /[\s ]/.test(c.ch) ? " " : c.ch.replace("’", "'").toLowerCase(); }).join("");
      }
      var pos = plat.indexOf(cible);
      while (pos >= 0) { for (var j = pos; j < pos + cible.length; j++) if (!/\s/.test(chars[j].ch)) res.push(chars[j]); pos = plat.indexOf(cible, pos + 1); }
    });
    return res;
  }
  function egalProp(prop, a, attendu) {
    if (prop === "g" || prop === "i" || prop === "s" || prop === "b") return !!a === !!attendu;
    if (prop === "z") return Math.abs((Number(a) || 0) - Number(attendu)) <= 0.5;
    if (prop === "c" || prop === "f") return (couleur(a) || "aucune") === (attendu === "aucune" ? "aucune" : couleur(attendu));
    if (prop === "p") return normaliser(a) === normaliser(attendu);
    if (prop === "il") return Math.abs((Number(a) || 1) - Number(attendu)) <= 0.06;
    if (prop === "ret") return Math.abs((Number(a) || 0) - Number(attendu)) <= 0.15;
    return String(a == null ? "" : a) === String(attendu);
  }
  function verifierDocument(v, doc) {
    var b, n;
    switch (v.type) {
      case "contient": return !!trouverBloc(doc, v.texte);
      case "absent": return !trouverBloc(doc, v.texte);
      case "format": {
        var cs = caracteresDe(doc, v.texte);
        return cs.length > 0 && cs.every(function (c) { return egalProp(v.prop, c.r[v.prop], v.valeur); });
      }
      case "paragraphe": {
        b = trouverBloc(doc, v.texte);
        if (!b || b.cellule) return !!b && b.cellule && v.prop === "al" && egalProp("al", b.cellule.al || "gauche", v.valeur);
        if (v.prop === "liste") return b.bloc.t === "li" && b.bloc.liste === v.valeur;
        return egalProp(v.prop, b.bloc[v.prop], v.valeur);
      }
      case "compte": {
        n = doc.blocs.filter(function (x) { return x.t === v.bloc && (!v.liste || x.liste === v.liste) && (x.t === "saut" || x.t === "image" || x.t === "tableau" || texteRuns(x.runs).trim()); }).length;
        return v.n != null ? n === v.n : n >= (v.min || 1);
      }
      case "tableau": {
        var tabs = doc.blocs.filter(function (x) { return x.t === "tableau"; });
        return tabs.some(function (t) { return t.lignes.length === v.lignes && t.lignes.every(function (l) { return l.length === v.colonnes; }); });
      }
      case "cellule": {
        var tb = doc.blocs.filter(function (x) { return x.t === "tableau"; })[v.tableau || 0];
        var c = tb && tb.lignes[v.ligne] && tb.lignes[v.ligne][v.colonne];
        if (!c) return false;
        if (v.texte !== undefined && texteDoc(texteRuns(c.runs)).trim() !== texteDoc(v.texte).trim()) return false;
        if (v.prop === "fond") return egalProp("f", c.fond, v.valeur);
        if (v.prop === "al") return (c.al || "gauche") === v.valeur;
        if (v.prop) { var rs = c.runs.filter(function (r) { return r.x.trim(); }); return rs.length > 0 && rs.every(function (r) { return egalProp(v.prop, r[v.prop], v.valeur); }); }
        return true;
      }
      case "ligneTableau": { // toute une ligne d'un tableau a la propriété (ex. en-tête en gras)
        var t2 = doc.blocs.filter(function (x) { return x.t === "tableau"; })[v.tableau || 0];
        var l2 = t2 && t2.lignes[v.ligne || 0];
        if (!l2) return false;
        return l2.every(function (c) {
          if (v.prop === "fond") return egalProp("f", c.fond, v.valeur);
          if (v.prop === "al") return (c.al || "gauche") === v.valeur;
          var rs = c.runs.filter(function (r) { return r.x.trim(); });
          return rs.length > 0 && rs.every(function (r) { return egalProp(v.prop, r[v.prop], v.valeur); });
        });
      }
      case "image": {
        var imgs = doc.blocs.filter(function (x) { return x.t === "image" && (!v.src || x.src.indexOf(v.src) >= 0); });
        return imgs.length >= (v.min || 1) && imgs.every(function (x) { return (!v.al || x.al === v.al) && (!v.largeurMin || x.l >= v.largeurMin) && (!v.largeurMax || x.l <= v.largeurMax); });
      }
      case "saut": { // un saut de page juste avant le paragraphe qui contient « avant »
        for (var i = 1; i < doc.blocs.length; i++) {
          var x = doc.blocs[i];
          if (x.runs && texteDoc(texteRuns(x.runs)).indexOf(texteDoc(v.avant)) >= 0) {
            for (var k = i - 1; k >= 0; k--) { var y = doc.blocs[k]; if (y.t === "saut") return true; if (y.t === "tableau" || y.t === "image" || texteRuns(y.runs).trim()) return false; }
            return false;
          }
        }
        return false;
      }
      case "ordre": {
        var a = trouverBloc(doc, v.premier), z = trouverBloc(doc, v.second);
        return !!a && !!z && a.index < z.index;
      }
      case "page": {
        var p = doc.page;
        if (v.prop === "orientation") return p.orientation === v.valeur;
        if (v.prop === "marges") return ["h", "b", "g", "d"].every(function (k) { return Math.abs(p.marges[k] - Number(v.valeur)) <= 0.15; });
        if (v.prop === "entete" || v.prop === "pied") return texteDoc(p[v.prop]).indexOf(texteDoc(v.valeur)) >= 0;
        if (v.prop === "numeros") return !!p.numeros === !!v.valeur;
        return false;
      }
      case "partout": { // tout le texte des blocs choisis a la propriété (ex. tout le corps en police « Romaine »)
        var rr = [];
        doc.blocs.forEach(function (x) { if (x.runs && (!v.blocs || v.blocs.indexOf(x.t) >= 0)) rr = rr.concat(x.runs.filter(function (r) { return r.x.trim(); })); });
        return rr.length > 0 && rr.every(function (r) { return egalProp(v.prop, r[v.prop], v.valeur); });
      }
      case "videsMax": { // pas plus de « max » paragraphes vides à la suite (on ne fait pas la mise en page avec Entrée)
        var suite = 0, pire = 0;
        doc.blocs.forEach(function (x) { if (x.runs && !texteRuns(x.runs).trim() && x.t !== "li") { suite++; pire = Math.max(pire, suite); } else suite = 0; });
        return pire <= (v.max || 0);
      }
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Diaporama (module Présentations, éditeur AstroDiapo). Le navigateur lit la présentation de l'élève et envoie son MODÈLE :
  //   { theme, diapos: [diapo] }
  //   diapo : { disp: "titre" | "titre-contenu" | "deux-contenus" | "titre-seul" | "section" | "vide", fond (couleur réelle affichée),
  //             trans: "aucune" | "fondu" | "balayer" | "pousser" | "zoom", auto (secondes, 0 = au clic), masquee, notes, objets: [objet] }
  //   objet : { t: "texte" | "forme" | "image", role: "titre" | "soustitre" | "contenu" | "libre", x, y, l, h (% de la diapo),
  //             paras: [{ niv (0-4), puce, al, runs: [run] }] (texte et forme), forme, rempl (forme), src (image),
  //             anim: { e: "apparaitre" | "fondu" | "entree" | "zoom", ordre, decl: "clic" | "avec" | "apres" } }
  //   run : comme pour le document (x, g, i, s, b, p, z, c) : valeurs réelles, styles du thème compris.
  // Une vérif vise une diapo par son numéro (diapo, à partir de 0), par le texte de son titre (titre) ou toutes (tous: true).
  // ---------------------------------------------------------------------------
  var DISPOSITIONS = { "titre": 1, "titre-contenu": 1, "deux-contenus": 1, "titre-seul": 1, "section": 1, "vide": 1 };
  var TRANSITIONS = { aucune: 1, fondu: 1, balayer: 1, pousser: 1, zoom: 1 };
  var EFFETS = { apparaitre: 1, fondu: 1, entree: 1, zoom: 1 };
  var FORMES = { rect: 1, arrondi: 1, ellipse: 1, triangle: 1, fleche: 1, etoile: 1, bulle: 1 };
  var ALIGNS = ["gauche", "centre", "droite", "justifie"];
  function borne(v, min, max, defaut) { var n = Number(v); return isFinite(n) ? Math.max(min, Math.min(max, n)) : defaut; }
  function nettoyerDiaporama(d) {
    d = d && typeof d === "object" ? d : {};
    var diapos = tableau(d.diapos).slice(0, 60).map(function (s) {
      s = s && typeof s === "object" ? s : {};
      var o = { disp: DISPOSITIONS[s.disp] ? s.disp : "vide", fond: couleur(s.fond) || "#ffffff", trans: TRANSITIONS[s.trans] ? s.trans : "aucune",
        auto: Math.round(borne(s.auto, 0, 600, 0)), masquee: s.masquee ? 1 : 0, notes: String(s.notes == null ? "" : s.notes).slice(0, 3000) };
      o.objets = tableau(s.objets).slice(0, 40).map(function (b) {
        b = b && typeof b === "object" ? b : {};
        var t = b.t === "forme" || b.t === "image" ? b.t : "texte";
        var ob = { t: t, role: ["titre", "soustitre", "contenu", "libre"].indexOf(b.role) >= 0 ? b.role : "libre",
          x: Math.round(borne(b.x, -50, 150, 0) * 10) / 10, y: Math.round(borne(b.y, -50, 150, 0) * 10) / 10,
          l: Math.round(borne(b.l, 0, 200, 10) * 10) / 10, h: Math.round(borne(b.h, 0, 200, 10) * 10) / 10 };
        if (t !== "image") ob.paras = tableau(b.paras).slice(0, 60).map(function (p) {
          p = p && typeof p === "object" ? p : {};
          return { niv: Math.round(borne(p.niv, 0, 4, 0)), puce: p.puce ? 1 : 0, al: ALIGNS.indexOf(p.al) >= 0 ? p.al : "gauche", runs: propreRuns(p.runs) };
        });
        if (t === "forme") { ob.forme = FORMES[b.forme] ? b.forme : "rect"; ob.rempl = couleur(b.rempl) || "#2563eb"; }
        if (t === "image") ob.src = String(b.src || "").replace(/[^a-z-]/g, "").slice(0, 40);
        if (b.anim && typeof b.anim === "object" && EFFETS[b.anim.e]) ob.anim = { e: b.anim.e, ordre: Math.round(borne(b.anim.ordre, 0, 99, 0)), decl: ["clic", "avec", "apres"].indexOf(b.anim.decl) >= 0 ? b.anim.decl : "clic" };
        return ob;
      });
      return o;
    });
    return { theme: String(d.theme || "").replace(/[^a-z-]/g, "").slice(0, 30), diapos: diapos };
  }
  function texteParas(paras) { return tableau(paras).map(function (p) { return texteRuns(p.runs); }).join("\n"); }
  function titreDe(s) {
    var t = s.objets.filter(function (o) { return o.role === "titre"; })[0];
    return t ? texteParas(t.paras) : "";
  }
  function diaposVisees(doc, v) {
    if (v.tous) return doc.diapos;
    if (v.diapo !== undefined && v.diapo !== null) return doc.diapos[v.diapo] ? [doc.diapos[v.diapo]] : [];
    if (v.titre !== undefined) {
      var c = texteDoc(v.titre).trim();
      var s = doc.diapos.filter(function (x) { return texteDoc(titreDe(x)).indexOf(c) >= 0; })[0];
      return s ? [s] : [];
    }
    return doc.diapos;
  }
  function objetsTexte(s) { return s.objets.filter(function (o) { return o.paras; }); }
  function objetAvec(s, v) { // objet d'une diapo qui contient un texte, ou l'image demandée
    return s.objets.filter(function (o) {
      if (v.src) return o.t === "image" && o.src.indexOf(v.src) >= 0;
      return o.paras && texteDoc(texteParas(o.paras)).indexOf(texteDoc(v.texte)) >= 0;
    })[0] || null;
  }
  function luminance(h) {
    var c = couleur(h) || "#000000";
    var f = function (k) { var x = parseInt(c.substr(k, 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(1) + 0.7152 * f(3) + 0.0722 * f(5);
  }
  function contraste(a, b) { var x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function puceUtile(p) { return p.puce && texteRuns(p.runs).trim(); }
  function mots(s) { return String(s).trim() ? String(s).trim().split(/\s+/).length : 0; }
  function verifierDiaporama(v, doc) {
    var ds = diaposVisees(doc, v), ok;
    var chaque = function (f) { return ds.length > 0 && ds.every(f); };
    switch (v.type) {
      case "nbDiapos": { var n = doc.diapos.length; return v.n != null ? n === v.n : n >= (v.min || 1) && (!v.max || n <= v.max); }
      case "titreDiapo": { var s0 = doc.diapos[v.diapo || 0]; return !!s0 && texteDoc(titreDe(s0)).indexOf(texteDoc(v.texte)) >= 0; }
      case "ordreDiapos": {
        var ia = -1, iz = -1;
        doc.diapos.forEach(function (x, i) { var t = texteDoc(titreDe(x)); if (ia < 0 && t.indexOf(texteDoc(v.premier)) >= 0) ia = i; if (iz < 0 && t.indexOf(texteDoc(v.second)) >= 0) iz = i; });
        return ia >= 0 && iz >= 0 && ia < iz;
      }
      case "disposition": return chaque(function (x) { return x.disp === v.valeur; });
      case "theme": return doc.theme === v.valeur;
      case "fond": return chaque(function (x) { return v.valeur === "different" ? true : x.fond === couleur(v.valeur); });
      case "transition": return chaque(function (x) { return v.valeur === "une" ? x.trans !== "aucune" : x.trans === v.valeur; });
      case "auto": return chaque(function (x) { return v.valeur ? x.auto === v.valeur : x.auto > 0; });
      case "masquee": return chaque(function (x) { return !!x.masquee === !!v.valeur; });
      case "notes": return chaque(function (x) { return texteDoc(x.notes).indexOf(texteDoc(v.texte)) >= 0; });
      case "contient": return ds.some(function (x) { return objetsTexte(x).some(function (o) { return texteDoc(texteParas(o.paras)).indexOf(texteDoc(v.texte)) >= 0; }); });
      case "absent": return !doc.diapos.some(function (x) { return objetsTexte(x).some(function (o) { return texteDoc(texteParas(o.paras)).indexOf(texteDoc(v.texte)) >= 0; }); });
      case "format": { // toutes les occurrences d'un texte (dans les diapos visées) ont la propriété
        var cs = [], cible = texteDoc(v.texte);
        ds.forEach(function (x) { objetsTexte(x).forEach(function (o) { o.paras.forEach(function (p) {
          var chars = [];
          p.runs.forEach(function (r) { for (var k = 0; k < r.x.length; k++) chars.push({ ch: r.x.charAt(k), r: r }); });
          var plat = chars.map(function (c) { return /[\s ]/.test(c.ch) ? " " : c.ch.replace("’", "'").toLowerCase(); }).join("");
          var pos = plat.indexOf(cible);
          while (pos >= 0 && cible) { for (var j = pos; j < pos + cible.length; j++) if (!/\s/.test(chars[j].ch)) cs.push(chars[j]); pos = plat.indexOf(cible, pos + 1); }
        }); }); });
        return cs.length > 0 && cs.every(function (c) { return egalProp(v.prop, c.r[v.prop], v.valeur); });
      }
      case "puce": { // le paragraphe qui contient « texte » est une puce de niveau « niv » (0 = premier niveau)
        ok = false;
        ds.forEach(function (x) { objetsTexte(x).forEach(function (o) { o.paras.forEach(function (p) {
          if (texteDoc(texteRuns(p.runs)).indexOf(texteDoc(v.texte)) >= 0 && !!p.puce === (v.puce !== false) && (v.niv === undefined || p.niv === v.niv)) ok = true;
        }); }); });
        return ok;
      }
      case "nbPuces": return chaque(function (x) {
        var n2 = 0; objetsTexte(x).forEach(function (o) { if (o.role !== "titre") o.paras.forEach(function (p) { if (puceUtile(p)) n2++; }); });
        return v.n != null ? n2 === v.n : n2 >= (v.min || 0) && (v.max == null || n2 <= v.max);
      });
      case "motsMax": return chaque(function (x) { return objetsTexte(x).every(function (o) { return o.role === "titre" || o.paras.every(function (p) { return mots(texteRuns(p.runs)) <= v.max; }); }); });
      case "tailleMin": return chaque(function (x) { return objetsTexte(x).every(function (o) { return o.paras.every(function (p) { return p.runs.every(function (r) { return !r.x.trim() || (Number(r.z) || 0) >= v.valeur - 0.25; }); }); }); });
      case "contraste": return chaque(function (x) { return objetsTexte(x).every(function (o) {
        var fond = o.t === "forme" ? o.rempl : x.fond;
        return o.paras.every(function (p) { return p.runs.every(function (r) { return !r.x.trim() || contraste(r.c || "#000000", fond) >= (v.min || 3); }); });
      }); });
      case "objet": return ds.some(function (x) {
        var n3 = x.objets.filter(function (o) { return o.t === v.objet && (!v.src || (o.src || "").indexOf(v.src) >= 0) && (!v.forme || o.forme === v.forme) &&
          (!v.texte || (o.paras && texteDoc(texteParas(o.paras)).indexOf(texteDoc(v.texte)) >= 0)) && (!v.rempl || o.rempl === couleur(v.rempl)); }).length;
        return n3 >= (v.min || 1);
      });
      case "animation": return ds.some(function (x) { var o = objetAvec(x, v); return !!o && !!o.anim && (!v.effet || o.anim.e === v.effet) && (!v.decl || o.anim.decl === v.decl); });
      case "sansAnimation": return chaque(function (x) { return !x.objets.some(function (o) { return o.anim; }); });
      case "ordreAnim": return ds.some(function (x) {
        var a = objetAvec(x, { texte: v.premier }), z = objetAvec(x, { texte: v.second });
        return !!a && !!z && !!a.anim && !!z.anim && a.anim.ordre < z.anim.ordre;
      });
      case "dansDiapo": return chaque(function (x) { return x.objets.every(function (o) { return o.x >= -0.5 && o.y >= -0.5 && o.x + o.l <= 100.5 && o.y + o.h <= 100.5; }); });
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Correction d'une tâche
  // ---------------------------------------------------------------------------
  function gradeTask(t, reponse, opts) {
    opts = opts || {};
    var detail = !!opts.detail; // entraînement : on nomme les éléments mal placés ; formatif : on les compte seulement
    var r = { id: t.id, points: t.points || 1, ok: false, score: 0, message: "" };
    var bons = 0, total = 0, rates = [];
    var partiel = t.partiel !== undefined ? !!t.partiel : !!MULTI[t.type];
    switch (t.type) {
      case "qcm": {
        var coches = tableau(reponse).map(entier).filter(function (x) { return x !== null; });
        var attendu = tableau(t.bonnes).slice().sort();
        var donne = coches.filter(function (x, i) { return coches.indexOf(x) === i; }).sort();
        r.ok = attendu.length === donne.length && attendu.every(function (x, i) { return x === donne[i]; });
        if (!r.ok) r.message = !donne.length ? "Tu n'as rien coché." : attendu.length > 1 ? "Ce n'est pas la bonne combinaison : il y a " + attendu.length + " bonnes réponses." : "Ce n'est pas la bonne réponse.";
        partiel = false;
        break;
      }
      case "associer": case "classer": case "etiqueter": {
        var sol = tableau(t.type === "associer" ? t.paires : t.solution);
        var rep = tableau(reponse);
        var noms = t.type === "associer" ? tableau(t.gauche) : t.type === "classer" ? tableau(t.elements) : tableau(t.zones).map(function (z, k) { return z.nom || ("repère " + (k + 1)); });
        var vides = 0;
        total = sol.length;
        sol.forEach(function (s, k) {
          var v = entier(rep[k]);
          if (v === null) vides++;
          var ok = t.type === "classer" && Object.prototype.toString.call(s) === "[object Array]" ? s.indexOf(v) >= 0 : v === s;
          if (ok) bons++; else rates.push(t.type === "etiqueter" ? "n° " + (k + 1) : "« " + noms[k] + " »");
        });
        r.ok = bons === total;
        if (!r.ok) {
          var quoi = t.type === "associer" ? "association" : t.type === "classer" ? "élément" : "étiquette";
          r.message = vides === total ? "Tu n'as encore rien placé." :
            (detail ? "À revoir : " + liste(rates) + "." : (total - bons) + " " + quoi + (total - bons > 1 ? "s" : "") + " sur " + total + " " + (total - bons > 1 ? "sont" : "est") + " à revoir.") +
            (vides ? " (" + vides + " sans réponse)" : "");
        }
        break;
      }
      case "ordonner": {
        var ordre = tableau(t.ordre), choisi = tableau(reponse).map(entier);
        total = ordre.length;
        ordre.forEach(function (x, k) { if (choisi[k] === x) bons++; });
        r.ok = bons === total && choisi.length === total;
        if (!r.ok) {
          var premier = -1;
          for (var k = 0; k < total; k++) if (choisi[k] !== ordre[k]) { premier = k; break; }
          r.message = detail && premier >= 0 ? "L'ordre est juste jusqu'à l'étape " + premier + " ; la " + (premier + 1) + "e étape n'est pas la bonne." : (total - bons) + " étape(s) ne sont pas à leur place.";
        }
        partiel = !!t.partiel;
        break;
      }
      case "nombre": {
        var n = lireNombre(reponse);
        var tol = Number(t.tolerance) || 0;
        r.ok = isFinite(n) && Math.abs(n - Number(t.attendu)) <= tol + 1e-9;
        if (!r.ok) r.message = String(reponse == null ? "" : reponse).trim() === "" ? "Écris un nombre." : !isFinite(n) ? "« " + reponse + " » n'est pas un nombre (utilise la virgule pour les décimales, sans unité)." : "Ce n'est pas le bon résultat." + (detail && t.unite ? " La réponse s'exprime en " + t.unite + "." : "");
        break;
      }
      case "texte": {
        var tx = normaliser(reponse);
        r.ok = !!tx && tableau(t.acceptes).some(function (a) { return normaliser(a) === tx; });
        if (!r.ok) r.message = tx ? "Ce n'est pas la réponse attendue." : "Écris ta réponse.";
        break;
      }
      case "configurateur": case "explorateur": case "processus": {
        var verifs = tableau(t.verifs);
        total = verifs.length;
        var verifier = function (v, rep) {
          if (t.type === "configurateur") return verifierConfig(v, t, rep && typeof rep === "object" ? rep : {});
          if (t.type === "explorateur") return verifierExplorateur(v, nettoyerFichiers(rep));
          var fermes = tableau(rep && rep.fermes).map(String);
          return v.type === "ferme" ? fermes.indexOf(String(v.id)) >= 0 : v.type === "garde" ? fermes.indexOf(String(v.id)) < 0 : false;
        };
        // État de départ (rien choisi, dossiers d'origine, rien fermé) : les conditions déjà remplies au départ
        // (« ne ferme pas… », « reste dans le budget ») ne rapportent rien seules ; les enfreindre divise le score par deux.
        var depart = t.type === "explorateur" ? { fichiers: t.depart || {}, corbeille: [] } : t.type === "processus" ? { fermes: [] } : {};
        if (t.type === "explorateur" && !(reponse && reponse.fichiers)) reponse = depart; // rien envoyé = rien changé
        var actions = 0, actionsOk = 0, gardeRate = false;
        verifs.forEach(function (v) {
          var ok = verifier(v, reponse), dejaVrai = verifier(v, depart);
          if (ok) bons++; else rates.push(v.message || "Une condition n'est pas remplie.");
          if (dejaVrai) { if (!ok) gardeRate = true; } else { actions++; if (ok) actionsOk++; }
        });
        r.ok = bons === total;
        if (!r.ok) r.message = detail || rates.length === 1 ? rates[0] : rates[0] + " (et " + (rates.length - 1) + " autre(s) point(s) à revoir)";
        if (!r.ok && partiel) { // crédit partiel calculé ici
          r.score = actions ? arrondiDemi(r.points * actionsOk / actions * (gardeRate ? 0.5 : 1)) : 0;
          if (r.score >= r.points) r.score = r.points - 0.5;
          if (r.score < 0) r.score = 0;
          return r;
        }
        break;
      }
      case "frappe": {
        var f = mesurerFrappe(t.modele, reponse);
        var seuil = Number(t.precision) || 95;
        var vitOk = !t.vitesse || f.vitesse >= t.vitesse;
        r.ok = f.longueur > 0 && f.precision >= seuil && vitOk;
        r.mesure = { precision: f.precision, vitesse: f.vitesse, erreurs: f.erreurs };
        if (!r.ok) {
          if (!f.longueur) r.message = "Tu n'as encore rien tapé.";
          else if (f.precision < seuil) {
            r.message = "Précision : " + String(f.precision).replace(".", ",") + " % (il faut au moins " + seuil + " %), " + f.erreurs + " erreur(s)." +
              (detail && f.premiere >= 0 ? " Première différence après « " + f.modele.slice(Math.max(0, f.premiere - 12), f.premiere) + " »." : "");
          } else r.message = "C'est juste, mais trop lent : " + f.vitesse + " mots/min (objectif : " + t.vitesse + ").";
          r.score = f.longueur ? arrondiDemi(r.points * Math.max(0, (f.precision - 50) / (seuil - 50))) : 0;
          if (r.score >= r.points) r.score = r.points - 0.5;
          if (r.score < 0) r.score = 0;
          return r;
        }
        break;
      }
      case "raccourci": case "touche": {
        var donne2 = t.type === "raccourci" ? normaliserRaccourci(reponse) : String(reponse == null ? "" : reponse).trim();
        r.ok = !!donne2 && tableau(t.acceptes).some(function (a) { return t.type === "raccourci" ? normaliserRaccourci(a) === donne2 : String(a).toLowerCase() === donne2.toLowerCase(); });
        if (!r.ok) r.message = !donne2 ? (t.type === "raccourci" ? "Tu n'as encore appuyé sur aucune combinaison." : "Tu n'as encore choisi aucune touche.") : (t.type === "raccourci" ? "« " + donne2 + " » n'est pas le bon raccourci." : "Ce n'est pas la bonne touche.");
        partiel = false;
        break;
      }
      case "document": case "diaporama": {
        // Vérifs « garde » (ce qui ne doit PAS changer) : déjà vraies au départ, elles ne rapportent rien ;
        // les enfreindre coûte la moitié des points gagnés (comme les simulateurs).
        var estDiapo = t.type === "diaporama";
        var dv = tableau(t.verifs), docu = estDiapo ? nettoyerDiaporama(reponse) : nettoyerDocument(reponse), enfreint = 0;
        var vide = !reponse || !tableau(estDiapo ? reponse.diapos : reponse.blocs).length;
        dv.forEach(function (v) {
          var vrai = !vide && (estDiapo ? verifierDiaporama(v, docu) : verifierDocument(v, docu));
          if (v.garde) { if (!vrai) { enfreint++; rates.push(v.message || "Une consigne « ne pas modifier » n'est pas respectée."); } return; }
          total++;
          if (vrai) bons++; else rates.push(v.message || "Un point de la consigne n'est pas respecté.");
        });
        r.ok = total > 0 && bons === total && !enfreint;
        if (enfreint) bons = bons / 2;
        if (!r.ok) r.message = vide ? (estDiapo ? "La présentation est vide." : "Le document est vide.") : detail || rates.length === 1 ? rates[0] + (detail && rates.length > 1 ? " (et " + (rates.length - 1) + " autre(s) point(s) à revoir)" : "") : rates.length + " point(s) sur " + dv.length + " à revoir, dont : " + rates[0];
        break;
      }
      default:
        r.message = "Type d'activité inconnu.";
    }
    r.score = r.ok ? r.points : partiel && total ? arrondiDemi(r.points * bons / total) : 0;
    if (r.score >= r.points && !r.ok) r.score = r.points - 0.5;
    if (r.score < 0) r.score = 0;
    return r;
  }

  function gradeAll(taches, reponses, opts) {
    reponses = reponses && typeof reponses === "object" ? reponses : {};
    var details = tableau(taches).map(function (t) { return gradeTask(t, reponses[t.id], opts); });
    var score = 0, max = 0;
    details.forEach(function (d) { score += d.score; max += d.points; });
    return { score: Math.round(score * 100) / 100, max: max, details: details };
  }

  /** Énoncé sans les solutions (formatifs, sommatifs, défis de cartes). */
  function publique(t) {
    var p = {};
    Object.keys(t).forEach(function (k) { if (CHAMPS_SOLUTION.indexOf(k) < 0) p[k] = t[k]; });
    if (t.type === "qcm") p.multiple = tableau(t.bonnes).length > 1 || !!t.multiple;
    if (t.type === "configurateur" && t.verifs) p.budget = tableau(t.verifs).filter(function (v) { return v.type === "max" && v.attr === "prix"; }).map(function (v) { return v.valeur; })[0];
    return p;
  }

  /** Réponses propres (envoyées par le navigateur) : taille bornée, types attendus. */
  function nettoyerReponses(taches, reponses) {
    var propres = {};
    reponses = reponses && typeof reponses === "object" ? reponses : {};
    tableau(taches).forEach(function (t) {
      var v = reponses[t.id];
      if (v === undefined || v === null) return;
      if (t.type === "explorateur") propres[t.id] = nettoyerFichiers(v);
      else if (t.type === "processus") propres[t.id] = { fermes: tableau(v && v.fermes).slice(0, 50).map(function (x) { return String(x).slice(0, 40); }) };
      else if (t.type === "configurateur") {
        var c = {};
        tableau(t.categories).forEach(function (cat) { if (v && typeof v === "object" && v[cat.id] != null) c[cat.id] = String(v[cat.id]).slice(0, 40); });
        propres[t.id] = c;
      } else if (t.type === "nombre" || t.type === "texte" || t.type === "raccourci" || t.type === "touche") propres[t.id] = String(v).slice(0, 200);
      else if (t.type === "frappe") propres[t.id] = { texte: String(v && typeof v === "object" ? v.texte || "" : v).slice(0, 5000), duree: Math.max(0, Math.min(36000, Number(v && v.duree) || 0)) };
      else if (t.type === "document") propres[t.id] = nettoyerDocument(v);
      else if (t.type === "diaporama") propres[t.id] = nettoyerDiaporama(v);
      else propres[t.id] = tableau(v).slice(0, 60).map(entier);
    });
    return propres;
  }

  var COMPETENCES = { qcm: "Connaissances", associer: "Associer les notions", classer: "Classer", ordonner: "Étapes dans l'ordre", etiqueter: "Reconnaître sur un schéma", nombre: "Calculer et convertir", texte: "Vocabulaire", configurateur: "Choisir du matériel", explorateur: "Gérer fichiers et dossiers", processus: "Entretenir son ordinateur", frappe: "Taper juste", raccourci: "Raccourcis clavier", touche: "Connaître le clavier", document: "Mettre en forme un document", diaporama: "Créer une présentation" };
  function competence(t) { return t.competence || COMPETENCES[t.type] || "Autre"; }

  var TheorieEngine = {
    gradeTask: gradeTask,
    gradeAll: gradeAll,
    publique: publique,
    nettoyerReponses: nettoyerReponses,
    nettoyerFichiers: nettoyerFichiers,
    nettoyerDocument: nettoyerDocument,
    verifierDocument: verifierDocument,
    nettoyerDiaporama: nettoyerDiaporama,
    verifierDiaporama: verifierDiaporama,
    contraste: contraste,
    mesurerFrappe: mesurerFrappe,
    normaliserRaccourci: normaliserRaccourci,
    normaliser: normaliser,
    lireNombre: lireNombre,
    competence: competence,
    champsSolution: function () { return CHAMPS_SOLUTION.slice(); },
  };

  root.TheorieEngine = TheorieEngine;
  if (typeof module !== "undefined" && module.exports) module.exports = TheorieEngine;
})(typeof globalThis !== "undefined" ? globalThis : this);


// ===== TheorieEntrainements.gs =====
// TheorieEntrainements.gs — COPIE AUTOMATIQUE des entraînements publics (modules/materiel et modules/logiciels). Ne pas modifier : lancer node tools/sync-engine.js
var THEORIE_ENTRAINEMENTS = {
 "mat-01-e1": {
  "titre": "Entrée, traitement, sortie ou stockage ?",
  "module": "mat-01",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Entrée",
     "Traitement",
     "Sortie",
     "Stockage"
    ],
    "elements": [
     "Clavier",
     "Souris",
     "Micro",
     "Webcam",
     "Processeur",
     "Écran",
     "Imprimante",
     "Haut-parleurs",
     "Disque dur",
     "SSD",
     "Clé USB"
    ],
    "solution": [
     0,
     0,
     0,
     0,
     1,
     2,
     2,
     2,
     3,
     3,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Dans la mémoire vive",
     "Dans le stockage (disque dur ou SSD)",
     "Dans le processeur",
     "Dans l'écran"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "mat-01-e2": {
  "titre": "Les familles d'appareils",
  "module": "mat-01",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Serveur",
     "Ordinateur portable",
     "Smartphone",
     "Ordinateur embarqué",
     "Ordinateur fixe"
    ],
    "droite": [
     "allumé jour et nuit, il fournit des pages web ou des fichiers à d'autres ordinateurs",
     "écran, clavier et batterie dans un seul boîtier qui se replie",
     "tient dans la poche, écran tactile, se connecte au réseau mobile",
     "caché dans un objet : voiture, lave-linge, montre",
     "une tour et un écran séparés, posés sur un bureau"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Un processeur",
     "De la mémoire vive",
     "Un clavier physique",
     "Un stockage",
     "Une imprimante"
    ],
    "bonnes": [
     0,
     1,
     3
    ],
    "points": 1
   }
  ]
 },
 "mat-02-e1": {
  "titre": "L'escalier des unités",
  "module": "mat-02",
  "taches": [
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Mo",
     "bit",
     "To",
     "Ko",
     "octet",
     "Go"
    ],
    "ordre": [
     1,
     4,
     3,
     0,
     5,
     2
    ],
    "points": 1
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Une lettre de l'alphabet",
     "Une page de texte",
     "Une photo de téléphone",
     "Un film en haute définition",
     "Un disque dur externe"
    ],
    "droite": [
     "1 octet",
     "2 Ko",
     "3 Mo",
     "4 Go",
     "2 To"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "2",
     "8",
     "10",
     "1 000"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "mat-02-e2": {
  "titre": "Convertir les unités",
  "module": "mat-02",
  "taches": [
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 2000,
    "points": 1,
    "unite": "Mo"
   },
   {
    "id": "n2",
    "type": "nombre",
    "attendu": 3.5,
    "points": 1,
    "unite": "Mo"
   },
   {
    "id": "n3",
    "type": "nombre",
    "attendu": 500,
    "points": 1,
    "unite": "Go"
   },
   {
    "id": "n4",
    "type": "nombre",
    "attendu": 8,
    "points": 1,
    "unite": "films"
   },
   {
    "id": "n5",
    "type": "nombre",
    "attendu": 200,
    "points": 1,
    "unite": "photos"
   }
  ]
 },
 "mat-03-e1": {
  "titre": "Légender l'intérieur de la tour",
  "module": "mat-03",
  "taches": [
   {
    "id": "e1",
    "type": "etiqueter",
    "schema": "medias/boitier.svg",
    "zones": [
     {
      "id": "processeur",
      "x": 49.7,
      "y": 17.3
     },
     {
      "id": "ram",
      "x": 68.5,
      "y": 11.6
     },
     {
      "id": "gpu",
      "x": 36.6,
      "y": 51.6
     },
     {
      "id": "cartemere",
      "x": 80,
      "y": 71
     },
     {
      "id": "hdd",
      "x": 9.8,
      "y": 12.9
     },
     {
      "id": "ssd",
      "x": 11,
      "y": 38.2
     },
     {
      "id": "ventilateur",
      "x": 18.8,
      "y": 64.4
     },
     {
      "id": "alim",
      "x": 8.5,
      "y": 79.3
     }
    ],
    "etiquettes": [
     "Processeur",
     "Mémoire vive (RAM)",
     "Carte graphique",
     "Carte mère",
     "Disque dur (HDD)",
     "SSD",
     "Ventilateur",
     "Alimentation",
     "Clé USB"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     4,
     5,
     6,
     7
    ],
    "points": 3
   }
  ]
 },
 "mat-03-e2": {
  "titre": "Qui fait quoi ?",
  "module": "mat-03",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Processeur",
     "Mémoire vive",
     "SSD",
     "Carte mère",
     "Alimentation",
     "Carte graphique"
    ],
    "droite": [
     "exécute les instructions et fait les calculs",
     "garde temporairement les programmes ouverts et les documents en cours",
     "conserve les fichiers et le système, même éteint",
     "relie tous les composants entre eux",
     "fournit un courant adapté aux composants",
     "calcule les images envoyées à l'écran"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4,
     5
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Que l'écran est bien branché",
     "Que les ventilateurs ne sont pas bouchés par la poussière",
     "Qu'il y a assez de place sur le SSD",
     "Que le clavier fonctionne"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "mat-03-e3": {
  "titre": "Mémoire vive ou stockage ?",
  "module": "mat-03",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Mémoire vive (RAM)",
     "Stockage (disque dur, SSD)"
    ],
    "elements": [
     "S'efface quand on éteint",
     "Garde les fichiers pendant des années",
     "Plus elle est grande, plus on peut ouvrir de programmes en même temps",
     "C'est là qu'est installé le système d'exploitation",
     "Contient les programmes en cours d'utilisation",
     "Capacité courante : de 512 Go à 2 To",
     "Très rapide mais temporaire",
     "On y enregistre ses photos"
    ],
    "solution": [
     0,
     1,
     0,
     1,
     0,
     1,
     0,
     1
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Le disque dur (HDD)",
     "Le SSD"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Parce que le SSD lit les données beaucoup plus vite",
     "Parce que le SSD a plus de mémoire vive",
     "Parce que le SSD a un meilleur processeur",
     "Parce que le SSD consomme plus"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "mat-04-e1": {
  "titre": "Entrée, sortie ou les deux ?",
  "module": "mat-04",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Entrée",
     "Sortie",
     "Entrée-sortie"
    ],
    "elements": [
     "Clavier",
     "Webcam",
     "Scanner",
     "Manette de jeu",
     "Écran",
     "Imprimante",
     "Vidéoprojecteur",
     "Haut-parleurs",
     "Clé USB",
     "Écran tactile",
     "Disque dur externe",
     "Casque-micro"
    ],
    "solution": [
     0,
     0,
     0,
     0,
     1,
     1,
     1,
     1,
     2,
     2,
     2,
     2
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "d'entrée",
     "de sortie",
     "d'entrée-sortie"
    ],
    "bonnes": [
     2
    ],
    "points": 1
   }
  ]
 },
 "mat-04-e2": {
  "titre": "Légender les prises",
  "module": "mat-04",
  "taches": [
   {
    "id": "e1",
    "type": "etiqueter",
    "schema": "medias/connecteurs.svg",
    "zones": [
     {
      "id": "usba",
      "x": 11,
      "y": 24
     },
     {
      "id": "usbc",
      "x": 31,
      "y": 24
     },
     {
      "id": "hdmi",
      "x": 46,
      "y": 24
     },
     {
      "id": "rj45",
      "x": 64.8,
      "y": 24
     },
     {
      "id": "jack",
      "x": 81,
      "y": 24
     },
     {
      "id": "alim",
      "x": 11,
      "y": 62
     }
    ],
    "etiquettes": [
     "USB (type A)",
     "USB-C",
     "HDMI",
     "Réseau (RJ45)",
     "Jack audio",
     "Alimentation",
     "Bluetooth"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     4,
     5
    ],
    "points": 3
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Réseau (RJ45)",
     "HDMI",
     "Jack audio",
     "Alimentation"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Éteindre l'écran",
     "L'éjecter depuis l'ordinateur",
     "Débrancher la souris",
     "Rien, on peut la retirer n'importe quand"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "mat-05-e1": {
  "titre": "Décoder une fiche technique",
  "module": "mat-05",
  "taches": [
   {
    "id": "n1",
    "type": "nombre",
    "attendu": 16,
    "points": 1,
    "unite": "Go"
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Un SSD",
     "Un disque dur (HDD)",
     "Une clé USB",
     "De la mémoire vive"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Il n'a pas de carte graphique",
     "Son stockage est plus lent (disque dur et pas SSD)",
     "Il n'a pas de prise HDMI",
     "Il a moins de mémoire vive"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q3",
    "type": "qcm",
    "choix": [
     "Jouer à des jeux récents (il a une carte graphique dédiée)",
     "Le transporter tous les jours à l'école",
     "Se connecter en Wi-Fi au fond du jardin"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "mat-05-e2": {
  "titre": "Configurer le PC de Léa",
  "module": "mat-05",
  "taches": [
   {
    "id": "k1",
    "type": "configurateur",
    "categories": [
     {
      "id": "cpu",
      "nom": "Processeur",
      "options": [
       {
        "id": "cpu4",
        "nom": "4 cœurs, 3,0 GHz",
        "prix": 120,
        "coeurs": 4
       },
       {
        "id": "cpu8",
        "nom": "8 cœurs, 4,2 GHz",
        "prix": 260,
        "coeurs": 8
       },
       {
        "id": "cpu16",
        "nom": "16 cœurs, 5,0 GHz",
        "prix": 520,
        "coeurs": 16
       }
      ]
     },
     {
      "id": "ram",
      "nom": "Mémoire vive",
      "options": [
       {
        "id": "ram8",
        "nom": "8 Go",
        "prix": 40,
        "go": 8
       },
       {
        "id": "ram16",
        "nom": "16 Go",
        "prix": 70,
        "go": 16
       },
       {
        "id": "ram32",
        "nom": "32 Go",
        "prix": 130,
        "go": 32
       }
      ]
     },
     {
      "id": "stockage",
      "nom": "Stockage",
      "options": [
       {
        "id": "hdd2",
        "nom": "Disque dur 2 To",
        "prix": 60,
        "type": "HDD",
        "go": 2000
       },
       {
        "id": "ssd512",
        "nom": "SSD 512 Go",
        "prix": 55,
        "type": "SSD",
        "go": 512
       },
       {
        "id": "ssd1",
        "nom": "SSD 1 To",
        "prix": 90,
        "type": "SSD",
        "go": 1000
       }
      ]
     },
     {
      "id": "gpu",
      "nom": "Carte graphique",
      "options": [
       {
        "id": "gpu0",
        "nom": "Intégrée au processeur",
        "prix": 0,
        "dediee": "non"
       },
       {
        "id": "gpu1",
        "nom": "Dédiée, milieu de gamme",
        "prix": 320,
        "dediee": "oui"
       },
       {
        "id": "gpu2",
        "nom": "Dédiée, haut de gamme",
        "prix": 750,
        "dediee": "oui"
       }
      ]
     },
     {
      "id": "boitier",
      "nom": "Boîtier et alimentation",
      "options": [
       {
        "id": "boit1",
        "nom": "Boîtier simple + alimentation 450 W",
        "prix": 90
       },
       {
        "id": "boit2",
        "nom": "Boîtier ventilé + alimentation 650 W",
        "prix": 140
       }
      ]
     }
    ],
    "points": 4,
    "budget": 950,
    "verifs": [
     {
      "type": "complet",
      "message": "Il manque un choix dans une catégorie."
     },
     {
      "type": "egal",
      "categorie": "gpu",
      "attr": "dediee",
      "valeur": "oui",
      "message": "Pour les jeux récents, Léa a besoin d'une carte graphique dédiée."
     },
     {
      "type": "min",
      "categorie": "ram",
      "attr": "go",
      "valeur": 16,
      "message": "Léa veut au moins 16 Go de mémoire vive."
     },
     {
      "type": "egal",
      "categorie": "stockage",
      "attr": "type",
      "valeur": "SSD",
      "message": "Le stockage doit être un SSD (démarrage rapide)."
     },
     {
      "type": "max",
      "attr": "prix",
      "valeur": 950,
      "message": "Le total dépasse le budget de 950 €."
     }
    ]
   }
  ]
 },
 "log-01-e1": {
  "titre": "Matériel ou logiciel ?",
  "module": "log-01",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Matériel",
     "Logiciel"
    ],
    "elements": [
     "Processeur",
     "Clavier",
     "Clé USB",
     "Barrette de mémoire vive",
     "Système d'exploitation",
     "Navigateur web",
     "Jeu vidéo",
     "Pilote d'imprimante",
     "Antivirus"
    ],
    "solution": [
     0,
     0,
     0,
     0,
     1,
     1,
     1,
     1,
     1
    ],
    "points": 2
   },
   {
    "id": "c2",
    "type": "classer",
    "categories": [
     "Système d'exploitation",
     "Application"
    ],
    "elements": [
     "Le programme qui affiche le bureau et gère les fichiers",
     "Le programme qui partage la mémoire entre les logiciels ouverts",
     "Un traitement de texte",
     "Un logiciel de retouche photo",
     "Un jeu de course"
    ],
    "solution": [
     0,
     0,
     1,
     1,
     1
    ],
    "points": 2
   }
  ]
 },
 "log-01-e2": {
  "titre": "Le rôle du système et le démarrage",
  "module": "log-01",
  "taches": [
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Gérer les fichiers",
     "Piloter les périphériques",
     "Écrire tes exposés à ta place",
     "Partager la mémoire vive entre les programmes",
     "Fabriquer le processeur"
    ],
    "bonnes": [
     0,
     1,
     3
    ],
    "points": 1
   },
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Le système est copié du stockage vers la mémoire vive",
     "Le courant arrive dans les composants",
     "Le bureau apparaît",
     "Le micrologiciel vérifie le matériel",
     "L'écran de connexion s'affiche"
    ],
    "ordre": [
     1,
     3,
     0,
     4,
     2
    ],
    "points": 2
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Un pilote",
     "Un processeur",
     "Un navigateur",
     "Une barrette"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q3",
    "type": "qcm",
    "choix": [
     "Débrancher la prise",
     "Appuyer longtemps sur le bouton",
     "Passer par le menu du système : Arrêter"
    ],
    "bonnes": [
     2
    ],
    "points": 1
   }
  ]
 },
 "log-02-e1": {
  "titre": "Reconnaître les systèmes",
  "module": "log-02",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Ordinateurs",
     "Smartphones et tablettes"
    ],
    "elements": [
     "Windows",
     "macOS",
     "ChromeOS",
     "Android",
     "iOS"
    ],
    "solution": [
     0,
     0,
     0,
     1,
     1
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Linux",
     "iOS",
     "Android",
     "Aucun : les serveurs n'ont pas de système"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Il est vendu sans boîte",
     "Son code est public : on peut l'étudier, le modifier et le partager",
     "Il fonctionne sans électricité",
     "Il n'a pas d'interface graphique"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q3",
    "type": "qcm",
    "choix": [
     "Oui, toujours",
     "Non : une application est faite pour un système précis"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "log-02-e2": {
  "titre": "Graphique ou ligne de commande ?",
  "module": "log-02",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Interface graphique",
     "Ligne de commande"
    ],
    "elements": [
     "Icônes",
     "Fenêtres qu'on réduit ou agrandit",
     "Pointeur de la souris",
     "Invite qui attend une commande",
     "Commande tapée au clavier",
     "Réponse en texte seulement"
    ],
    "solution": [
     0,
     0,
     0,
     1,
     1,
     1
    ],
    "points": 2
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Bureau",
     "Barre des tâches",
     "Menu de démarrage",
     "Fenêtre"
    ],
    "droite": [
     "le fond d'écran avec des raccourcis, affiché après la connexion",
     "la bande qui montre les programmes ouverts et l'heure",
     "la liste pour lancer les programmes installés",
     "le cadre dans lequel une application s'affiche"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Elle est plus jolie",
     "Elle permet de répéter vite une tâche ou de gérer un serveur à distance",
     "Il n'y a rien à retenir"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "log-02-e3": {
  "titre": "L'histoire des systèmes",
  "module": "log-02",
  "taches": [
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Android",
     "MS-DOS",
     "Windows 95",
     "Unix",
     "Windows 11",
     "Macintosh"
    ],
    "ordre": [
     3,
     1,
     5,
     2,
     0,
     4
    ],
    "points": 2
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Windows 95",
     "Linux",
     "Macintosh (1984)",
     "Android",
     "Windows 11"
    ],
    "droite": [
     "le bouton Démarrer et la barre des tâches",
     "un système libre, partagé gratuitement",
     "la souris, les icônes et les fenêtres",
     "le système de la plupart des smartphones",
     "la barre des tâches centrée"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Un étudiant finlandais, Linus Torvalds",
     "Une grande entreprise américaine",
     "Le fabricant des premiers smartphones",
     "Personne : il s'est écrit tout seul"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "macOS",
     "Windows 11",
     "Linux avec GNOME"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q3",
    "type": "qcm",
    "choix": [
     "Ses failles de sécurité ne sont plus corrigées",
     "Il devient plus rapide",
     "Il efface les fichiers",
     "Il ne s'allume plus"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "log-03-e1": {
  "titre": "Ranger le dossier Documents",
  "module": "log-03",
  "taches": [
   {
    "id": "x1",
    "type": "explorateur",
    "depart": {
     "Bureau/": "",
     "Documents/": "",
     "Documents/photosynthese.odt": "La photosynthèse",
     "Documents/IMG_2041.jpg": "@3,1 Mo",
     "Documents/copie de copie.txt": "brouillon inutile",
     "Documents/respiration.odt": "La respiration",
     "Images/": "",
     "Musique/": "",
     "Téléchargements/": ""
    },
    "points": 4,
    "verifs": [
     {
      "type": "existe",
      "chemin": "Documents/Sciences/",
      "message": "Le dossier Sciences n'existe pas dans Documents."
     },
     {
      "type": "existe",
      "chemin": "Documents/Sciences/photosynthese.odt",
      "message": "photosynthese.odt n'est pas dans Sciences."
     },
     {
      "type": "existe",
      "chemin": "Documents/Sciences/respiration.odt",
      "message": "respiration.odt n'est pas dans Sciences."
     },
     {
      "type": "existe",
      "chemin": "Documents/volcan.jpg",
      "message": "La photo volcan.jpg n'est pas dans Documents."
     },
     {
      "type": "absent",
      "chemin": "Documents/IMG_2041.jpg",
      "message": "IMG_2041.jpg porte encore son ancien nom."
     },
     {
      "type": "corbeille",
      "nom": "copie de copie.txt",
      "message": "copie de copie.txt n'est pas dans la corbeille."
     }
    ]
   }
  ]
 },
 "log-03-e2": {
  "titre": "Extensions et chemins",
  "module": "log-03",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     ".jpg",
     ".mp3",
     ".mp4",
     ".odt",
     ".exe",
     ".pdf"
    ],
    "droite": [
     "image",
     "musique, son",
     "vidéo",
     "document de traitement de texte",
     "programme",
     "document à lire ou imprimer tel quel"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4,
     5
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Une image",
     "Un programme, peut-être dangereux",
     "Un dossier"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Utilisateurs",
     "Noah",
     "Documents",
     "Sciences"
    ],
    "bonnes": [
     3
    ],
    "points": 1
   },
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Documents",
     "Utilisateurs",
     "exposé.odt",
     "C:",
     "Noah"
    ],
    "ordre": [
     3,
     1,
     4,
     0,
     2
    ],
    "points": 1
   },
   {
    "id": "q3",
    "type": "qcm",
    "choix": [
     "Elle devient une vidéo",
     "Le fichier ne change pas, mais il risque de ne plus s'ouvrir correctement",
     "Elle est supprimée"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "log-04-e1": {
  "titre": "Les catégories de logiciels",
  "module": "log-04",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Bureautique",
     "Multimédia",
     "Sécurité",
     "Communication"
    ],
    "elements": [
     "Tableur « Calculo »",
     "Traitement de texte « Plume »",
     "Lecteur vidéo « CinéBox »",
     "Retouche photo « Pixelia »",
     "Antivirus « Bouclier »",
     "Gestionnaire de mots de passe « Coffre »",
     "Messagerie « Hibou »",
     "Appels vidéo « Visio+ »"
    ],
    "solution": [
     0,
     0,
     1,
     1,
     2,
     2,
     3,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Un lien reçu d'un inconnu",
     "Le site officiel de l'éditeur ou le magasin d'applications du système",
     "Un site qui propose la version payante gratuitement"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Oui",
     "Non : il faut le désinstaller par les paramètres du système"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "log-04-e2": {
  "titre": "Licences et installation",
  "module": "log-04",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Libre",
     "Gratuit (gratuiciel)",
     "Payant",
     "Essai"
    ],
    "droite": [
     "code public : on peut l'étudier, le modifier et le partager",
     "gratuit, mais code secret et non modifiable",
     "il faut acheter une licence ou un abonnement",
     "gratuit pendant un temps limité, puis payant"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Lire et accepter la licence",
     "Attendre la fin de la copie des fichiers",
     "Télécharger depuis une source sûre",
     "Décocher les programmes en plus",
     "Lancer le programme d'installation"
    ],
    "ordre": [
     2,
     4,
     0,
     3,
     1
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "À ralentir l'ordinateur",
     "À corriger des erreurs et des failles de sécurité",
     "À changer le fond d'écran"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "log-05-e1": {
  "titre": "Le jeu bloqué",
  "module": "log-05",
  "taches": [
   {
    "id": "p1",
    "type": "processus",
    "points": 3,
    "processus": [
     {
      "id": "noyau",
      "nom": "Noyau du système",
      "systeme": true,
      "cpu": 1.1,
      "memoire": 300
     },
     {
      "id": "impression",
      "nom": "Service d'impression",
      "systeme": true,
      "cpu": 0.2,
      "memoire": 40
     },
     {
      "id": "fenetres",
      "nom": "Gestionnaire de fenêtres",
      "systeme": true,
      "cpu": 0.9,
      "memoire": 170
     },
     {
      "id": "traitement",
      "nom": "Traitement de texte",
      "icone": "📝",
      "cpu": 0.6,
      "memoire": 260
     },
     {
      "id": "jeu",
      "nom": "Galaxie 3",
      "icone": "🎮",
      "cpu": 97,
      "memoire": 3400,
      "etat": "Ne répond pas",
      "bloque": true
     },
     {
      "id": "messagerie",
      "nom": "Messagerie",
      "icone": "💬",
      "cpu": 0.4,
      "memoire": 210
     }
    ],
    "verifs": [
     {
      "type": "ferme",
      "id": "jeu",
      "message": "Le jeu bloqué tourne toujours."
     },
     {
      "type": "garde",
      "id": "traitement",
      "message": "Tu as fermé le traitement de texte : ton travail non enregistré est perdu !"
     },
     {
      "type": "garde",
      "id": "messagerie",
      "message": "La messagerie fonctionnait : il ne fallait pas la fermer."
     },
     {
      "type": "garde",
      "id": "noyau",
      "message": "Tu as arrêté un processus du système !"
     },
     {
      "type": "garde",
      "id": "impression",
      "message": "Tu as arrêté un processus du système !"
     },
     {
      "type": "garde",
      "id": "fenetres",
      "message": "Tu as arrêté un processus du système !"
     }
    ]
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Ctrl+C",
     "Ctrl+Maj+Échap",
     "Alt+F4",
     "F2"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "log-05-e2": {
  "titre": "Les bons réflexes",
  "module": "log-05",
  "taches": [
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Solide",
     "Faible"
    ],
    "elements": [
     "123456",
     "lucas2011",
     "motdepasse",
     "Girafe!Bleue-Danse7Fois",
     "Ma-Tante#Mange42Pommes",
     "azerty"
    ],
    "solution": [
     1,
     1,
     1,
     0,
     0,
     1
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Je l'ouvre pour voir",
     "Je ne l'ouvre pas et je préviens un adulte ou le service informatique",
     "Je la transfère à mes amis"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Une seule copie sur le même ordinateur",
     "Trois copies, sur deux supports différents, dont une hors de la maison",
     "Aucune : les ordinateurs ne tombent jamais en panne"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Antivirus",
     "Pare-feu",
     "Mise à jour",
     "Double authentification"
    ],
    "droite": [
     "détecte et bloque les logiciels malveillants",
     "filtre ce qui entre et sort par le réseau",
     "bouche les failles de sécurité",
     "demande un code en plus du mot de passe"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   }
  ]
 },
 "cla-01-e1": {
  "titre": "Trouve la touche",
  "module": "cla-01",
  "taches": [
   {
    "id": "t1",
    "type": "touche",
    "acceptes": [
     "Enter",
     "NumpadEnter"
    ],
    "points": 1
   },
   {
    "id": "t2",
    "type": "touche",
    "acceptes": [
     "Backspace"
    ],
    "points": 1
   },
   {
    "id": "t3",
    "type": "touche",
    "acceptes": [
     "Delete"
    ],
    "points": 1
   },
   {
    "id": "t4",
    "type": "touche",
    "acceptes": [
     "CapsLock"
    ],
    "points": 1
   },
   {
    "id": "t5",
    "type": "touche",
    "acceptes": [
     "Escape"
    ],
    "points": 1
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Les touches de fonction",
     "Le pavé numérique",
     "Les touches de déplacement"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "cla-01-e2": {
  "titre": "À quoi sert cette touche ?",
  "module": "cla-01",
  "taches": [
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Tab",
     "Échap",
     "Suppr",
     "Retour arrière",
     "Entrée"
    ],
    "droite": [
     "Passer au champ suivant d'un formulaire",
     "Fermer un menu ou annuler",
     "Effacer à droite du curseur",
     "Effacer à gauche du curseur",
     "Valider ou changer de paragraphe"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 2
   },
   {
    "id": "c1",
    "type": "classer",
    "categories": [
     "Lettres et signes",
     "Fonction",
     "Contrôle",
     "Déplacement",
     "Pavé numérique"
    ],
    "elements": [
     "W",
     "F5",
     "Ctrl",
     "Flèche gauche",
     "Verr Num",
     "Alt Gr",
     "Fin",
     "ù"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     4,
     2,
     3,
     0
    ],
    "points": 2
   },
   {
    "id": "t1",
    "type": "touche",
    "acceptes": [
     "AltRight"
    ],
    "points": 1
   },
   {
    "id": "t2",
    "type": "touche",
    "acceptes": [
     "Comma"
    ],
    "points": 1
   }
  ]
 },
 "cla-02-e1": {
  "titre": "La rangée de repos",
  "module": "cla-02",
  "taches": [
   {
    "id": "f1",
    "type": "frappe",
    "modele": "ff jj ff jj dd kk dd kk fd jk fd jk",
    "precision": 90,
    "points": 2
   },
   {
    "id": "f2",
    "type": "frappe",
    "modele": "qsdf jklm qsdf jklm sdf lkj qsd mlk",
    "precision": 90,
    "points": 2
   },
   {
    "id": "f3",
    "type": "frappe",
    "modele": "fgf jhj fgf jhj gh hg ghj fgh",
    "precision": 90,
    "points": 2
   }
  ]
 },
 "cla-02-e2": {
  "titre": "La rangée du haut",
  "module": "cla-02",
  "taches": [
   {
    "id": "f1",
    "type": "frappe",
    "modele": "qaq szs ded frf juj kik lol mpm",
    "precision": 90,
    "points": 2
   },
   {
    "id": "f2",
    "type": "frappe",
    "modele": "le sel du lac, la mer de sable, le roi a ri",
    "precision": 92,
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "L'index gauche",
     "Le majeur gauche",
     "L'annulaire droit"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "cla-02-e3": {
  "titre": "Tout l'alphabet",
  "module": "cla-02",
  "taches": [
   {
    "id": "f1",
    "type": "frappe",
    "modele": "fvf jnj dcd sxs qwq fbf jnj",
    "precision": 90,
    "points": 2
   },
   {
    "id": "f2",
    "type": "frappe",
    "modele": "voix ambigue d un coeur qui au zephyr prefere les jattes de kiwis",
    "precision": 92,
    "points": 2
   }
  ]
 },
 "cla-03-e1": {
  "titre": "Où sont les signes ?",
  "module": "cla-03",
  "taches": [
   {
    "id": "t1",
    "type": "touche",
    "acceptes": [
     "Digit2"
    ],
    "points": 1
   },
   {
    "id": "t2",
    "type": "touche",
    "acceptes": [
     "KeyE"
    ],
    "points": 1
   },
   {
    "id": "t3",
    "type": "touche",
    "acceptes": [
     "KeyM"
    ],
    "points": 1
   },
   {
    "id": "t4",
    "type": "touche",
    "acceptes": [
     "Equal"
    ],
    "points": 1
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Alt Gr + e",
     "^ puis e",
     "Maj + e"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Que Verr. Maj n'est pas allumé",
     "Que la souris est branchée",
     "Que l'écran est allumé"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "cla-03-e2": {
  "titre": "Phrases avec majuscules et chiffres",
  "module": "cla-03",
  "taches": [
   {
    "id": "f1",
    "type": "frappe",
    "modele": "Léa et Théo vont à Liège en été.",
    "precision": 92,
    "points": 2
   },
   {
    "id": "f2",
    "type": "frappe",
    "modele": "Le cours commence à 8h25 ; il dure 50 minutes.",
    "precision": 92,
    "points": 2
   },
   {
    "id": "f3",
    "type": "frappe",
    "modele": "Envoie ton devoir à secretariat@ecole.be avant le 15/03 !",
    "precision": 92,
    "points": 2
   }
  ]
 },
 "cla-04-e1": {
  "titre": "Les raccourcis de base",
  "module": "cla-04",
  "taches": [
   {
    "id": "r1",
    "type": "raccourci",
    "acceptes": [
     "Ctrl+C"
    ],
    "points": 1
   },
   {
    "id": "r2",
    "type": "raccourci",
    "acceptes": [
     "Ctrl+V"
    ],
    "points": 1
   },
   {
    "id": "r3",
    "type": "raccourci",
    "acceptes": [
     "Ctrl+Z"
    ],
    "points": 1
   },
   {
    "id": "r4",
    "type": "raccourci",
    "acceptes": [
     "Ctrl+A"
    ],
    "points": 1
   },
   {
    "id": "r5",
    "type": "raccourci",
    "acceptes": [
     "Ctrl+S"
    ],
    "points": 1
   }
  ]
 },
 "cla-04-e2": {
  "titre": "Raccourcis des fenêtres et du texte",
  "module": "cla-04",
  "taches": [
   {
    "id": "r1",
    "type": "raccourci",
    "acceptes": [
     "Alt+Tab"
    ],
    "points": 1
   },
   {
    "id": "r2",
    "type": "raccourci",
    "acceptes": [
     "Système+L"
    ],
    "points": 1
   },
   {
    "id": "r3",
    "type": "raccourci",
    "acceptes": [
     "Ctrl+F"
    ],
    "points": 1
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Ctrl+X",
     "Ctrl+P",
     "F2",
     "Alt+F4",
     "Ctrl+Y"
    ],
    "droite": [
     "Couper",
     "Imprimer",
     "Renommer un fichier",
     "Fermer la fenêtre",
     "Rétablir"
    ],
    "paires": [
     0,
     1,
     2,
     3,
     4
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Ctrl+Maj+→",
     "Alt+→",
     "Fin"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "cla-05-e1": {
  "titre": "Défi : 15 mots par minute",
  "module": "cla-05",
  "taches": [
   {
    "id": "f1",
    "type": "frappe",
    "modele": "Le vaisseau quitte la station et file vers la Lune.",
    "precision": 92,
    "points": 2,
    "vitesse": 15
   }
  ]
 },
 "cla-05-e2": {
  "titre": "Un vrai paragraphe",
  "module": "cla-05",
  "taches": [
   {
    "id": "f1",
    "type": "frappe",
    "modele": "Dans notre école, chaque élève apprend à taper avec ses dix doigts. Au début, on va lentement ; ensuite, la vitesse arrive toute seule. Le plus important, c'est de regarder l'écran et pas le clavier.",
    "precision": 95,
    "points": 3
   }
  ]
 },
 "txt-01-e1": {
  "titre": "Les parties de l'écran",
  "module": "txt-01",
  "taches": [
   {
    "id": "e1",
    "type": "etiqueter",
    "schema": "medias/interface.svg",
    "zones": [
     {
      "id": "titre",
      "x": 70,
      "y": 3
     },
     {
      "id": "onglets",
      "x": 31,
      "y": 8.6
     },
     {
      "id": "ruban",
      "x": 63,
      "y": 16
     },
     {
      "id": "regle",
      "x": 50,
      "y": 26.5
     },
     {
      "id": "page",
      "x": 60,
      "y": 72
     },
     {
      "id": "etat",
      "x": 20,
      "y": 97.6
     },
     {
      "id": "zoom",
      "x": 90,
      "y": 97.6
     }
    ],
    "etiquettes": [
     "Barre de titre",
     "Onglets",
     "Ruban",
     "Règle",
     "Page",
     "Barre d'état",
     "Zoom",
     "Barre des tâches"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     4,
     5,
     6
    ],
    "points": 3
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "À la fin de chaque ligne",
     "Seulement pour commencer un nouveau paragraphe",
     "Jamais"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Le document est important",
     "Il y a des changements pas encore enregistrés",
     "Le document est en PDF"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "txt-01-e2": {
  "titre": "Taper et corriger un texte",
  "module": "txt-01",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Bonjoure la classe !</p>",
    "verifs": [
     {
      "type": "absent",
      "message": "Il reste la faute « Bonjoure ».",
      "texte": "Bonjoure"
     },
     {
      "type": "contient",
      "message": "Le mot « Bonjour » doit rester au début.",
      "texte": "Bonjour la classe"
     },
     {
      "type": "contient",
      "message": "Il manque « Chère Madame, ».",
      "texte": "Chère Madame,"
     },
     {
      "type": "contient",
      "message": "Il manque la phrase sur l'absence de jeudi.",
      "texte": "Je serai absent jeudi pour un rendez-vous chez le dentiste."
     },
     {
      "type": "contient",
      "message": "Il manque « Merci de votre compréhension. ».",
      "texte": "Merci de votre compréhension."
     },
     {
      "type": "ordre",
      "message": "« Chère Madame, » doit venir avant la phrase sur l'absence.",
      "premier": "Chère Madame",
      "second": "Je serai absent"
     }
    ],
    "points": 6
   }
  ]
 },
 "txt-02-e1": {
  "titre": "Gras, italique, souligné",
  "module": "txt-02",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>La fusée décolle demain matin. Ne sois pas en retard et prends ton casque.</p>",
    "verifs": [
     {
      "type": "format",
      "message": "« fusée » n'est pas en gras.",
      "texte": "fusée",
      "prop": "g",
      "valeur": true
     },
     {
      "type": "format",
      "message": "« demain matin » n'est pas souligné en entier.",
      "texte": "demain matin",
      "prop": "s",
      "valeur": true
     },
     {
      "type": "format",
      "message": "« casque » n'est pas en italique.",
      "texte": "casque",
      "prop": "i",
      "valeur": true
     }
    ],
    "points": 3
   },
   {
    "id": "d2",
    "type": "document",
    "depart": "<p>Consignes de sécurité</p><p>On ne court pas dans le couloir.</p>",
    "verifs": [
     {
      "type": "format",
      "message": "Le premier paragraphe n'est pas entièrement en gras.",
      "texte": "Consignes de sécurité",
      "prop": "g",
      "valeur": true
     },
     {
      "type": "format",
      "message": "Le deuxième paragraphe ne doit pas être en gras.",
      "texte": "On ne court pas",
      "prop": "g",
      "valeur": false,
      "garde": true
     }
    ],
    "points": 2
   }
  ]
 },
 "txt-02-e2": {
  "titre": "Police, taille et couleurs",
  "module": "txt-02",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Club d'astronomie</p><p>Rendez-vous au local 12 mercredi après les cours.</p>",
    "verifs": [
     {
      "type": "format",
      "message": "Le titre n'est pas en police « Affiche ».",
      "texte": "Club d'astronomie",
      "prop": "p",
      "valeur": "Affiche"
     },
     {
      "type": "format",
      "message": "Le titre n'est pas en taille 28.",
      "texte": "Club d'astronomie",
      "prop": "z",
      "valeur": 28
     },
     {
      "type": "format",
      "message": "Le titre n'est pas en Rouge foncé (nuancier de la couleur de police).",
      "texte": "Club d'astronomie",
      "prop": "c",
      "valeur": "#c00000"
     },
     {
      "type": "format",
      "message": "« mercredi » n'est pas surligné en jaune.",
      "texte": "mercredi",
      "prop": "f",
      "valeur": "#ffff00"
     }
    ],
    "points": 4
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Helvète",
     "Romaine",
     "Moderne"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "txt-03-e1": {
  "titre": "Aligner les paragraphes",
  "module": "txt-03",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Arlon, le 14 décembre</p><p>Invitation</p><p>Chers parents, nous avons le plaisir de vous inviter au marché de Noël de l'école, le vendredi 19 décembre à partir de 17 heures. Les élèves de 3e y vendront les objets qu'ils ont fabriqués pendant le cours d'éducation plastique, au profit de leur voyage de fin d'année.</p><p>La direction</p>",
    "verifs": [
     {
      "type": "paragraphe",
      "message": "La date n'est pas alignée à droite.",
      "texte": "Arlon, le 14 décembre",
      "prop": "al",
      "valeur": "droite"
     },
     {
      "type": "paragraphe",
      "message": "Le titre « Invitation » n'est pas centré.",
      "texte": "Invitation",
      "prop": "al",
      "valeur": "centre"
     },
     {
      "type": "paragraphe",
      "message": "Le texte n'est pas justifié.",
      "texte": "Chers parents",
      "prop": "al",
      "valeur": "justifie"
     },
     {
      "type": "paragraphe",
      "message": "La signature n'est pas alignée à droite.",
      "texte": "La direction",
      "prop": "al",
      "valeur": "droite"
     }
    ],
    "points": 4
   }
  ]
 },
 "txt-03-e2": {
  "titre": "Listes et interligne",
  "module": "txt-03",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Cette semaine, nous construisons une maquette du système solaire. Chaque groupe apporte son matériel et suit les étapes ci-dessous.</p><p>Matériel :</p><p>des boules de polystyrène</p><p>de la peinture</p><p>des pics en bois</p><p>Étapes :</p><p>Peindre les planètes</p><p>Laisser sécher</p><p>Fixer les planètes sur le support</p>",
    "verifs": [
     {
      "type": "paragraphe",
      "message": "« des boules de polystyrène » n'est pas dans une liste à puces.",
      "texte": "des boules de polystyrène",
      "prop": "liste",
      "valeur": "puces"
     },
     {
      "type": "paragraphe",
      "message": "« de la peinture » n'est pas dans la liste à puces.",
      "texte": "de la peinture",
      "prop": "liste",
      "valeur": "puces"
     },
     {
      "type": "paragraphe",
      "message": "« des pics en bois » n'est pas dans la liste à puces.",
      "texte": "des pics en bois",
      "prop": "liste",
      "valeur": "puces"
     },
     {
      "type": "paragraphe",
      "message": "« Peindre les planètes » n'est pas dans une liste numérotée.",
      "texte": "Peindre les planètes",
      "prop": "liste",
      "valeur": "numeros"
     },
     {
      "type": "paragraphe",
      "message": "« Laisser sécher » n'est pas numéroté.",
      "texte": "Laisser sécher",
      "prop": "liste",
      "valeur": "numeros"
     },
     {
      "type": "paragraphe",
      "message": "« Fixer les planètes » n'est pas numéroté.",
      "texte": "Fixer les planètes",
      "prop": "liste",
      "valeur": "numeros"
     },
     {
      "type": "paragraphe",
      "message": "Le paragraphe d'introduction n'est pas en interligne 1,5.",
      "texte": "Cette semaine",
      "prop": "il",
      "valeur": 1.5
     }
    ],
    "points": 7
   }
  ]
 },
 "txt-04-e1": {
  "titre": "Structurer avec les titres",
  "module": "txt-04",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Les volcans</p><p>Comment naît un volcan ?</p><p>Sous la croûte terrestre, la roche fondue (le magma) remonte par des fissures et sort à la surface.</p><p>Les volcans célèbres</p><p>Le Vésuve, en Italie, a enseveli la ville de Pompéi en l'an 79.</p>",
    "verifs": [
     {
      "type": "paragraphe",
      "message": "« Les volcans » n'a pas le style Titre 1.",
      "texte": "Les volcans",
      "prop": "t",
      "valeur": "h1"
     },
     {
      "type": "paragraphe",
      "message": "« Comment naît un volcan ? » n'a pas le style Titre 2.",
      "texte": "Comment naît un volcan",
      "prop": "t",
      "valeur": "h2"
     },
     {
      "type": "paragraphe",
      "message": "« Les volcans célèbres » n'a pas le style Titre 2.",
      "texte": "Les volcans célèbres",
      "prop": "t",
      "valeur": "h2"
     },
     {
      "type": "compte",
      "message": "Il doit y avoir un seul Titre 1.",
      "bloc": "h1",
      "n": 1
     }
    ],
    "points": 4
   }
  ]
 },
 "txt-04-e2": {
  "titre": "Le saut de page",
  "module": "txt-04",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Mon exposé sur la Lune</p><p>La Lune tourne autour de la Terre en 27 jours environ. Elle est éclairée par le Soleil.</p><p><br></p><p><br></p><p><br></p><p><br></p><p><br></p><p><br></p><p>Annexe : les sources</p><p>Encyclopédie de la classe, page 112.</p>",
    "verifs": [
     {
      "type": "saut",
      "message": "Il n'y a pas de saut de page juste avant « Annexe : les sources ».",
      "avant": "Annexe : les sources"
     },
     {
      "type": "videsMax",
      "message": "Il reste plusieurs paragraphes vides à la suite.",
      "max": 1
     }
    ],
    "points": 2
   }
  ]
 },
 "txt-05-e1": {
  "titre": "Insérer un tableau",
  "module": "txt-05",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Programme de la semaine</p>",
    "verifs": [
     {
      "type": "tableau",
      "message": "Il n'y a pas de tableau de 2 colonnes et 3 lignes.",
      "lignes": 3,
      "colonnes": 2
     },
     {
      "type": "cellule",
      "message": "La première cellule doit contenir « Jour ».",
      "ligne": 0,
      "colonne": 0,
      "texte": "Jour"
     },
     {
      "type": "cellule",
      "message": "La cellule en haut à droite doit contenir « Activité ».",
      "ligne": 0,
      "colonne": 1,
      "texte": "Activité"
     },
     {
      "type": "cellule",
      "message": "La deuxième ligne doit être « Lundi » | « Piscine ».",
      "ligne": 1,
      "colonne": 1,
      "texte": "Piscine"
     },
     {
      "type": "cellule",
      "message": "La troisième ligne doit être « Mardi » | « Musée ».",
      "ligne": 2,
      "colonne": 1,
      "texte": "Musée"
     },
     {
      "type": "ligneTableau",
      "message": "La première ligne du tableau n'est pas en gras.",
      "ligne": 0,
      "prop": "g",
      "valeur": true
     }
    ],
    "points": 6
   }
  ]
 },
 "txt-05-e2": {
  "titre": "Image et mise en page",
  "module": "txt-05",
  "taches": [
   {
    "id": "d1",
    "type": "document",
    "depart": "<p>Exposé : les planètes</p><p>Par Léa et Théo</p>",
    "verifs": [
     {
      "type": "image",
      "message": "Il n'y a pas d'image de planète centrée.",
      "src": "planete",
      "al": "centre"
     },
     {
      "type": "page",
      "message": "La page n'est pas en orientation paysage.",
      "prop": "orientation",
      "valeur": "paysage"
     },
     {
      "type": "page",
      "message": "Le pied de page ne contient pas « 3e B ».",
      "prop": "pied",
      "valeur": "3e B"
     }
    ],
    "points": 3
   }
  ]
 },
 "dia-01-e1": {
  "titre": "Les parties de l'écran",
  "module": "dia-01",
  "taches": [
   {
    "id": "e1",
    "type": "etiqueter",
    "schema": "medias/interface.svg",
    "zones": [
     {
      "id": "titre",
      "x": 70,
      "y": 3
     },
     {
      "id": "onglets",
      "x": 31,
      "y": 8.6
     },
     {
      "id": "ruban",
      "x": 62,
      "y": 17
     },
     {
      "id": "miniatures",
      "x": 8,
      "y": 70
     },
     {
      "id": "diapo",
      "x": 50,
      "y": 75
     },
     {
      "id": "espace",
      "x": 55,
      "y": 36
     },
     {
      "id": "notes",
      "x": 60,
      "y": 88
     },
     {
      "id": "etat",
      "x": 15,
      "y": 97.6
     }
    ],
    "etiquettes": [
     "Barre de titre",
     "Onglets",
     "Ruban",
     "Volet des miniatures",
     "Diapositive",
     "Espace réservé",
     "Volet des notes",
     "Barre d'état",
     "Règle"
    ],
    "solution": [
     0,
     1,
     2,
     3,
     4,
     5,
     6,
     7
    ],
    "points": 3
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "F5",
     "Maj+F5",
     "Échap",
     "Ctrl+M"
    ],
    "droite": [
     "Lancer le diaporama depuis le début",
     "Lancer depuis la diapositive affichée",
     "Quitter le diaporama",
     "Ajouter une nouvelle diapositive"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Dans le volet des notes",
     "Dans le volet des miniatures (en glissant)",
     "Dans l'onglet Animations"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Titre seul",
     "Deux contenus",
     "Diapositive de titre"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "dia-01-e2": {
  "titre": "Gérer les diapositives",
  "module": "dia-01",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "Le club d'astronomie",
       "sousTitre": "Présentation 2026"
      }
     ]
    },
    "verifs": [
     {
      "type": "nbDiapos",
      "message": "Il faut exactement deux diapositives.",
      "n": 2
     },
     {
      "type": "titreDiapo",
      "message": "La deuxième diapositive n'a pas le titre « Nos activités ».",
      "diapo": 1,
      "texte": "Nos activités"
     },
     {
      "type": "disposition",
      "message": "La diapositive « Nos activités » n'a pas la disposition « Titre et contenu ».",
      "titre": "Nos activités",
      "valeur": "titre-contenu"
     },
     {
      "type": "titreDiapo",
      "message": "La première diapositive doit garder son titre.",
      "diapo": 0,
      "texte": "Le club d'astronomie",
      "garde": true
     }
    ],
    "points": 3
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Les planètes",
       "contenu": [
        "Huit planètes"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Introduction",
       "contenu": [
        "Notre système solaire"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Conclusion",
       "contenu": [
        "Une étoile et huit planètes"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Le Soleil",
       "contenu": [
        "Une étoile"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "titreDiapo",
      "message": "La diapositive 1 doit être « Introduction ».",
      "diapo": 0,
      "texte": "Introduction"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 2 doit être « Le Soleil ».",
      "diapo": 1,
      "texte": "Le Soleil"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 3 doit être « Les planètes ».",
      "diapo": 2,
      "texte": "Les planètes"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 4 doit être « Conclusion ».",
      "diapo": 3,
      "texte": "Conclusion"
     },
     {
      "type": "nbDiapos",
      "message": "Ne supprime aucune diapositive : il en faut quatre.",
      "n": 4,
      "garde": true
     }
    ],
    "points": 4
   },
   {
    "id": "d3",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "Bienvenue"
      },
      {
       "disp": "titre-contenu",
       "titre": "Nos horaires",
       "contenu": [
        "Mercredi : 13 h",
        "Vendredi : 16 h"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Brouillon",
       "contenu": [
        "Texte brouillon à effacer"
       ]
      },
      {
       "disp": "titre-seul",
       "titre": "Merci !"
      }
     ]
    },
    "verifs": [
     {
      "type": "absent",
      "message": "La diapositive « Brouillon » est toujours là.",
      "texte": "brouillon à effacer"
     },
     {
      "type": "nbDiapos",
      "message": "Il doit rester trois diapositives.",
      "n": 3
     },
     {
      "type": "disposition",
      "message": "« Nos horaires » n'a pas la disposition « Deux contenus ».",
      "titre": "Nos horaires",
      "valeur": "deux-contenus"
     }
    ],
    "points": 3
   }
  ]
 },
 "dia-02-e1": {
  "titre": "Puces et niveaux",
  "module": "dia-02",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Le système solaire",
       "contenu": [
        "Les planètes rocheuses",
        "Mercure",
        "Vénus",
        "Les planètes gazeuses",
        "Jupiter",
        "Saturne"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "puce",
      "message": "« Mercure » n'est pas une sous-puce.",
      "texte": "Mercure",
      "niv": 1
     },
     {
      "type": "puce",
      "message": "« Vénus » n'est pas une sous-puce.",
      "texte": "Vénus",
      "niv": 1
     },
     {
      "type": "puce",
      "message": "« Jupiter » n'est pas une sous-puce.",
      "texte": "Jupiter",
      "niv": 1
     },
     {
      "type": "puce",
      "message": "« Saturne » n'est pas une sous-puce.",
      "texte": "Saturne",
      "niv": 1
     },
     {
      "type": "puce",
      "message": "« Les planètes rocheuses » doit rester au premier niveau.",
      "texte": "Les planètes rocheuses",
      "niv": 0,
      "garde": true
     },
     {
      "type": "puce",
      "message": "« Les planètes gazeuses » doit rester au premier niveau.",
      "texte": "Les planètes gazeuses",
      "niv": 0,
      "garde": true
     }
    ],
    "points": 4
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Matériel"
      }
     ]
    },
    "verifs": [
     {
      "type": "puce",
      "message": "Il manque la puce « Un cahier ».",
      "texte": "Un cahier",
      "niv": 0
     },
     {
      "type": "puce",
      "message": "Il manque la puce « Une latte ».",
      "texte": "Une latte",
      "niv": 0
     },
     {
      "type": "puce",
      "message": "Il manque la puce « Un bic ».",
      "texte": "Un bic",
      "niv": 0
     },
     {
      "type": "nbPuces",
      "message": "Il faut exactement trois puces.",
      "titre": "Matériel",
      "n": 3
     }
    ],
    "points": 4
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Tab",
     "Entrée",
     "Maj+Tab"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   },
   {
    "id": "q2",
    "type": "qcm",
    "choix": [
     "Une nouvelle puce",
     "Une nouvelle diapositive",
     "Le diaporama démarre"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "dia-02-e2": {
  "titre": "Alléger une diapositive",
  "module": "dia-02",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Les abeilles",
       "contenu": [
        "Les abeilles fabriquent le miel dans la ruche avec le nectar des fleurs qu'elles butinent toute la journée."
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "puce",
      "message": "Il manque la puce « Fabriquent le miel ».",
      "texte": "Fabriquent le miel",
      "niv": 0
     },
     {
      "type": "puce",
      "message": "Il manque la puce « Vivent dans la ruche ».",
      "texte": "Vivent dans la ruche",
      "niv": 0
     },
     {
      "type": "puce",
      "message": "Il manque la puce « Butinent les fleurs ».",
      "texte": "Butinent les fleurs",
      "niv": 0
     },
     {
      "type": "absent",
      "message": "La longue phrase est encore là.",
      "texte": "qu'elles butinent"
     },
     {
      "type": "motsMax",
      "message": "Une puce a plus de 6 mots.",
      "titre": "Les abeilles",
      "max": 6
     }
    ],
    "points": 5
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Consignes",
       "contenu": [
        "Ranger son bureau",
        "Lever la main",
        "Écouter les autres"
       ],
       "taille": 14
      }
     ]
    },
    "verifs": [
     {
      "type": "tailleMin",
      "message": "Un texte de la diapositive fait moins de 28 points.",
      "titre": "Consignes",
      "valeur": 28
     },
     {
      "type": "format",
      "message": "« Écouter les autres » n'est pas en taille 28.",
      "texte": "Écouter les autres",
      "prop": "z",
      "valeur": 28
     }
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Des mots-clés plutôt que des phrases",
     "Un texte d'au moins 24 points",
     "Tout écrire en majuscules",
     "Une seule idée par diapositive"
    ],
    "bonnes": [
     0,
     1,
     3
    ],
    "points": 2
   }
  ]
 },
 "dia-03-e1": {
  "titre": "Thème, arrière-plan et contraste",
  "module": "dia-03",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "La forêt",
       "sousTitre": "Exposé de sciences"
      },
      {
       "disp": "titre-contenu",
       "titre": "Les arbres",
       "contenu": [
        "Le chêne",
        "Le hêtre"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Les animaux",
       "contenu": [
        "Le cerf",
        "Le renard"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "theme",
      "message": "Le thème « Canopée » n'est pas appliqué.",
      "valeur": "canopee"
     },
     {
      "type": "nbDiapos",
      "message": "Ne supprime aucune diapositive.",
      "n": 3,
      "garde": true
     }
    ],
    "points": 1
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Introduction",
       "contenu": [
        "Le sujet"
       ]
      },
      {
       "disp": "titre-seul",
       "titre": "Questions ?"
      }
     ]
    },
    "verifs": [
     {
      "type": "fond",
      "message": "La diapositive « Questions ? » n'a pas l'arrière-plan Bleu pâle.",
      "titre": "Questions",
      "valeur": "#e0f2fe"
     },
     {
      "type": "fond",
      "message": "La diapositive « Introduction » doit garder son arrière-plan blanc.",
      "titre": "Introduction",
      "valeur": "#ffffff",
      "garde": true
     }
    ],
    "points": 1
   },
   {
    "id": "d3",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Nos sorties",
       "contenu": [
        "Le musée",
        "La piscine"
       ],
       "fond": "#1e293b"
      }
     ]
    },
    "verifs": [
     {
      "type": "contraste",
      "message": "Un texte ne se lit pas bien sur son fond.",
      "titre": "Nos sorties",
      "min": 4.5
     }
    ],
    "points": 1
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Jaune",
     "Bleu marine",
     "Gris très clair"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "dia-03-e2": {
  "titre": "Images et formes",
  "module": "dia-03",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Notre école",
       "contenu": [
        "Plus de 500 élèves",
        "Un grand jardin"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "objet",
      "message": "Il n'y a pas d'image de l'école.",
      "titre": "Notre école",
      "objet": "image",
      "src": "ecole"
     },
     {
      "type": "dansDiapo",
      "message": "Un objet dépasse de la diapositive.",
      "titre": "Notre école"
     }
    ],
    "points": 2
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Le club photo",
       "contenu": [
        "Le mardi à midi",
        "Local 12"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "objet",
      "message": "Il n'y a pas d'étoile avec le texte « Nouveau ! ».",
      "titre": "Le club photo",
      "objet": "forme",
      "forme": "etoile",
      "texte": "Nouveau"
     }
    ],
    "points": 1
   },
   {
    "id": "d3",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-seul",
       "titre": "Par ici !",
       "objets": [
        {
         "t": "forme",
         "forme": "fleche",
         "texte": "Suite",
         "x": 30,
         "y": 40,
         "l": 40,
         "h": 30
        }
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "objet",
      "message": "La flèche n'est pas verte.",
      "titre": "Par ici",
      "objet": "forme",
      "forme": "fleche",
      "rempl": "#00b050"
     },
     {
      "type": "objet",
      "message": "La flèche doit garder son texte « Suite ».",
      "titre": "Par ici",
      "objet": "forme",
      "forme": "fleche",
      "texte": "Suite",
      "garde": true
     }
    ],
    "points": 1
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Mettre au premier plan",
     "Mettre à l'arrière-plan",
     "Supprimer l'image"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "dia-04-e1": {
  "titre": "Les transitions",
  "module": "dia-04",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "Les saisons"
      },
      {
       "disp": "titre-contenu",
       "titre": "Le printemps",
       "contenu": [
        "Les fleurs"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "L'été",
       "contenu": [
        "Le soleil"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "transition",
      "message": "Toutes les diapositives n'ont pas la transition « Fondu ».",
      "tous": true,
      "valeur": "fondu"
     }
    ],
    "points": 1
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "Bienvenue",
       "sousTitre": "Journée portes ouvertes"
      },
      {
       "disp": "titre-contenu",
       "titre": "Au programme",
       "contenu": [
        "Visite",
        "Ateliers"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "auto",
      "message": "« Bienvenue » ne passe pas seule après 5 secondes.",
      "titre": "Bienvenue",
      "valeur": 5
     }
    ],
    "points": 1
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "Transition",
     "Animation",
     "Aperçu",
     "Appliquer partout"
    ],
    "droite": [
     "Effet entre deux diapositives",
     "Effet sur un objet d'une diapositive",
     "Voir l'effet sans lancer le diaporama",
     "Même effet pour toutes les diapositives"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   }
  ]
 },
 "dia-04-e2": {
  "titre": "Les animations",
  "module": "dia-04",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Devinette",
       "contenu": [
        "Qu'est-ce qui a des dents mais ne mord pas ?"
       ],
       "objets": [
        {
         "t": "texte",
         "role": "libre",
         "texte": "Un peigne !",
         "x": 30,
         "y": 75,
         "l": 40,
         "h": 14
        }
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "animation",
      "message": "« Un peigne ! » n'a pas l'animation « Zoom » au clic.",
      "titre": "Devinette",
      "texte": "Un peigne",
      "effet": "zoom",
      "decl": "clic"
     }
    ],
    "points": 1
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-seul",
       "titre": "Les trois états de l'eau",
       "objets": [
        {
         "t": "texte",
         "role": "libre",
         "texte": "Gazeux",
         "x": 68,
         "y": 45,
         "l": 24,
         "h": 12
        },
        {
         "t": "texte",
         "role": "libre",
         "texte": "Solide",
         "x": 8,
         "y": 45,
         "l": 24,
         "h": 12
        },
        {
         "t": "texte",
         "role": "libre",
         "texte": "Liquide",
         "x": 38,
         "y": 45,
         "l": 24,
         "h": 12
        }
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "animation",
      "message": "« Solide » n'a pas l'animation « Entrée ».",
      "titre": "états",
      "texte": "Solide",
      "effet": "entree"
     },
     {
      "type": "animation",
      "message": "« Liquide » n'a pas l'animation « Entrée ».",
      "titre": "états",
      "texte": "Liquide",
      "effet": "entree"
     },
     {
      "type": "animation",
      "message": "« Gazeux » n'a pas l'animation « Entrée ».",
      "titre": "états",
      "texte": "Gazeux",
      "effet": "entree"
     },
     {
      "type": "ordreAnim",
      "message": "« Solide » doit apparaître avant « Liquide ».",
      "titre": "états",
      "premier": "Solide",
      "second": "Liquide"
     },
     {
      "type": "ordreAnim",
      "message": "« Liquide » doit apparaître avant « Gazeux ».",
      "titre": "états",
      "premier": "Liquide",
      "second": "Gazeux"
     }
    ],
    "points": 5
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "quand je clique",
     "toute seule, juste après l'animation d'avant",
     "en même temps que l'animation d'avant"
    ],
    "bonnes": [
     1
    ],
    "points": 1
   }
  ]
 },
 "dia-05-e1": {
  "titre": "La structure d'un exposé",
  "module": "dia-05",
  "taches": [
   {
    "id": "o1",
    "type": "ordonner",
    "elements": [
     "Conclusion",
     "Diapositive de titre",
     "Merci ! Des questions ?",
     "Développement (une diapositive par idée)",
     "Sources",
     "Sommaire"
    ],
    "ordre": [
     1,
     5,
     3,
     0,
     4,
     2
    ],
    "points": 2
   },
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Conclusion",
       "contenu": [
        "Des reptiles géants"
       ]
      },
      {
       "disp": "titre",
       "titre": "Les dinosaures",
       "sousTitre": "Exposé d'histoire"
      },
      {
       "disp": "titre-contenu",
       "titre": "Sources",
       "contenu": [
        "Le grand livre des dinosaures"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Sommaire",
       "contenu": [
        "Leur disparition",
        "Conclusion"
       ]
      },
      {
       "disp": "titre-contenu",
       "titre": "Leur disparition",
       "contenu": [
        "Une météorite"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "titreDiapo",
      "message": "La diapositive 1 doit être celle du titre « Les dinosaures ».",
      "diapo": 0,
      "texte": "Les dinosaures"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 2 doit être « Sommaire ».",
      "diapo": 1,
      "texte": "Sommaire"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 3 doit être « Leur disparition ».",
      "diapo": 2,
      "texte": "Leur disparition"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 4 doit être « Conclusion ».",
      "diapo": 3,
      "texte": "Conclusion"
     },
     {
      "type": "titreDiapo",
      "message": "La diapositive 5 doit être « Sources ».",
      "diapo": 4,
      "texte": "Sources"
     }
    ],
    "points": 5
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "Les volcans"
      },
      {
       "disp": "titre-contenu",
       "titre": "Conclusion",
       "contenu": [
        "La Terre est vivante"
       ]
      }
     ]
    },
    "verifs": [
     {
      "type": "titreDiapo",
      "message": "La troisième diapositive doit s'appeler « Sources ».",
      "diapo": 2,
      "texte": "Sources"
     },
     {
      "type": "puce",
      "message": "Il manque la puce « Encyclopédie des volcans, 2024 ».",
      "texte": "Encyclopédie des volcans",
      "niv": 0,
      "titre": "Sources"
     },
     {
      "type": "nbDiapos",
      "message": "Il faut trois diapositives.",
      "n": 3
     }
    ],
    "points": 3
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "Dans les notes du présentateur",
     "Sur la diapositive, en tout petit",
     "Dans le titre"
    ],
    "bonnes": [
     0
    ],
    "points": 1
   }
  ]
 },
 "dia-05-e2": {
  "titre": "Notes et diaporama",
  "module": "dia-05",
  "taches": [
   {
    "id": "d1",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre",
       "titre": "Les volcans"
      },
      {
       "disp": "titre-contenu",
       "titre": "L'éruption",
       "contenu": [
        "Lave",
        "Cendres"
       ]
      },
      {
       "disp": "titre-seul",
       "titre": "Merci !"
      }
     ]
    },
    "verifs": [
     {
      "type": "notes",
      "message": "Les notes de « L'éruption » ne contiennent pas « Montrer la vidéo ».",
      "titre": "L'éruption",
      "texte": "Montrer la vidéo"
     }
    ],
    "points": 1
   },
   {
    "id": "d2",
    "type": "diaporama",
    "depart": {
     "theme": "neutre",
     "diapos": [
      {
       "disp": "titre-contenu",
       "titre": "Introduction",
       "contenu": [
        "Le sujet"
       ]
      },
      {
       "disp": "titre-seul",
       "titre": "Bonus"
      },
      {
       "disp": "titre-seul",
       "titre": "Merci !"
      }
     ]
    },
    "verifs": [
     {
      "type": "masquee",
      "message": "La diapositive « Bonus » n'est pas masquée.",
      "titre": "Bonus",
      "valeur": true
     },
     {
      "type": "masquee",
      "message": "« Introduction » ne doit pas être masquée.",
      "titre": "Introduction",
      "valeur": false,
      "garde": true
     }
    ],
    "points": 1
   },
   {
    "id": "a1",
    "type": "associer",
    "gauche": [
     "F5",
     "Maj+F5",
     "Échap",
     "←"
    ],
    "droite": [
     "Démarrer depuis le début",
     "Démarrer depuis la diapositive affichée",
     "Quitter",
     "Revenir à la diapositive précédente"
    ],
    "paires": [
     0,
     1,
     2,
     3
    ],
    "points": 2
   },
   {
    "id": "q1",
    "type": "qcm",
    "choix": [
     "regarde le public",
     "lis mes diapositives mot à mot, dos à la classe",
     "parle fort et lentement",
     "me suis entraîné avec un chronomètre"
    ],
    "bonnes": [
     0,
     2,
     3
    ],
    "points": 2
   }
  ]
 }
};


// ===== CartesTheorie.gs =====
/**
 * CartesTheorie.gs — Albums des modules « Le matériel » (app "mat") et « Logiciels et systèmes » (app "log").
 *
 * Même principe que Cartes.gs : une carte = un morceau de matière (recto, verso, exemple animé) et un défi
 * corrigé par le serveur (TheorieEngine). Réussir le défi rend la carte SHINY.
 * Exemple animé : { schema (chemin depuis la racine du site), allumer (sélecteur), etapes [textes], legende }.
 * Défi : { consigne, taches } — mêmes activités que les exercices (qcm, classer, associer, ordonner, nombre, etiqueter),
 * schémas relatifs au dossier contenu du module. Aucune réponse de formatif ou de sommatif ici (fichier public),
 * aucun nom réel de marque, de logiciel ou de système.
 * À charger APRÈS Cartes.gs (complète SERIES_CARTES, CARTES et MODULES_TOUJOURS_OUVERTS).
 */
MODULES_TOUJOURS_OUVERTS.push("mat-01", "log-01");

function tQcm_(consigne, choix, bonnes) { return { type: "qcm", consigne: consigne, choix: choix, bonnes: bonnes }; }
function tClasser_(consigne, categories, paires) {
  return { type: "classer", consigne: consigne, categories: categories, elements: paires.map(function (p) { return p[0]; }), solution: paires.map(function (p) { return p[1]; }) };
}
function tAssocier_(consigne, paires) {
  return { type: "associer", consigne: consigne, gauche: paires.map(function (p) { return p[0]; }), droite: paires.map(function (p) { return p[1]; }), paires: paires.map(function (p, i) { return i; }) };
}
function tOrdonner_(consigne, bonOrdre, affichage) {
  var elements = affichage.map(function (i) { return bonOrdre[i]; });
  return { type: "ordonner", consigne: consigne, elements: elements, ordre: bonOrdre.map(function (x) { return elements.indexOf(x); }) };
}
function tNombre_(consigne, attendu, unite) { return { type: "nombre", consigne: consigne, attendu: attendu, unite: unite || "" }; }
function defiTheorie_(consigne, taches) {
  return { consigne: consigne, taches: taches.map(function (t, i) { t.id = t.id || "d" + (i + 1); t.points = t.points || 1; return t; }) };
}
var MEDIAS_MAT_ = "modules/materiel/contenu/medias/";
var MEDIAS_LOG_ = "modules/logiciels/contenu/medias/";

// ============================================================================ Le matériel (app "mat")
SERIES_CARTES.push(
  { id: "mat-ordinateur", app: "mat", module: "mat-01", nom: "L'ordinateur", icone: "🖥️", legendaire: "mat-geant-1945" },
  { id: "mat-unites", app: "mat", module: "mat-02", nom: "Les unités", icone: "📏", legendaire: "mat-disque-1956" },
  { id: "mat-boitier", app: "mat", module: "mat-03", nom: "Dans le boîtier", icone: "🔧", legendaire: "mat-puce-1971" },
  { id: "mat-peripheriques", app: "mat", module: "mat-04", nom: "Périphériques et prises", icone: "🔌", legendaire: "mat-souris-1968" }
);
CARTES.push(
  // ---------------------------------------------------------------- L'ordinateur
  { id: "mat-ets", app: "mat", serie: "mat-ordinateur", rarete: "commune", nom: "Entrée, traitement, sortie", icone: "🔁",
    theorie: "Tout ordinateur reçoit des informations (entrée), les traite (processeur) et rend un résultat (sortie). Le stockage garde les fichiers pour plus tard.",
    exemple: { schema: MEDIAS_MAT_ + "ipo.svg", allumer: "#entree, #traitement, #sortie", etapes: ["Entrée : tu tapes au clavier", "Traitement : le processeur calcule", "Sortie : le résultat s'affiche"] },
    defi: defiTheorie_("Range ces éléments dans la bonne fonction.", [tClasser_("Entrée, traitement ou sortie ?", ["Entrée", "Traitement", "Sortie"], [["Micro", 0], ["Processeur", 1], ["Haut-parleurs", 2], ["Webcam", 0], ["Écran", 2]])]) },
  { id: "mat-stockage-role", app: "mat", serie: "mat-ordinateur", rarete: "commune", nom: "Le stockage garde tout", icone: "💾",
    theorie: "La mémoire vive s'efface quand on éteint ; le stockage (disque dur, SSD, clé USB) garde les fichiers sans courant. Il faut donc ENREGISTRER son travail.",
    exemple: { schema: MEDIAS_MAT_ + "ipo.svg", allumer: "#stockage, #fleche-stockage", etapes: ["Tu cliques sur Enregistrer", "Le fichier est écrit dans le stockage", "Il y reste, même ordinateur éteint"] },
    defi: defiTheorie_("Coupure de courant !", [tQcm_("Quel travail est conservé après une coupure de courant ?", ["Celui qui était seulement ouvert à l'écran", "Celui qui avait été enregistré dans le stockage", "Aucun"], [1])]) },
  { id: "mat-familles", app: "mat", serie: "mat-ordinateur", rarete: "peu-commune", nom: "Les familles d'ordinateurs", icone: "📱",
    theorie: "Fixe, portable, tablette, smartphone, console, serveur, ordinateur embarqué : tous ont un processeur, de la mémoire vive, un stockage, des entrées et des sorties.",
    exemple: { etapes: ["Fixe : une tour et un écran", "Portable : tout-en-un qui se replie", "Smartphone : dans la poche", "Serveur : allumé jour et nuit", "Embarqué : caché dans une voiture ou une montre"] },
    defi: defiTheorie_("Associe chaque appareil à sa famille.", [tAssocier_("Quelle famille ?", [["Le calculateur d'un lave-linge", "Ordinateur embarqué"], ["La machine qui héberge un site web", "Serveur"], ["L'ordinateur qui se replie avec sa batterie", "Ordinateur portable"]])]) },
  { id: "mat-hardware", app: "mat", serie: "mat-ordinateur", rarete: "rare", nom: "Hardware et software", icone: "🧩",
    theorie: "Le matériel (hardware) se touche : composants, câbles, écran. Le logiciel (software) est un programme : une suite d'instructions qu'on ne peut pas toucher.",
    exemple: { etapes: ["Matériel : le piano", "Logiciel : la partition", "Il faut les deux pour la musique"] },
    defi: defiTheorie_("Matériel ou logiciel ?", [tClasser_("Range chaque élément.", ["Matériel", "Logiciel"], [["Barrette de mémoire", 0], ["Jeu vidéo", 1], ["Câble HDMI", 0], ["Navigateur web", 1]])]) },
  { id: "mat-milliards", app: "mat", serie: "mat-ordinateur", rarete: "epique", nom: "Des milliards par seconde", icone: "⚡",
    theorie: "Un ordinateur ne réfléchit pas : il suit les instructions d'un programme. Mais il en exécute des milliards par seconde, sans jamais se fatiguer.",
    exemple: { etapes: ["Un programme = des instructions", "Le processeur les exécute une à une", "Des milliards de fois par seconde"] },
    defi: defiTheorie_("Vrai ou faux ?", [tQcm_("Quelle phrase est vraie ?", ["L'ordinateur décide seul de ce qu'il fait", "L'ordinateur suit les instructions des programmes, très vite", "L'ordinateur fonctionne sans programme"], [1])]) },
  { id: "mat-geant-1945", app: "mat", serie: "mat-ordinateur", rarete: "legendaire", nom: "Le géant de 1945", icone: "🦕",
    theorie: "Un des premiers ordinateurs électroniques, terminé en 1945, pesait environ 30 tonnes et occupait une salle entière. Ton smartphone est des millions de fois plus puissant.",
    exemple: { etapes: ["1945 : 30 tonnes, une salle entière", "Aujourd'hui : quelques grammes dans ta poche", "Et des millions de fois plus rapide"] },
    defi: defiTheorie_("Remonte le temps.", [tOrdonner_("Du plus ancien au plus récent.", ["L'ordinateur géant qui occupe une salle", "L'ordinateur de bureau à la maison", "Le smartphone dans la poche"], [2, 0, 1])]) },

  // ---------------------------------------------------------------- Les unités
  { id: "mat-bit", app: "mat", serie: "mat-unites", rarete: "commune", nom: "Le bit", icone: "0️⃣",
    theorie: "Un bit est la plus petite information : 0 ou 1, courant ou pas de courant. Tout, dans l'ordinateur, est fait de bits.",
    exemple: { schema: MEDIAS_MAT_ + "unites.svg", allumer: "#u-bit", etapes: ["0 = pas de courant", "1 = du courant", "Un chiffre binaire = un bit"] },
    defi: defiTheorie_("Le bit.", [tQcm_("Quelles valeurs peut prendre un bit ?", ["0 ou 1", "de 0 à 9", "de A à Z"], [0])]) },
  { id: "mat-octet", app: "mat", serie: "mat-unites", rarete: "commune", nom: "L'octet", icone: "🔢",
    theorie: "8 bits forment un octet, assez pour coder une lettre. En anglais, octet se dit byte : MB = Mo.",
    exemple: { schema: MEDIAS_MAT_ + "unites.svg", allumer: "#u-octet", etapes: ["8 bits = 1 octet", "La lettre A = 01000001", "byte = octet"] },
    defi: defiTheorie_("Compte les bits.", [tNombre_("Combien de bits dans 3 octets ?", 24, "bits")]) },
  { id: "mat-multiples", app: "mat", serie: "mat-unites", rarete: "peu-commune", nom: "Ko, Mo, Go, To", icone: "🪜",
    theorie: "1 Ko = 1 000 octets, 1 Mo = 1 000 Ko, 1 Go = 1 000 Mo, 1 To = 1 000 Go. Vers une unité plus grande, on divise par 1 000.",
    exemple: { schema: MEDIAS_MAT_ + "unites.svg", allumer: "#u-ko, #u-mo, #u-go, #u-to", etapes: ["une page de texte ≈ 2 Ko", "une photo ≈ 3 Mo", "un film ≈ 4 Go", "un disque dur : 2 To"] },
    defi: defiTheorie_("Convertis.", [tNombre_("4,5 Go, combien de Mo ?", 4500, "Mo")]) },
  { id: "mat-combien", app: "mat", serie: "mat-unites", rarete: "rare", nom: "Combien ça tient ?", icone: "🧮",
    theorie: "Pour savoir combien de fichiers tiennent sur un support, on met tout dans la même unité puis on divise : 16 Go = 16 000 Mo ; 16 000 ÷ 4 = 4 000 photos de 4 Mo.",
    exemple: { etapes: ["Même unité : 16 Go = 16 000 Mo", "Division : 16 000 ÷ 4", "Résultat : 4 000 photos"] },
    defi: defiTheorie_("Remplis la clé.", [tNombre_("Combien de chansons de 5 Mo sur une clé de 2 Go ?", 400, "chansons")]) },
  { id: "mat-debit", app: "mat", serie: "mat-unites", rarete: "epique", nom: "Mb/s : le petit b", icone: "🚀",
    theorie: "Un débit Internet se mesure en mégabits par seconde (Mb/s, petit b = bit). Pour obtenir des Mo par seconde, on divise par 8 : 80 Mb/s = 10 Mo/s.",
    exemple: { etapes: ["Mb/s : petit b = bit", "MB ou Mo : octet", "8 bits = 1 octet, donc ÷ 8"] },
    defi: defiTheorie_("Calcule le débit.", [tNombre_("Une connexion de 200 Mb/s télécharge combien de Mo par seconde ?", 25, "Mo/s")]) },
  { id: "mat-disque-1956", app: "mat", serie: "mat-unites", rarete: "legendaire", nom: "Le disque de 1956", icone: "🏋️",
    theorie: "Le premier disque dur, en 1956, pesait près d'une tonne et contenait environ 5 Mo : à peine une chanson. Aujourd'hui, une carte mémoire grande comme un ongle contient 1 To.",
    exemple: { etapes: ["1956 : une tonne pour 5 Mo", "Aujourd'hui : 1 To sur un ongle", "200 000 fois plus, en mille fois moins lourd"] },
    defi: defiTheorie_("De 1956 à aujourd'hui.", [tNombre_("Combien de fois plus de place dans 1 To que dans 5 Mo ? (1 To = 1 000 000 Mo)", 200000, "fois")]) },

  // ---------------------------------------------------------------- Dans le boîtier
  { id: "mat-processeur", app: "mat", serie: "mat-boitier", rarete: "commune", nom: "Le processeur", icone: "🧠",
    theorie: "Le processeur exécute les programmes et fait les calculs. Sa vitesse se mesure en GHz et il a plusieurs cœurs qui travaillent en même temps. Il chauffe : un ventilateur le refroidit.",
    exemple: { schema: MEDIAS_MAT_ + "boitier.svg", allumer: "#b-processeur", etapes: ["Il calcule", "3,5 GHz = 3,5 milliards de cycles par seconde", "8 cœurs = 8 tâches en même temps"] },
    defi: defiTheorie_("Le processeur.", [tQcm_("Quel est le rôle du processeur ?", ["Garder les fichiers", "Exécuter les programmes et calculer", "Afficher l'image"], [1])]) },
  { id: "mat-ram", app: "mat", serie: "mat-boitier", rarete: "commune", nom: "La mémoire vive", icone: "🧾",
    theorie: "La mémoire vive (RAM) contient ce qui est ouvert : programmes et documents en cours. Très rapide, elle s'efface quand on éteint. Plus elle est grande, plus on ouvre de programmes sans ralentir.",
    exemple: { schema: MEDIAS_MAT_ + "boitier.svg", allumer: "#b-ram", etapes: ["Tu ouvres un document", "Il est copié en mémoire vive", "Éteint : la mémoire vive se vide"] },
    defi: defiTheorie_("La mémoire vive.", [tQcm_("Que contient la mémoire vive ? ", ["Les programmes et documents ouverts", "Les fichiers enregistrés pour toujours", "Le courant électrique"], [0])]) },
  { id: "mat-ssd", app: "mat", serie: "mat-boitier", rarete: "peu-commune", nom: "Disque dur ou SSD", icone: "💽",
    theorie: "Le disque dur (HDD) a des plateaux qui tournent : grand et bon marché, mais lent et fragile. Le SSD n'a aucune pièce mobile : beaucoup plus rapide, silencieux et résistant.",
    exemple: { schema: MEDIAS_MAT_ + "boitier.svg", allumer: "#b-hdd, #b-ssd", etapes: ["HDD : des plateaux qui tournent", "SSD : des puces, rien ne bouge", "Démarrage en quelques secondes avec un SSD"] },
    defi: defiTheorie_("HDD ou SSD ?", [tClasser_("À quel stockage correspond chaque phrase ?", ["Disque dur (HDD)", "SSD"], [["Des plateaux qui tournent", 0], ["Aucune pièce mobile", 1], ["Le plus rapide", 1], ["Le moins cher pour beaucoup de place", 0]])]) },
  { id: "mat-cartemere", app: "mat", serie: "mat-boitier", rarete: "rare", nom: "La carte mère", icone: "🗺️",
    theorie: "La carte mère est la grande plaque où tout se branche : processeur, mémoire vive, stockage, carte graphique. Elle fait circuler les informations entre eux et porte les prises de l'arrière.",
    exemple: { schema: MEDIAS_MAT_ + "boitier.svg", allumer: "#b-cartemere", etapes: ["Une grande plaque", "Tous les composants s'y branchent", "Elle les relie entre eux"] },
    defi: defiTheorie_("Qui fait quoi ?", [tAssocier_("Associe chaque composant à son rôle.", [["Carte mère", "relie tous les composants"], ["Alimentation", "transforme le courant de la prise"], ["Carte graphique", "calcule les images envoyées à l'écran"]])]) },
  { id: "mat-chaleur", app: "mat", serie: "mat-boitier", rarete: "epique", nom: "Garder la tête froide", icone: "🌬️",
    theorie: "Les composants chauffent. Ventilateurs et radiateurs évacuent la chaleur ; un ordinateur plein de poussière chauffe, ralentit et s'use plus vite. On ne bouche jamais les aérations.",
    exemple: { schema: MEDIAS_MAT_ + "boitier.svg", allumer: "#b-ventilateur", etapes: ["Le processeur chauffe", "Le ventilateur souffle l'air chaud dehors", "Poussière = surchauffe = lenteur"] },
    defi: defiTheorie_("Un portable qui chauffe.", [tQcm_("Où poser un portable pour bien le refroidir ?", ["Sur une couette", "Sur une table dure, aérations dégagées", "Dans son sac fermé"], [1])]) },
  { id: "mat-puce-1971", app: "mat", serie: "mat-boitier", rarete: "legendaire", nom: "La puce de 1971", icone: "🔬",
    theorie: "En 1971 sort le premier microprocesseur : tout un processeur sur une seule puce, avec environ 2 300 transistors. Les processeurs d'aujourd'hui en ont des dizaines de milliards.",
    exemple: { etapes: ["1971 : 2 300 transistors", "Aujourd'hui : des dizaines de milliards", "Sur une puce plus petite qu'un timbre"] },
    defi: defiTheorie_("Le microprocesseur.", [tQcm_("Qu'est-ce qu'un microprocesseur ?", ["Un processeur entier sur une seule puce", "Un tout petit écran", "Une clé USB"], [0])]) },

  // ---------------------------------------------------------------- Périphériques et prises
  { id: "mat-entree-sortie", app: "mat", serie: "mat-peripheriques", rarete: "commune", nom: "Entrée ou sortie ?", icone: "↔️",
    theorie: "Un périphérique d'entrée envoie des informations à l'ordinateur (clavier, micro), un périphérique de sortie en reçoit (écran, imprimante). Certains font les deux : écran tactile, clé USB.",
    exemple: { schema: MEDIAS_MAT_ + "peripheriques.svg", allumer: ".p-entree, .p-sortie", etapes: ["Entrée : vers l'ordinateur", "Sortie : vers toi", "Entrée-sortie : dans les deux sens"] },
    defi: defiTheorie_("Range les périphériques.", [tClasser_("Entrée, sortie ou les deux ?", ["Entrée", "Sortie", "Entrée-sortie"], [["Scanner", 0], ["Imprimante", 1], ["Écran tactile", 2], ["Casque sans micro", 1]])]) },
  { id: "mat-usb", app: "mat", serie: "mat-peripheriques", rarete: "commune", nom: "USB et USB-C", icone: "🔌",
    theorie: "L'USB branche presque tout : clavier, souris, clé, imprimante. La prise USB-C, petite et réversible, transporte aussi le courant pour recharger et même l'image. On éjecte une clé avant de la retirer.",
    exemple: { schema: MEDIAS_MAT_ + "connecteurs.svg", allumer: "#c-usba, #c-usbc", etapes: ["USB type A : rectangulaire", "USB-C : petite et réversible", "Éjecter avant de retirer"] },
    defi: defiTheorie_("La prise réversible.", [tQcm_("Quelle prise se branche dans les deux sens ?", ["USB type A", "USB-C", "RJ45"], [1])]) },
  { id: "mat-hdmi", app: "mat", serie: "mat-peripheriques", rarete: "peu-commune", nom: "HDMI, image et son", icone: "📺",
    theorie: "La prise HDMI transporte l'image ET le son vers un écran, une télévision ou un vidéoprojecteur.",
    exemple: { schema: MEDIAS_MAT_ + "connecteurs.svg", allumer: "#c-hdmi", etapes: ["Ordinateur → câble HDMI", "→ vidéoprojecteur", "Image et son ensemble"] },
    defi: defiTheorie_("Quel câble ?", [tAssocier_("Associe chaque besoin à son branchement.", [["Afficher sur la télévision avec le son", "HDMI"], ["Internet par câble", "Réseau (RJ45)"], ["Écouteurs sans fil", "Bluetooth"]])]) },
  { id: "mat-fiche", app: "mat", serie: "mat-peripheriques", rarete: "rare", nom: "Lire une fiche technique", icone: "📋",
    theorie: "Processeur (cœurs, GHz), mémoire vive (Go), stockage (SSD ou HDD, taille), écran (pouces, pixels), carte graphique, prises, autonomie : la fiche technique dit tout. On choisit selon le besoin et le budget.",
    exemple: { etapes: ["16 Go de mémoire vive", "SSD 512 Go", "15,6 pouces", "Carte graphique intégrée"] },
    defi: defiTheorie_("Le bon choix.", [tQcm_("Pour faire ses devoirs et regarder des vidéos, que faut-il surtout ?", ["Une carte graphique de jeu haut de gamme", "8 à 16 Go de mémoire vive et un SSD", "32 Go de mémoire vive et 3 disques durs"], [1])]) },
  { id: "mat-recondi", app: "mat", serie: "mat-peripheriques", rarete: "epique", nom: "Penser durable", icone: "♻️",
    theorie: "Un ordinateur reconditionné coûte moins cher et pollue moins. Un SSD et de la mémoire vive en plus redonnent vie à un vieux PC. En fin de vie, il va au point de collecte, jamais à la poubelle.",
    exemple: { etapes: ["Réparer", "Améliorer : SSD + mémoire vive", "Réutiliser : reconditionné", "Recycler : point de collecte"] },
    defi: defiTheorie_("Le geste responsable.", [tQcm_("Que faire d'un ordinateur qui ne fonctionne plus du tout ?", ["Le jeter à la poubelle", "Le déposer dans un point de collecte", "L'enterrer dans le jardin"], [1])]) },
  { id: "mat-souris-1968", app: "mat", serie: "mat-peripheriques", rarete: "legendaire", nom: "La souris de 1968", icone: "🐭",
    theorie: "La souris a été présentée au public en 1968 lors d'une démonstration restée célèbre. La première était un petit boîtier en bois avec deux roues… et un fil qui ressemblait à une queue.",
    exemple: { etapes: ["Un boîtier en bois", "Deux roues dessous", "Un fil comme une queue : une souris !"] },
    defi: defiTheorie_("La souris.", [tQcm_("La souris est un périphérique…", ["d'entrée", "de sortie", "de stockage"], [0])]) }
);

// ============================================================================ Logiciels et systèmes (app "log")
SERIES_CARTES.push(
  { id: "log-systeme", app: "log", module: "log-01", nom: "Le système d'exploitation", icone: "🎼", legendaire: "log-bug-1947" },
  { id: "log-familles", app: "log", module: "log-02", nom: "Familles et interfaces", icone: "🪟", legendaire: "log-fenetres-1973" },
  { id: "log-fichiers", app: "log", module: "log-03", nom: "Fichiers et dossiers", icone: "📁", legendaire: "log-disquette" },
  { id: "log-securite", app: "log", module: "log-04", nom: "Logiciels et sécurité", icone: "🛡️", legendaire: "log-virus-1986" }
);
CARTES.push(
  // ---------------------------------------------------------------- Le système d'exploitation
  { id: "log-role", app: "log", serie: "log-systeme", rarete: "commune", nom: "Le chef d'orchestre", icone: "🎼",
    theorie: "Le système d'exploitation fait fonctionner l'ordinateur : il gère les fichiers, partage la mémoire et le processeur, pilote les périphériques et protège les comptes.",
    exemple: { schema: MEDIAS_LOG_ + "couches.svg", allumer: "#c-systeme", etapes: ["Il gère les fichiers", "Il partage la mémoire", "Il pilote les appareils", "Il protège les comptes"] },
    defi: defiTheorie_("Le rôle du système.", [tQcm_("Quels sont des rôles du système d'exploitation ? (plusieurs réponses)", ["Gérer les fichiers", "Piloter les périphériques", "Inventer tes exposés", "Partager la mémoire vive"], [0, 1, 3])]) },
  { id: "log-applications", app: "log", serie: "log-systeme", rarete: "commune", nom: "Les applications", icone: "🧰",
    theorie: "Les applications servent à faire quelque chose pour toi : écrire, naviguer, jouer, dessiner. Elles ne parlent jamais directement au matériel : elles passent par le système.",
    exemple: { schema: MEDIAS_LOG_ + "couches.svg", allumer: "#c-applications", etapes: ["Traitement de texte", "Navigateur web", "Jeu", "… toutes passent par le système"] },
    defi: defiTheorie_("Système ou application ?", [tClasser_("Range ces logiciels.", ["Système d'exploitation", "Application"], [["Le programme qui gère les comptes", 0], ["Un jeu de cartes", 1], ["Un logiciel de dessin", 1], ["Le programme qui affiche le bureau", 0]])]) },
  { id: "log-couches", app: "log", serie: "log-systeme", rarete: "peu-commune", nom: "Les quatre couches", icone: "🍰",
    theorie: "Utilisateur → applications → système d'exploitation → matériel : chaque couche parle seulement à sa voisine.",
    exemple: { schema: MEDIAS_LOG_ + "couches.svg", allumer: "#c-fleches", etapes: ["Tu cliques", "L'application demande", "Le système exécute", "Le matériel agit"] },
    defi: defiTheorie_("Empile les couches.", [tOrdonner_("Du haut (toi) vers le bas.", ["Utilisateur", "Applications", "Système d'exploitation", "Matériel"], [2, 0, 3, 1])]) },
  { id: "log-pilote", app: "log", serie: "log-systeme", rarete: "rare", nom: "Le pilote", icone: "🧑‍✈️",
    theorie: "Un pilote est un petit programme qui apprend au système à parler à un appareil précis : imprimante, carte graphique, manette. Sans le bon pilote, l'appareil ne marche pas.",
    exemple: { etapes: ["Tu branches une imprimante", "Le système installe son pilote", "Il sait maintenant lui parler"] },
    defi: defiTheorie_("Le pilote.", [tQcm_("La nouvelle imprimante ne fonctionne pas. Que manque-t-il sans doute ?", ["Son pilote", "Un écran plus grand", "Une souris"], [0])]) },
  { id: "log-demarrage", app: "log", serie: "log-systeme", rarete: "epique", nom: "Du bouton au bureau", icone: "🔛",
    theorie: "Au démarrage : le courant arrive, le micrologiciel de la carte mère vérifie le matériel, le système est copié du stockage vers la mémoire vive, puis on se connecte et le bureau apparaît.",
    exemple: { schema: MEDIAS_LOG_ + "demarrage.svg", allumer: "#d-test, #d-chargement", etapes: ["Allumage", "Auto-test", "Chargement du système", "Connexion", "Bureau"] },
    defi: defiTheorie_("Remets le démarrage dans l'ordre.", [tOrdonner_("Dans l'ordre :", ["Vérification du matériel", "Chargement du système", "Connexion", "Bureau"], [1, 3, 0, 2])]) },
  { id: "log-bug-1947", app: "log", serie: "log-systeme", rarete: "legendaire", nom: "Le premier bug", icone: "🦋",
    theorie: "En 1947, une équipe trouve un papillon de nuit coincé dans un relais d'un ordinateur géant. Elle le colle dans son cahier : « premier cas réel de bug trouvé ». Bug veut dire insecte en anglais !",
    exemple: { etapes: ["1947 : l'ordinateur se trompe", "On ouvre la machine", "Un papillon de nuit coincé !", "Depuis, une erreur s'appelle un bug"] },
    defi: defiTheorie_("Le bug.", [tQcm_("Aujourd'hui, qu'appelle-t-on un bug ?", ["Une erreur dans un programme", "Un insecte dans le clavier", "Un virus"], [0])]) },

  // ---------------------------------------------------------------- Familles et interfaces
  { id: "log-un-systeme", app: "log", serie: "log-familles", rarete: "commune", nom: "Un système par appareil", icone: "📲",
    theorie: "Ordinateurs, smartphones, tablettes, serveurs, box Internet : tous ont un système d'exploitation. Une application est faite pour un système précis.",
    exemple: { etapes: ["Système d'ordinateur", "Système de téléphone", "Système de serveur", "Une application par système"] },
    defi: defiTheorie_("Applications et systèmes.", [tQcm_("Un jeu pour ordinateur peut-il s'installer tel quel sur un téléphone ?", ["Oui", "Non : il est fait pour un autre système"], [1])]) },
  { id: "log-graphique", app: "log", serie: "log-familles", rarete: "commune", nom: "L'interface graphique", icone: "🖱️",
    theorie: "Fenêtres, icônes, menus et pointeur : l'interface graphique permet de tout faire en cliquant ou en touchant l'écran.",
    exemple: { schema: MEDIAS_LOG_ + "interfaces.svg", allumer: "#i-graphique", etapes: ["Des icônes", "Des fenêtres", "Un pointeur"] },
    defi: defiTheorie_("Les éléments de l'interface.", [tAssocier_("Associe chaque élément à sa description.", [["Barre des tâches", "montre les programmes ouverts et l'heure"], ["Icône", "petite image qui représente un fichier ou un programme"], ["Fenêtre", "cadre où s'affiche une application"]])]) },
  { id: "log-commande", app: "log", serie: "log-familles", rarete: "peu-commune", nom: "La ligne de commande", icone: "⌨️",
    theorie: "Dans la ligne de commande, on tape des commandes au clavier après l'invite ; l'ordinateur répond en texte. Rapide pour les experts, elle sert beaucoup sur les serveurs.",
    exemple: { schema: MEDIAS_LOG_ + "interfaces.svg", allumer: "#i-commande", etapes: ["L'invite attend", "Tu tapes une commande", "Entrée", "Réponse en texte"] },
    defi: defiTheorie_("Graphique ou commande ?", [tClasser_("Range ces actions.", ["Interface graphique", "Ligne de commande"], [["Double-cliquer sur un dossier", 0], ["Taper une commande puis Entrée", 1], ["Glisser un fichier vers la corbeille", 0]])]) },
  { id: "log-libre", app: "log", serie: "log-familles", rarete: "rare", nom: "Libre ou propriétaire", icone: "🗝️",
    theorie: "Un logiciel libre publie son code : chacun peut l'étudier, le modifier et le partager. Un logiciel propriétaire garde son code secret. Il existe des systèmes des deux sortes.",
    exemple: { etapes: ["Libre : code public", "Propriétaire : code secret", "Les deux peuvent très bien fonctionner"] },
    defi: defiTheorie_("Le logiciel libre.", [tQcm_("Avec un logiciel libre, on peut… (plusieurs réponses)", ["étudier son code", "le modifier", "le partager", "le revendre comme si on l'avait inventé seul"], [0, 1, 2])]) },
  { id: "log-serveurs", app: "log", serie: "log-familles", rarete: "epique", nom: "Le système des serveurs", icone: "🏢",
    theorie: "La majorité des serveurs du web tournent avec un système libre, souvent sans interface graphique : on les gère à distance avec la ligne de commande.",
    exemple: { etapes: ["Un centre de données", "Des milliers de serveurs", "Pas d'écran : la ligne de commande à distance"] },
    defi: defiTheorie_("Les serveurs.", [tQcm_("Comment gère-t-on souvent un serveur ?", ["Avec la ligne de commande, à distance", "Avec un écran tactile", "Avec une manette"], [0])]) },
  { id: "log-fenetres-1973", app: "log", serie: "log-familles", rarete: "legendaire", nom: "Les premières fenêtres", icone: "🪟",
    theorie: "En 1973, un laboratoire de recherche crée un ordinateur avec des fenêtres, des icônes et une souris. Dix ans plus tard, ces idées arrivent dans les ordinateurs vendus au public.",
    exemple: { etapes: ["1973 : des fenêtres au laboratoire", "Années 1980 : dans les ordinateurs du public", "Aujourd'hui : partout, même sur les téléphones"] },
    defi: defiTheorie_("Remonte le temps.", [tOrdonner_("Du plus ancien au plus récent.", ["Les commandes tapées au clavier", "Les fenêtres et la souris", "L'écran tactile du smartphone"], [1, 2, 0])]) },

  // ---------------------------------------------------------------- Fichiers et dossiers
  { id: "log-dossier", app: "log", serie: "log-fichiers", rarete: "commune", nom: "Ranger en dossiers", icone: "🗂️",
    theorie: "Les fichiers se rangent dans des dossiers, qui peuvent contenir des sous-dossiers. Des noms clairs (exposé-volcans.odt) font gagner beaucoup de temps.",
    exemple: { etapes: ["Documents", "└ Sciences", "   └ exposé-volcans.odt"] },
    defi: defiTheorie_("Bien nommer.", [tQcm_("Quel nom est le plus clair ?", ["doc1.odt", "exposé-volcans.odt", "sans titre (3).odt"], [1])]) },
  { id: "log-corbeille", app: "log", serie: "log-fichiers", rarete: "commune", nom: "La corbeille", icone: "🗑️",
    theorie: "Supprimer envoie un fichier dans la corbeille : on peut encore le restaurer. Une fois la corbeille vidée, il est perdu.",
    exemple: { etapes: ["Suppr : le fichier part à la corbeille", "Restaurer : il revient à sa place", "Vider : il disparaît"] },
    defi: defiTheorie_("Oups !", [tQcm_("Tu as supprimé ton exposé par erreur. Que fais-tu ?", ["Je le restaure depuis la corbeille", "Je vide la corbeille", "Je réinstalle le système"], [0])]) },
  { id: "log-raccourcis", app: "log", serie: "log-fichiers", rarete: "peu-commune", nom: "Copier, couper, coller", icone: "✂️",
    theorie: "Ctrl+C copie (l'original reste), Ctrl+X coupe (l'original sera déplacé), Ctrl+V colle. F2 renomme, Suppr supprime.",
    exemple: { etapes: ["Ctrl+C : copier", "Ctrl+X : couper", "Ctrl+V : coller", "F2 : renommer"] },
    defi: defiTheorie_("Les raccourcis.", [tAssocier_("Associe chaque raccourci à son action.", [["Ctrl+C", "copier"], ["Ctrl+X", "couper"], ["Ctrl+V", "coller"], ["F2", "renommer"]])]) },
  { id: "log-extension", app: "log", serie: "log-fichiers", rarete: "rare", nom: "L'extension", icone: "🏷️",
    theorie: "L'extension (.jpg, .mp3, .odt, .pdf…) indique le type du fichier et le programme qui l'ouvre. Seule la dernière compte : « photo.jpg.exe » est un programme !",
    exemple: { etapes: ["vacances.jpg → image", "chanson.mp3 → son", "photo.jpg.exe → PROGRAMME, danger"] },
    defi: defiTheorie_("Reconnais le type.", [tAssocier_("Associe chaque fichier à son type.", [["film.mp4", "vidéo"], ["notes.txt", "texte simple"], ["budget.ods", "classeur de tableur"], ["jeu.exe", "programme"]])]) },
  { id: "log-chemin", app: "log", serie: "log-fichiers", rarete: "epique", nom: "Le chemin", icone: "🧭",
    theorie: "Le chemin indique où se trouve un fichier, dossier après dossier : C:\\Utilisateurs\\Léa\\Documents\\exposé.odt, ou /home/lea/Documents/exposé.odt.",
    exemple: { etapes: ["C:", "\\Utilisateurs", "\\Léa", "\\Documents", "\\exposé.odt"] },
    defi: defiTheorie_("Lis le chemin.", [tQcm_("Dans C:\\Élèves\\Tom\\Musique\\rap.mp3, quel est le dossier qui contient rap.mp3 ?", ["Élèves", "Tom", "Musique"], [2])]) },
  { id: "log-disquette", app: "log", serie: "log-fichiers", rarete: "legendaire", nom: "La disquette", icone: "💾",
    theorie: "Avant les clés USB, on transportait ses fichiers sur des disquettes de 1,44 Mo : à peine une demi-photo d'aujourd'hui. Son dessin est resté l'icône « Enregistrer » !",
    exemple: { etapes: ["1,44 Mo par disquette", "Une photo actuelle ≈ 3 Mo", "Son dessin = l'icône Enregistrer"] },
    defi: defiTheorie_("La disquette.", [tNombre_("Combien de disquettes de 1,44 Mo faut-il au minimum pour une photo de 3 Mo ?", 3, "disquettes")]) },

  // ---------------------------------------------------------------- Logiciels et sécurité
  { id: "log-categories", app: "log", serie: "log-securite", rarete: "commune", nom: "Les catégories", icone: "🗃️",
    theorie: "Bureautique, navigateur, communication, multimédia, sécurité, jeux, utilitaires : chaque logiciel a sa catégorie.",
    exemple: { etapes: ["Bureautique : écrire, calculer", "Multimédia : photo, vidéo, musique", "Sécurité : antivirus", "Communication : messagerie"] },
    defi: defiTheorie_("Range ces logiciels (noms inventés).", [tClasser_("Quelle catégorie ?", ["Bureautique", "Multimédia", "Sécurité"], [["Tableur « Calculo »", 0], ["Montage vidéo « Clap »", 1], ["Antivirus « Bouclier »", 2], ["Présentation « Diapo »", 0]])]) },
  { id: "log-installer", app: "log", serie: "log-securite", rarete: "commune", nom: "Installer sans piège", icone: "📦",
    theorie: "On installe depuis le site officiel ou le magasin d'applications, on lit la licence et on décoche les programmes « en plus ». Pour désinstaller : les paramètres du système.",
    exemple: { schema: MEDIAS_LOG_ + "installation.svg", allumer: "#n-source, #n-decocher", etapes: ["Source sûre", "Licence", "Décocher les extras", "Installer"] },
    defi: defiTheorie_("Où télécharger ?", [tQcm_("Où télécharger un logiciel en sécurité ?", ["Sur le site officiel de l'éditeur", "Sur un site de versions « crackées »", "Via un lien reçu d'un inconnu"], [0])]) },
  { id: "log-licences", app: "log", serie: "log-securite", rarete: "peu-commune", nom: "Les licences", icone: "📜",
    theorie: "Libre (code public, modifiable), gratuit (sans payer, code secret), payant (achat ou abonnement), essai (gratuit un temps). La licence dit ce qu'on a le droit de faire.",
    exemple: { etapes: ["Libre", "Gratuit", "Payant", "Essai"] },
    defi: defiTheorie_("Quelle licence ?", [tAssocier_("Associe chaque situation à sa licence.", [["Gratuit 30 jours puis payant", "Essai"], ["Code public que tu peux modifier", "Libre"], ["Abonnement chaque mois", "Payant"]])]) },
  { id: "log-motdepasse", app: "log", serie: "log-securite", rarete: "rare", nom: "Le mot de passe solide", icone: "🔐",
    theorie: "Un bon mot de passe est long (12 caractères ou plus), mélange lettres, chiffres et symboles, est différent pour chaque compte et ne se partage jamais. Une phrase drôle est facile à retenir.",
    exemple: { etapes: ["123456 : 1 seconde pour le deviner", "lucas2011 : quelques minutes", "Girafe!Bleue-Danse7Fois : des siècles"] },
    defi: defiTheorie_("Solide ou faible ?", [tClasser_("Range ces mots de passe.", ["Solide", "Faible"], [["azerty", 1], ["Pingouin#Surf-Sur3Vagues", 0], ["julie2012", 1], ["Le-Chat!Lit42Romans", 0]])]) },
  { id: "log-sauvegarde", app: "log", serie: "log-securite", rarete: "epique", nom: "La règle 3-2-1", icone: "🛟",
    theorie: "Garde 3 copies de tes fichiers importants, sur 2 supports différents, dont 1 hors de la maison (en ligne, par exemple). Une panne ou un vol ne te fera plus rien perdre.",
    exemple: { etapes: ["3 copies", "2 supports différents", "1 copie ailleurs"] },
    defi: defiTheorie_("Sauvegarder.", [tNombre_("Selon la règle 3-2-1, combien de copies au total de tes fichiers importants ?", 3, "copies")]) },
  { id: "log-virus-1986", app: "log", serie: "log-securite", rarete: "legendaire", nom: "Le premier virus de PC", icone: "🦠",
    theorie: "En 1986 apparaît un des premiers virus pour ordinateurs personnels. Il voyageait de disquette en disquette. Aujourd'hui, les logiciels malveillants arrivent surtout par les pièces jointes et les liens piégés.",
    exemple: { etapes: ["1986 : de disquette en disquette", "Aujourd'hui : pièces jointes et liens piégés", "Le meilleur antivirus : la prudence"] },
    defi: defiTheorie_("Le bon réflexe.", [tQcm_("Un message inattendu contient une pièce jointe « cadeau.exe ». Que fais-tu ?", ["Je l'ouvre", "Je ne l'ouvre pas et je préviens un adulte", "Je l'envoie à mes amis"], [1])]) }
);


// ===== CartesClavierTexte.gs =====
/**
 * CartesClavierTexte.gs — Albums des modules « Utiliser le clavier » (app "cla") et « Traitement de texte » (app "txt").
 * Même principe que CartesTheorie.gs : une carte = un morceau de matière et un défi corrigé par le serveur (TheorieEngine) ;
 * réussir le défi rend la carte SHINY. Les défis peuvent utiliser les activités propres à ces modules : touche du clavier
 * dessiné, raccourci, frappe, petit document dans AstroTexte. Aucun nom réel de marque, de logiciel ou de police ici.
 * À charger APRÈS CartesTheorie.gs (réutilise ses fonctions tQcm_, tClasser_, tAssocier_, tOrdonner_, tNombre_, defiTheorie_).
 */
MODULES_TOUJOURS_OUVERTS.push("cla-01", "txt-01");

function tTouche_(consigne, codes) { return { type: "touche", consigne: consigne, acceptes: codes }; }
function tRacc_(consigne, combis) { return { type: "raccourci", consigne: consigne, acceptes: combis }; }
function tFrappe_(consigne, modele, precision) { return { type: "frappe", consigne: consigne, modele: modele, precision: precision || 95 }; }
function tDoc_(consigne, depart, verifs) { return { type: "document", consigne: consigne, depart: depart, verifs: verifs }; }

// ============================================================================ Utiliser le clavier (app "cla")
SERIES_CARTES.push(
  { id: "cla-zones", app: "cla", module: "cla-01", nom: "Les zones du clavier", icone: "🗺️", legendaire: "cla-machine-1870" },
  { id: "cla-doigts", app: "cla", module: "cla-02", nom: "Les dix doigts", icone: "🖐️", legendaire: "cla-record" },
  { id: "cla-signes", app: "cla", module: "cla-03", nom: "Majuscules et signes", icone: "@", legendaire: "cla-arobase" },
  { id: "cla-raccourcis", app: "cla", module: "cla-04", nom: "Les raccourcis", icone: "⚡", legendaire: "cla-copier-coller" }
);
CARTES.push(
  // ---------------------------------------------------------------- Les zones
  { id: "cla-entree", app: "cla", serie: "cla-zones", rarete: "commune", nom: "La touche Entrée", icone: "↵",
    theorie: "Entrée valide un choix, envoie un formulaire, et dans un texte commence un nouveau paragraphe. Sur le pavé numérique, il y en a une deuxième.",
    exemple: { etapes: ["Je tape ma réponse", "J'appuie sur Entrée", "La réponse est envoyée"] },
    defi: defiTheorie_("Trouve-la sans hésiter.", [tTouche_("Clique sur une touche Entrée.", ["Enter", "NumpadEnter"])]) },
  { id: "cla-effacer", app: "cla", serie: "cla-zones", rarete: "commune", nom: "Effacer à gauche, à droite", icone: "⌫",
    theorie: "Retour arrière efface le caractère à GAUCHE du curseur ; Suppr efface celui de DROITE (ou l'élément sélectionné, comme un fichier).",
    exemple: { etapes: ["cha|t + Retour arrière → ch|t", "cha|t + Suppr → cha|"] },
    defi: defiTheorie_("Le bon effaceur.", [tQcm_("Le curseur est juste après « b » dans « abc ». Tu appuies sur Retour arrière. Que reste-t-il ?", ["ac", "ab", "bc"], [0])]) },
  { id: "cla-fonction", app: "cla", serie: "cla-zones", rarete: "peu-commune", nom: "Les touches F1 à F12", icone: "🎛️",
    theorie: "Les touches de fonction font des actions spéciales : F1 ouvre l'aide, F2 renomme un fichier, F5 actualise une page, F11 passe en plein écran.",
    exemple: { etapes: ["F1 : aide", "F2 : renommer", "F5 : actualiser", "F11 : plein écran"] },
    defi: defiTheorie_("Quelle touche ?", [tAssocier_("Associe chaque touche à son action.", [["F2", "Renommer"], ["F5", "Actualiser"], ["F1", "Aide"]])]) },
  { id: "cla-pave", app: "cla", serie: "cla-zones", rarete: "rare", nom: "Le pavé numérique", icone: "🔢",
    theorie: "Le pavé numérique, à droite, permet de taper des nombres très vite d'une seule main. Il ne marche que si Verr Num est allumé ; sinon, ses touches servent de flèches.",
    exemple: { etapes: ["Verr Num allumé : 7 8 9", "Verr Num éteint : Début ↑ Pg préc"] },
    defi: defiTheorie_("Allume le pavé.", [tTouche_("Clique sur la touche qui active le pavé numérique.", ["NumLock"])]) },
  { id: "cla-echap", app: "cla", serie: "cla-zones", rarete: "epique", nom: "Échap, la sortie de secours", icone: "🚪",
    theorie: "Échap (en haut à gauche) annule ou referme : un menu ouvert, une fenêtre de dialogue, le plein écran d'une vidéo, une sélection. Pour sortir du plein écran, F11 marche aussi (c'est elle qui met le navigateur en plein écran). En cas de doute : Échap !",
    exemple: { etapes: ["Un menu s'ouvre par erreur", "Échap", "Le menu se referme"] },
    defi: defiTheorie_("Sors de là !", [tTouche_("Une vidéo est en plein écran : clique sur une touche qui en sort.", ["Escape", "F11"])]) },
  { id: "cla-machine-1870", app: "cla", serie: "cla-zones", rarete: "legendaire", nom: "La machine à écrire", icone: "🗜️",
    theorie: "Les dispositions QWERTY puis AZERTY viennent des machines à écrire du XIXe siècle : les lettres fréquentes étaient écartées pour que les tiges de métal ne se bloquent pas. Nos claviers ont gardé cet ordre.",
    exemple: { etapes: ["Années 1870 : machines à écrire à tiges", "Les lettres fréquentes sont écartées", "Ordinateurs : on garde la même disposition"] },
    defi: defiTheorie_("D'où vient le nom ?", [tQcm_("D'où vient le nom « AZERTY » ?", ["Des six premières lettres de la rangée du haut", "Du nom de son inventeur", "D'un mot belge"], [0])]) },

  // ---------------------------------------------------------------- Les dix doigts
  { id: "cla-repos", app: "cla", serie: "cla-doigts", rarete: "commune", nom: "La rangée de repos", icone: "🏠",
    theorie: "Au repos, la main gauche est sur Q S D F et la main droite sur J K L M. Les doigts y reviennent après chaque touche.",
    exemple: { etapes: ["Gauche : Q S D F", "Droite : J K L M", "Pouces : la barre d'espace"] },
    defi: defiTheorie_("À dix doigts !", [tFrappe_("Tape la rangée de repos.", "qsdf jklm qsdf jklm", 90)]) },
  { id: "cla-reliefs", app: "cla", serie: "cla-doigts", rarete: "commune", nom: "Les reliefs F et J", icone: "👆",
    theorie: "Les touches F et J portent un petit relief : les index les retrouvent sans regarder. Le 5 du pavé numérique en a un aussi.",
    exemple: { etapes: ["Index gauche sur F", "Index droit sur J", "Les yeux restent sur l'écran"] },
    defi: defiTheorie_("Sans regarder.", [tTouche_("Clique sur la touche où se pose l'index droit.", ["KeyJ"])]) },
  { id: "cla-colonnes", app: "cla", serie: "cla-doigts", rarete: "peu-commune", nom: "Un doigt par colonne", icone: "🎹",
    theorie: "Chaque doigt s'occupe d'une colonne de touches en biais ; les index en ont deux. Par exemple, le majeur gauche tape E, D et C.",
    exemple: { etapes: ["Majeur gauche : E D C", "Index droit : U J N et Y H", "Auriculaire droit : P M et les signes"] },
    defi: defiTheorie_("Quel doigt ?", [tAssocier_("Associe la touche au doigt.", [["C", "Majeur gauche"], ["U", "Index droit"], ["O", "Annulaire droit"]])]) },
  { id: "cla-posture", app: "cla", serie: "cla-doigts", rarete: "rare", nom: "La bonne posture", icone: "🪑",
    theorie: "Dos droit, pieds à plat, haut de l'écran à hauteur des yeux, avant-bras à l'horizontale, poignets détendus : moins de douleurs, plus d'endurance.",
    exemple: { etapes: ["Dos contre le dossier", "Écran à hauteur des yeux", "Poignets en l'air, détendus"] },
    defi: defiTheorie_("Bonne ou mauvaise ?", [tClasser_("Range ces habitudes.", ["Bonne posture", "Mauvaise posture"], [["Le dos rond, le nez sur l'écran", 1], ["Les pieds à plat sur le sol", 0], ["Les poignets écrasés sur la table", 1], ["L'écran à une longueur de bras", 0]])]) },
  { id: "cla-majopp", app: "cla", serie: "cla-doigts", rarete: "epique", nom: "La Maj opposée", icone: "🔀",
    theorie: "Pour une majuscule, on enfonce la touche Maj avec l'auriculaire de l'AUTRE main que celle qui tape la lettre : Maj droite pour un A, Maj gauche pour un J.",
    exemple: { etapes: ["Lettre à gauche (A) → Maj droite", "Lettre à droite (J) → Maj gauche"] },
    defi: defiTheorie_("Quelle Maj ?", [tTouche_("Tu tapes un « S » majuscule : sur quelle touche Maj appuies-tu ?", ["ShiftRight"])]) },
  { id: "cla-record", app: "cla", serie: "cla-doigts", rarete: "legendaire", nom: "Les champions de vitesse", icone: "🏆",
    theorie: "Les meilleurs dactylographes dépassent 150 mots par minute, sans regarder le clavier. Leur secret : des années d'entraînement régulier et une précision presque parfaite.",
    exemple: { etapes: ["Débutant : 15 mots/min", "Bon élève : 30 mots/min", "Champion : plus de 150 mots/min"] },
    defi: defiTheorie_("Calcule.", [tNombre_("Tu tapes 200 caractères en 2 minutes. Combien de mots par minute ? (1 mot = 5 caractères)", 20, "mots/min")]) },

  // ---------------------------------------------------------------- Majuscules et signes
  { id: "cla-trois", app: "cla", serie: "cla-signes", rarete: "commune", nom: "Trois signes par touche", icone: "3️⃣",
    theorie: "En bas à gauche : la touche seule. En haut : avec Maj. En bas à droite : avec Alt Gr. La touche é 2 @ donne donc é, 2 ou @.",
    exemple: { etapes: ["é : la touche seule", "2 : Maj + la touche", "@ : Alt Gr + la touche"] },
    defi: defiTheorie_("Quel caractère ?", [tQcm_("Que donne Maj + la touche « è 7 » ?", ["è", "7", "rien"], [1])]) },
  { id: "cla-point", app: "cla", serie: "cla-signes", rarete: "commune", nom: "Le point belge", icone: "⏺️",
    theorie: "Sur le clavier AZERTY belge, le point se tape avec Maj + la touche « ; . », dans la rangée du bas. Le point d'interrogation : Maj + « , ? ».",
    exemple: { etapes: ["; : la touche seule", ". : Maj + la touche"] },
    defi: defiTheorie_("Le point !", [tTouche_("Sur quelle touche est le point « . » ?", ["Comma", "NumpadDecimal"])]) },
  { id: "cla-verrmaj", app: "cla", serie: "cla-signes", rarete: "peu-commune", nom: "Verr. Maj, le piège", icone: "🔒",
    theorie: "Verr. Maj bloque les majuscules jusqu'au prochain appui. Un mot de passe refusé ? Regarde d'abord si le voyant Verr. Maj est allumé.",
    exemple: { etapes: ["Verr. Maj allumé : MOTDEPASSE", "Le mot de passe est refusé", "On éteint Verr. Maj et on recommence"] },
    defi: defiTheorie_("Le piège.", [tTouche_("Clique sur la touche qui bloque les majuscules.", ["CapsLock"])]) },
  { id: "cla-mortes", app: "cla", serie: "cla-signes", rarete: "rare", nom: "Les touches mortes", icone: "👻",
    theorie: "La touche ^ n'écrit rien tout de suite : elle attend la voyelle suivante pour faire ê, â, î, ô, û. Avec Maj, elle donne ¨ pour ë, ï, ü.",
    exemple: { etapes: ["^ (rien ne s'affiche)", "puis e", "→ ê"] },
    defi: defiTheorie_("Accents circonflexes.", [tFrappe_("Tape la phrase.", "La fête de la forêt a lieu en août.", 95)]) },
  { id: "cla-euro", app: "cla", serie: "cla-signes", rarete: "epique", nom: "Le signe euro", icone: "€",
    theorie: "Le signe € s'obtient avec Alt Gr + E. En français, on écrit le montant, une espace, puis le symbole : 12,50 €.",
    exemple: { etapes: ["Alt Gr + E", "→ €", "12,50 € (espace avant)"] },
    defi: defiTheorie_("Un prix.", [tTouche_("Sur quelle touche est le € ?", ["KeyE"])]) },
  { id: "cla-arobase", app: "cla", serie: "cla-signes", rarete: "legendaire", nom: "L'arobase de 1971", icone: "📧",
    theorie: "En 1971, un ingénieur choisit le signe @ pour séparer le nom d'une personne et celui de son ordinateur : le premier courrier électronique était né. On lit « arobase ».",
    exemple: { etapes: ["prenom.nom", "@ (Alt Gr + é)", "ecole.be"] },
    defi: defiTheorie_("Une adresse.", [tFrappe_("Tape cette adresse.", "lea.martin@ecole.be", 95)]) },

  // ---------------------------------------------------------------- Les raccourcis
  { id: "cla-copier", app: "cla", serie: "cla-raccourcis", rarete: "commune", nom: "Copier, coller", icone: "📋",
    theorie: "Ctrl+C copie la sélection, Ctrl+V la colle où se trouve le curseur. Ctrl+X coupe (le texte disparaît puis se colle ailleurs).",
    exemple: { etapes: ["Sélectionner", "Ctrl+C", "Placer le curseur", "Ctrl+V"] },
    defi: defiTheorie_("Colle-le !", [tRacc_("Coller", ["Ctrl+V"])]) },
  { id: "cla-annuler", app: "cla", serie: "cla-raccourcis", rarete: "commune", nom: "Le raccourci « Zut ! »", icone: "↶",
    theorie: "Ctrl+Z annule la dernière action (on peut l'utiliser plusieurs fois). Ctrl+Y la rétablit si on a annulé par erreur.",
    exemple: { etapes: ["Oups, j'ai tout effacé", "Ctrl+Z", "Tout est revenu"] },
    defi: defiTheorie_("Annule !", [tRacc_("Annuler", ["Ctrl+Z"])]) },
  { id: "cla-enregistrer", app: "cla", serie: "cla-raccourcis", rarete: "peu-commune", nom: "Ctrl+S, le réflexe", icone: "💾",
    theorie: "Ctrl+S enregistre le document. Prends le réflexe de l'utiliser toutes les quelques minutes : une panne ne te fera plus rien perdre.",
    exemple: { etapes: ["J'écris un paragraphe", "Ctrl+S", "C'est enregistré"] },
    defi: defiTheorie_("Le réflexe.", [tRacc_("Enregistrer", ["Ctrl+S"])]) },
  { id: "cla-alttab", app: "cla", serie: "cla-raccourcis", rarete: "rare", nom: "Alt+Tab", icone: "🔁",
    theorie: "Alt+Tab passe d'une fenêtre ouverte à l'autre : on garde Alt enfoncée et on appuie plusieurs fois sur Tab pour choisir.",
    exemple: { etapes: ["Alt enfoncée", "Tab, Tab…", "On relâche sur la bonne fenêtre"] },
    defi: defiTheorie_("Change de fenêtre.", [tRacc_("Passer à une autre fenêtre (clique sur le clavier dessiné)", ["Alt+Tab"])]) },
  { id: "cla-verrouiller", app: "cla", serie: "cla-raccourcis", rarete: "epique", nom: "Verrouiller sa session", icone: "🔐",
    theorie: "Système+L verrouille la session en une seconde : personne ne peut utiliser ton compte pendant que tu t'éloignes de l'ordinateur.",
    exemple: { etapes: ["Je dois aller au tableau", "Système + L", "Mon compte est protégé"] },
    defi: defiTheorie_("Protège ton compte.", [tRacc_("Verrouiller la session (clique sur le clavier dessiné)", ["Système+L"])]) },
  { id: "cla-copier-coller", app: "cla", serie: "cla-raccourcis", rarete: "legendaire", nom: "L'invention du copier-coller", icone: "✂️",
    theorie: "Couper, copier et coller viennent du travail sur papier : on découpait vraiment les paragraphes aux ciseaux pour les recoller ailleurs. Les informaticiens ont repris l'idée dans les années 1970.",
    exemple: { etapes: ["Avant : ciseaux et colle", "Années 1970 : couper-coller à l'écran", "Aujourd'hui : Ctrl+X, Ctrl+C, Ctrl+V"] },
    defi: defiTheorie_("Retrouve l'ordre.", [tOrdonner_("Dans quel ordre pour déplacer un texte ?", ["Sélectionner le texte", "Ctrl+X", "Placer le curseur à la nouvelle place", "Ctrl+V"], [2, 0, 3, 1])]) }
);

// ============================================================================ Traitement de texte (app "txt")
SERIES_CARTES.push(
  { id: "txt-ecran", app: "txt", module: "txt-01", nom: "L'écran", icone: "🖥️", legendaire: "txt-gutenberg" },
  { id: "txt-caracteres", app: "txt", module: "txt-02", nom: "Les caractères", icone: "🔤", legendaire: "txt-point" },
  { id: "txt-paragraphes", app: "txt", module: "txt-03", nom: "Les paragraphes", icone: "¶", legendaire: "txt-justifie" },
  { id: "txt-pages", app: "txt", module: "txt-05", nom: "Pages et objets", icone: "📄", legendaire: "txt-wysiwyg" }
);
CARTES.push(
  // ---------------------------------------------------------------- L'écran
  { id: "txt-ruban", app: "txt", serie: "txt-ecran", rarete: "commune", nom: "Le ruban", icone: "🎀",
    theorie: "Le ruban regroupe les boutons par onglets (Accueil, Insertion, Mise en page…) et par groupes (Police, Paragraphe, Styles).",
    exemple: { schema: "modules/traitement-texte/contenu/medias/interface.svg", allumer: "#ruban, #onglets", etapes: ["Un onglet", "Son ruban", "Des groupes de boutons"] },
    defi: defiTheorie_("Quel onglet ?", [tAssocier_("Dans quel onglet trouve-t-on…", [["le gras et les alignements", "Accueil"], ["le tableau et l'image", "Insertion"], ["les marges et l'orientation", "Mise en page"]])]) },
  { id: "txt-paragraphe-entree", app: "txt", serie: "txt-ecran", rarete: "commune", nom: "Entrée = paragraphe", icone: "↵",
    theorie: "On n'appuie jamais sur Entrée en fin de ligne : le texte revient tout seul à la ligne. Entrée sert à commencer un nouveau paragraphe.",
    exemple: { etapes: ["Je tape, je tape…", "Le texte revient à la ligne tout seul", "Entrée : nouveau paragraphe"] },
    defi: defiTheorie_("Vrai ou faux ?", [tQcm_("Quand appuie-t-on sur Entrée ?", ["À la fin de chaque ligne", "Pour commencer un nouveau paragraphe", "Pour mettre en gras"], [1])]) },
  { id: "txt-zoom", app: "txt", serie: "txt-ecran", rarete: "peu-commune", nom: "Le zoom", icone: "🔍",
    theorie: "Le zoom (en bas à droite) agrandit l'affichage pour travailler confortablement. Il ne change PAS la taille du texte imprimé.",
    exemple: { schema: "modules/traitement-texte/contenu/medias/interface.svg", allumer: "#zoom", etapes: ["Zoom 150 % : tout paraît plus grand", "L'impression ne change pas"] },
    defi: defiTheorie_("Zoom ou taille ?", [tQcm_("Tu mets le zoom à 200 %. Le texte imprimé sera…", ["deux fois plus grand", "exactement pareil", "deux fois plus petit"], [1])]) },
  { id: "txt-marques", app: "txt", serie: "txt-ecran", rarete: "rare", nom: "Les marques ¶", icone: "¶",
    theorie: "Le bouton ¶ (Afficher tout) montre les caractères invisibles : fins de paragraphe, sauts de page… Idéal pour repérer les Entrée en trop. Ils ne s'impriment jamais.",
    exemple: { etapes: ["Clic sur ¶", "Chaque fin de paragraphe montre ¶", "On repère les paragraphes vides"] },
    defi: defiTheorie_("Invisible ?", [tQcm_("Les marques ¶ s'impriment-elles ?", ["Oui, toujours", "Non, jamais", "Seulement en couleur"], [1])]) },
  { id: "txt-formats", app: "txt", serie: "txt-ecran", rarete: "epique", nom: "Docx, odt ou pdf ?", icone: "🗂️",
    theorie: "Un document se modifie dans son format de traitement de texte (.docx, .odt) ; on l'envoie ou on l'imprime en .pdf, lisible partout et dont la mise en page ne bouge plus.",
    exemple: { etapes: [".odt / .docx : pour continuer à travailler", ".pdf : pour envoyer ou imprimer"] },
    defi: defiTheorie_("Le bon format.", [tClasser_("Quel format ?", ["Pour le modifier encore", "Pour l'envoyer tel quel"], [["Mon travail pas fini", 0], ["Le travail rendu au professeur, qui ne doit plus bouger", 1], ["Le brouillon de mon exposé", 0]])]) },
  { id: "txt-gutenberg", app: "txt", serie: "txt-ecran", rarete: "legendaire", nom: "Les caractères mobiles", icone: "🖨️",
    theorie: "Vers 1450, l'imprimerie à caractères mobiles permet de composer une page avec des lettres en métal réutilisables. Les mots « police », « caractère » et « casse » (majuscule, minuscule) viennent de là.",
    exemple: { etapes: ["Des lettres en métal", "Rangées dans une casse", "Haut de casse = majuscules, bas de casse = minuscules"] },
    defi: defiTheorie_("Haut ou bas ?", [tQcm_("Les lettres « bas de casse », ce sont…", ["les minuscules", "les majuscules", "les chiffres"], [0])]) },

  // ---------------------------------------------------------------- Les caractères
  { id: "txt-selection", app: "txt", serie: "txt-caracteres", rarete: "commune", nom: "Sélectionner vite", icone: "🖱️",
    theorie: "Double-clic : un mot. Triple-clic : un paragraphe. Ctrl+A : tout le document. Maj + flèches : au clavier.",
    exemple: { etapes: ["Double-clic → un mot", "Triple-clic → un paragraphe", "Ctrl+A → tout"] },
    defi: defiTheorie_("Combien de clics ?", [tAssocier_("Associe.", [["Un mot", "Double-clic"], ["Un paragraphe", "Triple-clic"], ["Tout le document", "Ctrl+A"]])]) },
  { id: "txt-gras", app: "txt", serie: "txt-caracteres", rarete: "commune", nom: "G, I, S", icone: "🅶",
    theorie: "Gras (Ctrl+G ou Ctrl+B) pour les mots importants, italique (Ctrl+I) pour les titres d'œuvres et les mots étrangers, souligné (Ctrl+U) avec modération.",
    exemple: { etapes: ["Gras : important", "Italique : titre d'un livre", "Souligné : rarement"] },
    defi: defiTheorie_("Mets en gras.", [tDoc_("Mets le mot « danger » en gras.", "<p>Attention, danger : sol glissant.</p>", [{ type: "format", texte: "danger", prop: "g", valeur: true, message: "« danger » n'est pas en gras." }])]) },
  { id: "txt-taille", app: "txt", serie: "txt-caracteres", rarete: "peu-commune", nom: "La taille en points", icone: "🔠",
    theorie: "La taille des caractères se mesure en points (pt) : 11 ou 12 pt pour le texte, 14 à 20 pt pour les titres, beaucoup plus pour une affiche.",
    exemple: { etapes: ["Texte : 11 pt", "Titre : 16 pt", "Affiche : 48 pt"] },
    defi: defiTheorie_("Agrandis.", [tDoc_("Mets « SOLDES » en taille 48.", "<p>SOLDES</p>", [{ type: "format", texte: "SOLDES", prop: "z", valeur: 48, message: "« SOLDES » n'est pas en taille 48." }])]) },
  { id: "txt-empattement", app: "txt", serie: "txt-caracteres", rarete: "rare", nom: "Avec ou sans empattement", icone: "🦶",
    theorie: "Les polices avec empattement ont de petits pieds au bout des lettres (comme dans les livres) ; les polices sans empattement sont plus simples, très lisibles à l'écran.",
    exemple: { etapes: ["Avec : Romaine, Garamonde", "Sans : Helvète, Moderne", "Machine : comme une machine à écrire"] },
    defi: defiTheorie_("Quelle famille ?", [tClasser_("Range ces polices d'AstroTexte.", ["Avec empattement", "Sans empattement"], [["Romaine", 0], ["Helvète", 1], ["Garamonde", 0], ["Moderne", 1]])]) },
  { id: "txt-pinceau", app: "txt", serie: "txt-caracteres", rarete: "epique", nom: "Le pinceau magique", icone: "🖌️",
    theorie: "« Reproduire la mise en forme » copie la police, la taille, la couleur, le gras… d'un texte, puis les colle sur le texte que tu sélectionnes ensuite.",
    exemple: { etapes: ["Curseur dans le texte modèle", "Clic sur le pinceau", "Sélectionner le texte à transformer"] },
    defi: defiTheorie_("Dans l'ordre.", [tOrdonner_("Remets les étapes dans l'ordre.", ["Placer le curseur dans le texte modèle", "Cliquer sur Reproduire la mise en forme", "Sélectionner le texte à mettre en forme"], [1, 2, 0])]) },
  { id: "txt-point", app: "txt", serie: "txt-caracteres", rarete: "legendaire", nom: "Le point typographique", icone: "📏",
    theorie: "Le point est une très vieille unité d'imprimeur : environ 0,35 mm aujourd'hui. Un texte en 12 pt a donc des lignes d'à peu près 4 mm de haut.",
    exemple: { etapes: ["1 pt ≈ 0,35 mm", "12 pt ≈ 4 mm", "72 pt ≈ 2,5 cm"] },
    defi: defiTheorie_("Calcule.", [tNombre_("Environ combien de points dans 1 pouce (2,54 cm) ? (indice : 1 pt ≈ 0,35 mm)", 72, "pt")]) },

  // ---------------------------------------------------------------- Les paragraphes
  { id: "txt-centrer", app: "txt", serie: "txt-paragraphes", rarete: "commune", nom: "Centrer sans espaces", icone: "⏺️",
    theorie: "On ne centre jamais avec des espaces : le bouton Centrer (Ctrl+E) place le paragraphe exactement au milieu, même si on change le texte ensuite.",
    exemple: { etapes: ["Curseur dans le titre", "Ctrl+E", "Centré au millimètre"] },
    defi: defiTheorie_("Centre le titre.", [tDoc_("Centre le titre « Menu de la cantine ».", "<p>Menu de la cantine</p><p>Lundi : pâtes.</p>", [{ type: "paragraphe", texte: "Menu de la cantine", prop: "al", valeur: "centre", message: "Le titre n'est pas centré." }])]) },
  { id: "txt-listes", app: "txt", serie: "txt-paragraphes", rarete: "commune", nom: "Puces ou numéros ?", icone: "📝",
    theorie: "Liste à puces : des éléments sans ordre (le matériel). Liste numérotée : des étapes dans l'ordre (une recette).",
    exemple: { etapes: ["• une trousse • un cahier", "1. Allumer 2. Ouvrir 3. Écrire"] },
    defi: defiTheorie_("Quelle liste ?", [tClasser_("Puces ou numéros ?", ["Liste à puces", "Liste numérotée"], [["Les ingrédients d'un gâteau", 0], ["Les étapes de la recette", 1], ["Les membres du club", 0], ["Le mode d'emploi d'une imprimante", 1]])]) },
  { id: "txt-interligne", app: "txt", serie: "txt-paragraphes", rarete: "peu-commune", nom: "L'interligne", icone: "↕️",
    theorie: "L'interligne règle l'espace entre les lignes d'un paragraphe : 1 (serré), 1,15 (normal), 1,5 (aéré), 2 (double, pour un brouillon à corriger).",
    exemple: { etapes: ["1 : serré", "1,5 : aéré", "2 : double"] },
    defi: defiTheorie_("Aère le texte.", [tDoc_("Mets ce paragraphe en interligne 2.", "<p>Ce brouillon sera corrigé par le professeur, qui écrira ses remarques entre les lignes.</p>", [{ type: "paragraphe", texte: "Ce brouillon", prop: "il", valeur: 2, message: "Le paragraphe n'est pas en interligne 2." }])]) },
  { id: "txt-retrait", app: "txt", serie: "txt-paragraphes", rarete: "rare", nom: "Le retrait", icone: "⇥",
    theorie: "Le retrait décale tout un paragraphe vers la droite (une citation, un sous-point), sans toucher aux marges de la page. On le voit sur la règle.",
    exemple: { etapes: ["Curseur dans le paragraphe", "Augmenter le retrait", "Le repère bouge sur la règle"] },
    defi: defiTheorie_("Retrait ou marge ?", [tQcm_("Pour décaler UN paragraphe vers la droite, tu changes…", ["les marges de la page", "le retrait du paragraphe", "l'orientation"], [1])]) },
  { id: "txt-vides", app: "txt", serie: "txt-paragraphes", rarete: "epique", nom: "Jamais deux Entrée", icone: "🚫",
    theorie: "Pour aérer, on n'empile pas les paragraphes vides : on règle l'interligne ou l'espacement, et pour une nouvelle page, on insère un saut de page (Ctrl+Entrée).",
    exemple: { etapes: ["Entrée Entrée Entrée…", "Tout se décale dès qu'on écrit au-dessus", "Ctrl+Entrée : un vrai saut de page"] },
    defi: defiTheorie_("Le bon geste.", [tRacc_("Quel raccourci insère un saut de page ?", ["Ctrl+Entrée"])]) },
  { id: "txt-justifie", app: "txt", serie: "txt-paragraphes", rarete: "legendaire", nom: "Le texte justifié", icone: "📰",
    theorie: "Dans les journaux et les livres, le texte est justifié : aligné des deux côtés, en élargissant un peu les espaces entre les mots. Les imprimeurs le faisaient déjà à la main avec des petits morceaux de métal.",
    exemple: { etapes: ["Aligné à gauche : bord droit irrégulier", "Justifié : deux bords bien droits"] },
    defi: defiTheorie_("Justifie.", [tDoc_("Justifie le paragraphe de l'article.", "<p>Hier soir, une étoile filante a traversé le ciel de la Gaume. De nombreux habitants ont pu l'observer pendant quelques secondes.</p>", [{ type: "paragraphe", texte: "Hier soir", prop: "al", valeur: "justifie", message: "Le paragraphe n'est pas justifié." }])]) },

  // ---------------------------------------------------------------- Pages et objets
  { id: "txt-tableau", app: "txt", serie: "txt-pages", rarete: "commune", nom: "Le tableau", icone: "▦",
    theorie: "Insertion › Tableau : on choisit colonnes et lignes. Tab passe à la cellule suivante ; dans la dernière cellule, Tab ajoute une ligne.",
    exemple: { etapes: ["Insertion › Tableau", "3 colonnes × 2 lignes", "Tab pour avancer"] },
    defi: defiTheorie_("Un petit tableau.", [tDoc_("Insère un tableau de 2 colonnes et 2 lignes.", "<p>Mes notes</p>", [{ type: "tableau", lignes: 2, colonnes: 2, message: "Il n'y a pas de tableau de 2 colonnes et 2 lignes." }])]) },
  { id: "txt-image", app: "txt", serie: "txt-pages", rarete: "commune", nom: "L'image", icone: "🖼️",
    theorie: "Insertion › Image. Un clic sur l'image fait apparaître l'onglet Image : taille et position. Attention aux droits d'auteur des images trouvées en ligne.",
    exemple: { etapes: ["Insertion › Image", "Clic sur l'image", "Onglet Image : taille, position"] },
    defi: defiTheorie_("Illustre.", [tDoc_("Insère l'image du soleil.", "<p>La météo du jour</p>", [{ type: "image", src: "soleil", message: "Il n'y a pas d'image du soleil." }])]) },
  { id: "txt-marges", app: "txt", serie: "txt-pages", rarete: "peu-commune", nom: "Les marges", icone: "⊡",
    theorie: "Les marges sont les bords blancs de la page (2,5 cm par défaut). On les règle dans Mise en page › Marges ; elles apparaissent en gris sur la règle.",
    exemple: { etapes: ["Normales : 2,5 cm", "Étroites : 1,27 cm", "Larges : 5 cm à gauche et à droite"] },
    defi: defiTheorie_("Où ?", [tQcm_("Dans quel onglet règle-t-on les marges ?", ["Accueil", "Insertion", "Mise en page"], [2])]) },
  { id: "txt-paysage", app: "txt", serie: "txt-pages", rarete: "rare", nom: "Portrait ou paysage", icone: "🔄",
    theorie: "Portrait : la page est debout (lettres, travaux). Paysage : la page est couchée (affiches, grands tableaux, frises du temps).",
    exemple: { etapes: ["Portrait : debout", "Paysage : couché"] },
    defi: defiTheorie_("Couche la page.", [tDoc_("Mets la page en orientation paysage.", "<p>Frise du temps</p>", [{ type: "page", prop: "orientation", valeur: "paysage", message: "La page n'est pas en paysage." }])]) },
  { id: "txt-pied", app: "txt", serie: "txt-pages", rarete: "epique", nom: "En-tête et pied de page", icone: "🦶",
    theorie: "L'en-tête et le pied de page se répètent sur chaque page : on y met son nom, sa classe, le titre du travail et les numéros de page.",
    exemple: { etapes: ["En-tête : Nom, classe", "Pied de page : Page 1, Page 2…"] },
    defi: defiTheorie_("Signe ta page.", [tDoc_("Écris « Classe 3B » dans l'en-tête.", "<p>Mon travail</p>", [{ type: "page", prop: "entete", valeur: "Classe 3B", message: "L'en-tête ne contient pas « Classe 3B »." }])]) },
  { id: "txt-wysiwyg", app: "txt", serie: "txt-pages", rarete: "legendaire", nom: "Ce que tu vois…", icone: "👀",
    theorie: "Dans les années 1970, des chercheurs créent les premiers traitements de texte « WYSIWYG » : « ce que tu vois est ce que tu obtiens ». L'écran montre enfin la page telle qu'elle sera imprimée.",
    exemple: { etapes: ["Avant : des codes à l'écran", "WYSIWYG : la vraie page à l'écran", "Aperçu avant impression pour vérifier"] },
    defi: defiTheorie_("Avant d'imprimer.", [tQcm_("Que fais-tu avant d'imprimer un travail ?", ["Je vérifie l'aperçu avant impression", "J'augmente le zoom", "J'appuie sur Échap"], [0])]) }
);


// ===== CartesPresentations.gs =====
/**
 * CartesPresentations.gs — Album du module « Présentations » (app "dia", logiciel AstroDiapo).
 * Même principe que CartesTheorie.gs : une carte = un morceau de matière et un défi corrigé par le serveur (TheorieEngine) ;
 * réussir le défi rend la carte SHINY. Les défis peuvent utiliser une petite présentation dans AstroDiapo.
 * Aucun nom réel de marque, de logiciel ou de police ici.
 * À charger APRÈS CartesTheorie.gs (réutilise ses fonctions tQcm_, tClasser_, tAssocier_, tOrdonner_, defiTheorie_).
 */
MODULES_TOUJOURS_OUVERTS.push("dia-01");

var SCHEMA_DIA_ = "modules/presentations/contenu/medias/interface.svg";
function tDia_(consigne, depart, verifs) { return { type: "diaporama", consigne: consigne, depart: depart, verifs: verifs }; }
function planDia_(diapos, theme) { return { theme: theme || "neutre", diapos: diapos }; }

SERIES_CARTES.push(
  { id: "dia-ecran", app: "dia", module: "dia-01", nom: "L'écran et les diapositives", icone: "🗔", legendaire: "dia-lanterne" },
  { id: "dia-texte", app: "dia", module: "dia-02", nom: "Le texte qui se lit", icone: "🔠", legendaire: "dia-six" },
  { id: "dia-design", app: "dia", module: "dia-03", nom: "Couleurs, images et mouvements", icone: "🎨", legendaire: "dia-contraste" },
  { id: "dia-scene", app: "dia", module: "dia-05", nom: "En scène !", icone: "🎤", legendaire: "dia-trac" }
);
CARTES.push(
  // ---------------------------------------------------------------- L'écran et les diapositives
  { id: "dia-miniatures", app: "dia", serie: "dia-ecran", rarete: "commune", nom: "Le volet des miniatures", icone: "🎞️",
    theorie: "À gauche, toutes les diapositives en petit. Un clic en ouvre une ; on les glisse pour changer leur ordre ; clic droit pour dupliquer, supprimer ou masquer.",
    exemple: { schema: SCHEMA_DIA_, allumer: "#miniatures", etapes: ["Clic : ouvrir", "Glisser : déplacer", "Clic droit : dupliquer, supprimer"] },
    defi: defiTheorie_("Range-les.", [tDia_("Mets « Introduction » en première position.", planDia_([{ disp: "titre-contenu", titre: "Conclusion" }, { disp: "titre-contenu", titre: "Introduction" }]),
      [{ type: "titreDiapo", diapo: 0, texte: "Introduction", message: "« Introduction » n'est pas la première diapositive." }])]) },
  { id: "dia-espace", app: "dia", serie: "dia-ecran", rarete: "commune", nom: "L'espace réservé", icone: "⬚",
    theorie: "Un cadre en pointillés « Cliquez pour ajouter un titre » attend ton texte. Un clic dedans pour écrire ; vide, il n'apparaît pas pendant le diaporama.",
    exemple: { schema: SCHEMA_DIA_, allumer: "#espace-titre", etapes: ["Clic dans le cadre", "J'écris", "Vide : invisible en diaporama"] },
    defi: defiTheorie_("Écris le titre.", [tDia_("Écris le titre « Mon exposé » sur la diapositive.", planDia_([{ disp: "titre" }]),
      [{ type: "titreDiapo", diapo: 0, texte: "Mon exposé", message: "Le titre n'est pas « Mon exposé »." }])]) },
  { id: "dia-disposition", app: "dia", serie: "dia-ecran", rarete: "peu-commune", nom: "Les dispositions", icone: "▦",
    theorie: "La disposition place les cadres de la diapositive : titre, titre et contenu, deux contenus, titre seul, en-tête de section ou vide. On la change avec Accueil › Disposition.",
    exemple: { etapes: ["Titre : la première diapositive", "Titre et contenu : la plus courante", "Deux contenus : comparer"] },
    defi: defiTheorie_("Change la disposition.", [tDia_("Donne à cette diapositive la disposition « Deux contenus ».", planDia_([{ disp: "titre-contenu", titre: "Chat ou chien ?" }]),
      [{ type: "disposition", diapo: 0, valeur: "deux-contenus", message: "La disposition n'est pas « Deux contenus »." }])]) },
  { id: "dia-f5", app: "dia", serie: "dia-ecran", rarete: "rare", nom: "F5 et Échap", icone: "▶",
    theorie: "F5 lance le diaporama depuis la première diapositive, Maj+F5 depuis celle qui est affichée. Clic, Espace ou → pour avancer, ← pour revenir, Échap pour quitter.",
    exemple: { etapes: ["F5 : depuis le début", "Maj+F5 : depuis ici", "Échap : je quitte"] },
    defi: defiTheorie_("Quelle touche ?", [tAssocier_("Associe.", [["F5", "Depuis le début"], ["Maj+F5", "Depuis la diapositive affichée"], ["Échap", "Quitter le diaporama"]])]) },
  { id: "dia-formats", app: "dia", serie: "dia-ecran", rarete: "epique", nom: "Pptx, odp ou pdf ?", icone: "🗂️",
    theorie: "On travaille dans le format du logiciel de présentation (.pptx ou .odp, le format libre). Le .pdf s'ouvre partout, mais sans animations ni transitions : c'est la copie de secours.",
    exemple: { etapes: [".pptx / .odp : je modifie", ".pdf : copie de secours, sans animations"] },
    defi: defiTheorie_("Le bon format.", [tClasser_("Quel format ?", ["Pour continuer à la modifier", "Copie de secours qui s'ouvre partout"], [["Mon exposé pas fini", 0], ["La version à garder sur une clé, au cas où", 1], ["Le brouillon à montrer au professeur", 0]])]) },
  { id: "dia-lanterne", app: "dia", serie: "dia-ecran", rarete: "legendaire", nom: "La lanterne magique", icone: "🏮",
    theorie: "Dès le XVIIe siècle, la lanterne magique projette des images peintes sur verre. Puis viennent les diapositives photo, le rétroprojecteur et ses transparents, et enfin les logiciels de présentation des années 1980.",
    exemple: { etapes: ["Lanterne magique : images sur verre", "Diapositives photo", "Rétroprojecteur", "Logiciel de présentation"] },
    defi: defiTheorie_("Dans l'ordre.", [tOrdonner_("Remets ces inventions dans l'ordre.", ["Lanterne magique", "Diapositives photo", "Rétroprojecteur", "Logiciel de présentation"], [2, 0, 3, 1])]) },

  // ---------------------------------------------------------------- Le texte qui se lit
  { id: "dia-puces", app: "dia", serie: "dia-texte", rarete: "commune", nom: "Les puces", icone: "•",
    theorie: "Dans le contenu, chaque Entrée crée une nouvelle puce. Une puce = une idée, en quelques mots-clés.",
    exemple: { etapes: ["J'écris une idée", "Entrée : nouvelle puce", "Quelques mots, pas des phrases"] },
    defi: defiTheorie_("Écris deux puces.", [tDia_("Écris les puces « Le Soleil » et « La Lune ».", planDia_([{ disp: "titre-contenu", titre: "Le ciel" }]),
      [{ type: "puce", texte: "Le Soleil", niv: 0, message: "Il manque la puce « Le Soleil »." }, { type: "puce", texte: "La Lune", niv: 0, message: "Il manque la puce « La Lune »." }])]) },
  { id: "dia-niveaux", app: "dia", serie: "dia-texte", rarete: "commune", nom: "Tab et Maj+Tab", icone: "⇥",
    theorie: "Tab au début d'une puce la fait descendre d'un niveau : elle devient une sous-puce, plus petite et décalée. Maj+Tab la fait remonter.",
    exemple: { etapes: ["Fruits", "  Tab → – Pomme", "  Maj+Tab → retour au niveau 1"] },
    defi: defiTheorie_("Une sous-puce.", [tDia_("Fais de « Pomme » une sous-puce de « Fruits ».", planDia_([{ disp: "titre-contenu", titre: "Mon goûter", contenu: ["Fruits", "Pomme"] }]),
      [{ type: "puce", texte: "Pomme", niv: 1, message: "« Pomme » n'est pas une sous-puce." }, { type: "puce", texte: "Fruits", niv: 0, garde: true, message: "« Fruits » doit rester au premier niveau." }])]) },
  { id: "dia-taille", app: "dia", serie: "dia-texte", rarete: "peu-commune", nom: "24 points minimum", icone: "🔍",
    theorie: "Pour être lu du fond de la classe, le texte fait au moins 24 points, les titres 32 à 44. Si tout ne rentre pas, il y a trop de texte : on coupe, on ne rétrécit pas !",
    exemple: { etapes: ["Texte : 24 pt ou plus", "Titres : 32 à 44 pt", "Trop long ? On coupe"] },
    defi: defiTheorie_("Agrandis.", [tDia_("Mets tout le contenu en taille 28.", planDia_([{ disp: "titre-contenu", titre: "Horaire", contenu: ["Lundi : piscine", "Mardi : musée"], taille: 12 }]),
      [{ type: "tailleMin", titre: "Horaire", valeur: 28, message: "Un texte fait moins de 28 points." }])]) },
  { id: "dia-motscles", app: "dia", serie: "dia-texte", rarete: "rare", nom: "Des mots-clés", icone: "🗝️",
    theorie: "Le public ne peut pas lire une longue phrase et t'écouter en même temps. Sur la diapositive : des mots-clés. Les explications, c'est toi qui les dis.",
    exemple: { etapes: ["Avant : « Les abeilles fabriquent le miel dans la ruche… »", "Après : « Fabriquent le miel »"] },
    defi: defiTheorie_("Lequel est le mieux ?", [tQcm_("Quelle puce est la meilleure ?", ["Les baleines sont des mammifères qui vivent dans l'océan et respirent de l'air", "Mammifères marins", "BALEINES = MAMMIFÈRES QUI VIVENT DANS L'OCÉAN"], [1])]) },
  { id: "dia-majuscules", app: "dia", serie: "dia-texte", rarete: "epique", nom: "Pas tout en majuscules", icone: "🔡",
    theorie: "Une phrase en MAJUSCULES se lit plus lentement : toutes les lettres ont la même hauteur, l'œil ne reconnaît plus la forme des mots. Pour faire ressortir un mot, le gras suffit.",
    exemple: { etapes: ["DIFFICILE À LIRE", "Facile à lire", "Un mot important en gras"] },
    defi: defiTheorie_("Fais ressortir.", [tDia_("Mets « interdit » en gras.", planDia_([{ disp: "titre-contenu", titre: "Sécurité", contenu: ["Courir est interdit"] }]),
      [{ type: "format", texte: "interdit", prop: "g", valeur: true, message: "« interdit » n'est pas en gras." }])]) },
  { id: "dia-six", app: "dia", serie: "dia-texte", rarete: "legendaire", nom: "La règle du 6 × 6", icone: "6️⃣",
    theorie: "Six puces au maximum par diapositive, environ six mots par puce. Une diapositive trop chargée est une diapositive que personne ne lit. Une idée par diapositive !",
    exemple: { etapes: ["6 puces maximum", "6 mots environ par puce", "1 idée par diapositive"] },
    defi: defiTheorie_("Allège.", [tDia_("Supprime des puces pour qu'il en reste six au maximum.", planDia_([{ disp: "titre-contenu", titre: "Mes loisirs", contenu: ["Football", "Lecture", "Dessin", "Piano", "Jeux de société", "Natation", "Cuisine", "Randonnée"] }]),
      [{ type: "nbPuces", titre: "Mes loisirs", max: 6, min: 1, message: "Il y a plus de six puces." }])]) },

  // ---------------------------------------------------------------- Couleurs, images et mouvements
  { id: "dia-theme", app: "dia", serie: "dia-design", rarete: "commune", nom: "Le thème", icone: "🎨",
    theorie: "Création › Thèmes : les mêmes couleurs, polices et décor sur toutes les diapositives. Un seul thème pour toute la présentation, c'est plus professionnel.",
    exemple: { etapes: ["Création › galerie des thèmes", "Un clic : tout change", "Un seul thème"] },
    defi: defiTheorie_("Applique un thème.", [tDia_("Applique le thème « Aurore ».", planDia_([{ disp: "titre", titre: "Le désert" }]),
      [{ type: "theme", valeur: "aurore", message: "Le thème « Aurore » n'est pas appliqué." }])]) },
  { id: "dia-image", app: "dia", serie: "dia-design", rarete: "commune", nom: "L'image qui explique", icone: "🖼️",
    theorie: "Une photo, un schéma ou une carte expliquent mieux qu'un long texte. On évite l'image « pour faire joli » qui distrait le public.",
    exemple: { etapes: ["Insertion › Images", "Glisser pour placer", "Poignées pour la taille"] },
    defi: defiTheorie_("Illustre.", [tDia_("Insère l'image de la planète.", planDia_([{ disp: "titre-contenu", titre: "Saturne", contenu: ["Des anneaux de glace"] }]),
      [{ type: "objet", objet: "image", src: "planete", message: "Il n'y a pas d'image de planète." }])]) },
  { id: "dia-transition", app: "dia", serie: "dia-design", rarete: "peu-commune", nom: "Une seule transition", icone: "◐",
    theorie: "Une transition fait passer d'une diapositive à l'autre. On en choisit une, sobre, et on l'applique partout : le public regarde le contenu, pas les effets.",
    exemple: { etapes: ["Transitions › Fondu", "Appliquer partout", "★ à côté des miniatures"] },
    defi: defiTheorie_("Partout pareil.", [tDia_("Donne la transition « Fondu » à toutes les diapositives.", planDia_([{ disp: "titre", titre: "Les oiseaux" }, { disp: "titre-contenu", titre: "Le merle" }]),
      [{ type: "transition", tous: true, valeur: "fondu", message: "Toutes les diapositives n'ont pas la transition « Fondu »." }])]) },
  { id: "dia-animation", app: "dia", serie: "dia-design", rarete: "rare", nom: "L'animation qui révèle", icone: "✨",
    theorie: "Une animation fait apparaître un objet au bon moment : la réponse d'une devinette, l'étape suivante d'un schéma. Le numéro à côté de l'objet donne son ordre.",
    exemple: { etapes: ["Sélectionner l'objet", "Animations › Fondu", "Numéro 1 : il apparaît au premier clic"] },
    defi: defiTheorie_("Le suspense.", [tDia_("Anime la réponse « 42 » avec l'effet « Fondu ».", planDia_([{ disp: "titre-contenu", titre: "Devinette", contenu: ["6 × 7 = ?"], objets: [{ t: "texte", role: "libre", texte: "42", x: 40, y: 70, l: 20, h: 14 }] }]),
      [{ type: "animation", texte: "42", effet: "fondu", message: "« 42 » n'a pas l'animation « Fondu »." }])]) },
  { id: "dia-droits", app: "dia", serie: "dia-design", rarete: "epique", nom: "Les droits de l'image", icone: "©️",
    theorie: "Une image trouvée en ligne a un auteur. On choisit des images libres de droits (ou ses propres photos) et on cite la source sur la diapositive « Sources ».",
    exemple: { etapes: ["Image libre de droits", "ou ma propre photo", "Source citée à la fin"] },
    defi: defiTheorie_("Que faire ?", [tQcm_("Tu as trouvé une belle photo sur un site. Tu…", ["la copies sans rien dire", "vérifies qu'elle est libre de droits et cites la source", "la recadres pour qu'on ne la reconnaisse pas"], [1])]) },
  { id: "dia-contraste", app: "dia", serie: "dia-design", rarete: "legendaire", nom: "Le contraste", icone: "🌓",
    theorie: "Le texte doit trancher sur le fond : foncé sur clair, ou clair sur foncé. Jaune sur blanc ou rouge sur vert, c'est illisible… surtout avec un projecteur qui pâlit les couleurs.",
    exemple: { etapes: ["Bleu marine sur blanc : lisible", "Blanc sur ardoise : lisible", "Jaune sur blanc : illisible"] },
    defi: defiTheorie_("Rends lisible.", [tDia_("Le texte disparaît dans le fond : rends tout le texte lisible.", planDia_([{ disp: "titre-contenu", titre: "La nuit", contenu: ["Les étoiles", "La Lune"], fond: "#1f2937" }]),
      [{ type: "contraste", titre: "La nuit", min: 4.5, message: "Un texte ne se lit pas bien sur le fond." }])]) },

  // ---------------------------------------------------------------- En scène !
  { id: "dia-structure", app: "dia", serie: "dia-scene", rarete: "commune", nom: "Le plan de l'exposé", icone: "🧭",
    theorie: "Titre, sommaire, une diapositive par idée, conclusion, sources, « Merci ! Des questions ? ». Le public sait toujours où il en est.",
    exemple: { etapes: ["Titre", "Sommaire", "Développement", "Conclusion", "Sources"] },
    defi: defiTheorie_("Dans l'ordre.", [tOrdonner_("Remets les parties dans l'ordre.", ["Titre", "Sommaire", "Développement", "Conclusion", "Sources"], [3, 1, 4, 0, 2])]) },
  { id: "dia-notes", app: "dia", serie: "dia-scene", rarete: "commune", nom: "Les notes", icone: "📝",
    theorie: "Sous la diapositive, le volet des notes garde ce que tu vas dire : explications, chiffres, transitions. Le public ne les voit pas.",
    exemple: { schema: SCHEMA_DIA_, allumer: "#notes", etapes: ["Clic dans « Cliquez pour ajouter des notes »", "J'écris mes idées", "Le public ne les voit pas"] },
    defi: defiTheorie_("Prépare ta phrase.", [tDia_("Dans les notes, écris « Saluer la classe ».", planDia_([{ disp: "titre", titre: "Mon exposé" }]),
      [{ type: "notes", diapo: 0, texte: "Saluer la classe", message: "Les notes ne contiennent pas « Saluer la classe »." }])]) },
  { id: "dia-masquer", app: "dia", serie: "dia-scene", rarete: "peu-commune", nom: "La diapositive masquée", icone: "🚫",
    theorie: "Une diapositive masquée reste dans le fichier, mais le diaporama la saute. Idéal pour un « bonus » qu'on montre seulement s'il reste du temps.",
    exemple: { etapes: ["Diaporama › Masquer la diapositive", "Miniature grisée, numéro barré", "Le diaporama la saute"] },
    defi: defiTheorie_("Cache le bonus.", [tDia_("Masque la diapositive « Bonus ».", planDia_([{ disp: "titre", titre: "Les requins" }, { disp: "titre-seul", titre: "Bonus" }]),
      [{ type: "masquee", titre: "Bonus", valeur: true, message: "« Bonus » n'est pas masquée." }])]) },
  { id: "dia-minute", app: "dia", serie: "dia-scene", rarete: "rare", nom: "Une minute par diapositive", icone: "⏱️",
    theorie: "Compte environ une minute par diapositive. Pour un exposé de 5 minutes : 5 ou 6 diapositives, pas 20. Entraîne-toi avec un chronomètre.",
    exemple: { etapes: ["5 minutes d'exposé", "≈ 5 à 6 diapositives", "Entraînement chronométré"] },
    defi: defiTheorie_("Combien ?", [tQcm_("Ton exposé dure 6 minutes. Combien de diapositives environ ?", ["2", "6", "25"], [1])]) },
  { id: "dia-regard", app: "dia", serie: "dia-scene", rarete: "epique", nom: "Regarder le public", icone: "👀",
    theorie: "On ne lit pas ses diapositives dos à la classe : on regarde le public, on parle fort et lentement. Les diapositives aident le public, les notes t'aident toi.",
    exemple: { etapes: ["Face au public", "Voix forte et lente", "Un coup d'œil aux notes si besoin"] },
    defi: defiTheorie_("Bonne attitude ?", [tClasser_("Classe ces attitudes.", ["À faire", "À éviter"], [["Regarder la classe", 0], ["Lire l'écran, dos au public", 1], ["Parler lentement", 0], ["Mâcher un chewing-gum", 1]])]) },
  { id: "dia-trac", app: "dia", serie: "dia-scene", rarete: "legendaire", nom: "Dompter le trac", icone: "🎤",
    theorie: "Le trac est normal : même les grands orateurs l'ont. Il diminue quand on s'est entraîné à voix haute, qu'on connaît sa première phrase par cœur et qu'on respire calmement avant de commencer.",
    exemple: { etapes: ["S'entraîner à voix haute", "Connaître sa première phrase", "Respirer avant de commencer"] },
    defi: defiTheorie_("Contre le trac.", [tQcm_("Qu'est-ce qui aide le plus contre le trac ?", ["S'être entraîné à voix haute", "Écrire tout son texte sur les diapositives", "Parler très vite pour finir plus tôt"], [0])]) }
);


// ===== Theorie.gs =====
// Theorie.gs — Modules « Le matériel » (mat-…), « Logiciels et systèmes d'exploitation » (log-…), « Utiliser le clavier » (cla-…)
// « Traitement de texte » (txt-…) et « Présentations » (dia-…) : correction côté serveur.
// Activités : QCM, associer, classer, remettre dans l'ordre, légender un schéma, nombre, configurateur, explorateur de
// fichiers simulé, gestionnaire des tâches simulé. Le moteur (TheorieEngine.gs) est une COPIE AUTOMATIQUE de
// modules/theorie/js/moteur/theorie-engine.js (tools/sync-engine.js).
// Les vrais corrigés des formatifs et des sommatifs vivent dans les onglets cachés « Matériel - Corrigés » et
// « Logiciels - Corrigés » (une ligne par exercice), remplis par le fichier privé Import-corriges-theorie.gs.
// Le dépôt public ne contient que les énoncés, sans les solutions.
// Onglets : « Matériel - Formatif », « Matériel - Progression »… mêmes colonnes que leurs équivalents du tableur (Code.gs).

var THEORIE_FORMATIFS = {};
var THEORIE_SOMMATIFS = {};
var SOURCE_THEORIE = { source: "vide", erreurs: [] };

var APPS_THEORIE = ["mat", "log", "cla", "txt", "dia"];
function estExerciceTheorie(exId) { return /^(mat|log|cla|txt|dia)-/.test(String(exId || "")); }
function estAppTheorie(app) { return APPS_THEORIE.indexOf(String(app || "")) >= 0; }
function ongletsTheorie(exId) { return ONGLETS_MODULES[moduleDe(exId)]; } // Code.gs

function lireCorrigesTheorie() {
  var toutes = [];
  APPS_THEORIE.forEach(function (m) {
    var sh = classeur().getSheetByName(ONGLETS_MODULES[m].corriges);
    if (!sh || sh.getLastRow() < 2) return;
    sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().forEach(function (l) {
      if (String(l[0]).trim()) toutes.push([String(l[0]).trim(), String(l[1]).trim().toLowerCase(), String(l[3])]);
    });
  });
  return toutes;
}

function chargerExercicesTheorie() {
  var c = cacheScript(), lignesC = null;
  if (c) { var v = c.get("corriges_theorie"); if (v) try { lignesC = JSON.parse(v); } catch (e) { lignesC = null; } }
  if (!lignesC) {
    lignesC = lireCorrigesTheorie();
    if (c) try { c.put("corriges_theorie", JSON.stringify(lignesC), 120); } catch (e) { /* trop gros : pas de cache */ }
  }
  var f = {}, so = {}, erreurs = [];
  lignesC.forEach(function (l) {
    var ex;
    try { ex = JSON.parse(l[2]); } catch (e) { erreurs.push(l[0] + " : JSON illisible"); return; }
    if (!ex || !ex.taches || !ex.taches.length) { erreurs.push(l[0] + " : tâches manquantes"); return; }
    if (l[1] === "formatif") f[l[0]] = ex; else if (l[1] === "sommatif") so[l[0]] = ex; else erreurs.push(l[0] + " : type inconnu (formatif ou sommatif)");
  });
  // Tests et démonstration locale : corrigés privés générés par tools/corriges-theorie.js (jamais publiés)
  if (!Object.keys(f).length && !Object.keys(so).length && typeof THEORIE_FORMATIFS_PRIVES !== "undefined") {
    f = THEORIE_FORMATIFS_PRIVES; so = typeof THEORIE_SOMMATIFS_PRIVES !== "undefined" ? THEORIE_SOMMATIFS_PRIVES : {};
    SOURCE_THEORIE = { source: "local", erreurs: erreurs };
  } else SOURCE_THEORIE = { source: Object.keys(f).length || Object.keys(so).length ? "classeur" : "vide", erreurs: erreurs };
  THEORIE_FORMATIFS = f; THEORIE_SOMMATIFS = so;
  // Les épreuves rejoignent la liste commune des sommatifs (un seul sommatif actif à la fois, choisi par le professeur)
  Object.keys(so).forEach(function (id) { var e = {}; Object.keys(so[id]).forEach(function (k) { e[k] = so[id][k]; }); e.moteur = "theorie"; SOMMATIFS[id] = e; });
}

/** Écrit des formatifs et sommatifs dans les onglets « Matériel - Corrigés » / « Logiciels - Corrigés » (fichier privé d'import). */
function importerCorrigesTheorie(formatifs, sommatifs) {
  var n = 0;
  [["formatif", formatifs || {}], ["sommatif", sommatifs || {}]].forEach(function (x) {
    Object.keys(x[1]).forEach(function (id) {
      if (!estExerciceTheorie(id)) throw new Error("Identifiant inattendu (mat-…, log-…, cla-…, txt-… ou dia-… attendu) : " + id);
      var nom = ongletsTheorie(id).corriges, sh = onglet(nom), existant = 0;
      lignes(nom).forEach(function (l, i) { if (String(l[0]) === id) existant = i + 2; });
      var ex = x[1][id];
      var ligne = [id, x[0], ex.titre || "", JSON.stringify(ex), new Date()];
      if (existant) sh.getRange(existant, 1, 1, 5).setValues([ligne]); else sh.appendRow(ligne);
      oublier(nom);
      proteger(sh);
      n++;
    });
  });
  oublierCorriges();
  return n;
}

function corrigerTheorie(taches, reponses, opts) {
  var propres = TheorieEngine.nettoyerReponses(taches, reponses);
  var res = TheorieEngine.gradeAll(taches, propres, opts || {});
  // Même forme que la correction du tableur et du web (detailCorrection, reponseWeb)
  return {
    total: res.score, max: res.max,
    results: res.details.map(function (d) {
      return { id: d.id, ok: d.ok, points: d.score, max: d.points, value: "", resume: d.ok ? "ok" : String(d.message || "").slice(0, 200), conseils: d.ok ? [] : [d.message || "À revoir."], message: d.message || "", type: "theorie" };
    }),
  };
}

function exigerCorrigeTheorie(ex) {
  var champs = TheorieEngine.champsSolution();
  // La frappe n'a rien de secret : le texte modèle est affiché à l'élève (critère = précision et vitesse).
  var manque = ex.taches.some(function (t) { return !t.type || (t.type !== "frappe" && !champs.some(function (k) { return k !== "astuce" && t[k] !== undefined; })); });
  if (manque) throw new ErreurUtilisateur("Les corrigés de cet exercice ne sont pas encore dans le classeur : préviens ton professeur (onglet « … - Corrigés » du module).");
}

function actionTheorieFormatifSoumettre(req) {
  var u = exigerEleve(req);
  var ex = THEORIE_FORMATIFS[req.exId];
  if (!ex) throw new ErreurUtilisateur("Exercice inconnu, ou corrigé pas encore dans le classeur.");
  exigerCorrigeTheorie(ex);
  var correction = corrigerTheorie(ex.taches, req.reponses);
  var idEnvoi = idEnvoiPropre(req.idEnvoi);
  var ongletF = ongletsTheorie(req.exId).formatif;
  return avecEleve(u, function () {
    var deja = u.role === "eleve" ? ligneEnvoi(ongletF, COL.FORMATIF_ID, idEnvoi) : null;
    if (deja) return reponseWeb(correction, Number(deja[7]) || 0, String(deja[10]).toUpperCase() === "OUI", Number(deja[6]) || 1, 0);
    var prog = progressionFormatif(u.code)[req.exId] || { essais: 0, indice: false, valide: false, score: 0 };
    var cfg = lireConfig();
    var essaisMax = essaisPermis(cfg, u.code, req.exId);
    if (u.role === "eleve" && essaisMax && prog.essais >= essaisMax) {
      throw new ErreurUtilisateur("Tu as utilisé tes " + essaisMax + " essais pour ce formatif. Ton meilleur score est gardé. Si tu veux réessayer, demande à ton professeur.");
    }
    var penalite = prog.indice ? Number(String(cfg.PenaliteIndice || "0.5").replace(",", ".")) : 0;
    var valide = correction.total === correction.max;
    var score = valide ? Math.max(0, correction.total - penalite) : correction.total;
    var essai = prog.essais + 1;
    if (u.role === "eleve") {
      ajouterLigne(ongletF, [new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, req.exId, essai, score, correction.max,
        prog.indice ? "OUI" : "NON", valide ? "OUI" : "NON", detailCorrection(correction), idEnvoi]);
    }
    var r = reponseWeb(correction, score, valide, essai, valide ? penalite : 0); // Web.gs (même forme de réponse)
    r.essaisMax = essaisMax;
    // Album du module (Boosters.gs) : premier formatif réussi = booster (premium si du premier coup sans indice)
    r.gains = valide && !prog.valide && u.role === "eleve" ? gainsReussite(u, req.exId, essai === 1 && !prog.indice ? "premium" : "formatif") : [];
    return r;
  });
}

function actionTheorieFormatifIndice(req) {
  var u = exigerEleve(req);
  var ex = THEORIE_FORMATIFS[req.exId];
  if (!ex) throw new ErreurUtilisateur("Exercice inconnu.");
  if (u.role === "eleve") {
    avecEleve(u, function () {
      var prog = progressionFormatif(u.code)[req.exId];
      if (!prog || !prog.indice) {
        ajouterLigne(ongletsTheorie(req.exId).formatif, [new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, req.exId, prog ? prog.essais : 0, prog ? prog.score : 0,
          ex.taches.reduce(function (s, t) { return s + (t.points || 1); }, 0), "OUI", "NON", "Indice débloqué"]);
      }
    });
  }
  return { ok: true, indice: ex.indice || "Relis la leçon et la consigne attentivement." };
}

// Entraînements (publics, sans enjeu) : le serveur recorrige avant d'écrire « réussi ».
function actionTheorieEntrainementValider(req) {
  var u = exigerEleve(req);
  var ex = typeof THEORIE_ENTRAINEMENTS !== "undefined" ? THEORIE_ENTRAINEMENTS[String(req.exId || "")] : null;
  if (!ex) throw new ErreurUtilisateur("Entraînement inconnu.");
  var correction = corrigerTheorie(ex.taches, req.reponses);
  var reussi = correction.total === correction.max;
  if (u.role !== "eleve") return { ok: true, enregistre: false, reussi: reussi, score: correction.total, max: correction.max, gains: [], remediation: [] };
  var idEnvoi = idEnvoiPropre(req.idEnvoi);
  var ongletP = ongletsTheorie(req.exId).progression;
  return avecEleve(u, function () {
    var gains = [];
    if (!ligneEnvoi(ongletP, COL.PROGRESSION_ID, idEnvoi)) {
      var avant = progressionActivites(u.code)[req.exId];
      ajouterLigne(ongletP, [new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, req.exId, "entrainement",
        reussi ? "reussi" : "commence", correction.total, correction.max, idEnvoi]);
      // Album du module : première réussite = booster (parfait si aucun essai raté enregistré avant)
      if (reussi && !(avant && avant.etat === "reussi")) gains = gainsReussite(u, req.exId, avant ? "entrainement" : "parfait");
    }
    return { ok: true, enregistre: true, reussi: reussi, score: correction.total, max: correction.max, activites: progressionActivites(u.code), gains: gains, remediation: [] };
  });
}

// ---------------------------------------------------------------------------
// Sommatif : mêmes règles que le tableur (ouverture par le professeur, code d'épreuve, PC lié, heure limite, sauvegardes,
// ramassage). L'élève reçoit l'énoncé SANS les solutions.
// ---------------------------------------------------------------------------
function ouvrirSommatifTheorie(u, exId, s, cfg) {
  return {
    ok: true, moteur: "theorie", exId: exId, titre: s.titre, consigne: s.enonce || s.consigne || "", version: "A",
    medias: s.medias || {}, base: s.base || "",
    taches: s.taches.map(function (t) { var p = TheorieEngine.publique(t); p.points = t.points || 1; return p; }),
    brouillon: u.role === "eleve" ? lireBrouillon(u.code, exId) : null,
    fin: finSommatif(cfg) ? finSommatif(cfg).toISOString() : "",
    maintenant: new Date().toISOString(),
  };
}

/** Réponses de l'élève pour la colonne « Réponses (JSON) » des brouillons (une cellule : 50 000 caractères au plus). */
function reponsesTheoriePourCellule(s, reponses) {
  var t = JSON.stringify(TheorieEngine.nettoyerReponses(s.taches, reponses || {}));
  if (t.length > 45000) throw new ErreurUtilisateur("Tes réponses sont trop longues pour être sauvegardées.");
  return t;
}
