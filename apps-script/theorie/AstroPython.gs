// AstroPython.gs — COPIE AUTOMATIQUE de modules/programmation/js/moteur/astro-python.js (ne pas modifier ici : lancer node tools/sync-engine.js)
/*
 * astro-python.js — Interpréteur Python (sous-ensemble pour l'école) + simulateur de la carte AstroBit, du rover et du drone.
 *
 * Ce fichier est PARTAGÉ entre :
 *   - le site (chargé par <script src="modules/programmation/js/moteur/astro-python.js">) : exécution en direct ;
 *   - Google Apps Script (copie identique apps-script/programmation/AstroPython.gs, par tools/sync-engine.js) :
 *     le serveur réexécute le programme de l'élève sur des scénarios secrets pour corriger les formatifs.
 * Il n'utilise ni DOM, ni modules ES, ni API propre au navigateur.
 *
 * Deux modes :
 *   "makecode" : Python de l'éditeur de la carte (basic.show_number, input.on_button_pressed, basic.forever…) ;
 *                les nombres décimaux entiers s'affichent sans « .0 » (comme dans l'éditeur de la classe) ;
 *   "python"   : Python « pur » dans une console (print, input…), avec int et float distincts.
 *
 * Langage : variables, int, float, str, bool, None, listes, tuples, f-strings simples ; + - * / // % ** ; comparaisons
 * enchaînées, and, or, not, in ; if / elif / else, while, for … in, break, continue, pass ; def (paramètres, valeurs par
 * défaut, return, global) ; import (random, math et les modules de la carte) ; fonctions natives courantes.
 * Les messages d'erreur sont en français, avec le numéro de ligne.
 *
 * Temps virtuel : le programme ne tourne jamais en temps réel côté serveur. Chaque « fibre » (programme principal,
 * boucle « toujours », gestionnaire d'événement) avance jusqu'à une pause ; le monde (rover, drone) avance par pas de 10 ms.
 */
(function (root) {
  "use strict";

  // =====================================================================================================
  // Erreurs
  // =====================================================================================================
  function ErreurPy(genre, message, ligne) {
    this.genre = genre; this.message = message; this.ligne = ligne || 0;
  }
  ErreurPy.prototype.texte = function () { return (this.ligne ? "Ligne " + this.ligne + " : " : "") + this.message; };
  function erreur(genre, message, ligne) { return new ErreurPy(genre, message, ligne); }

  // =====================================================================================================
  // Analyse lexicale
  // =====================================================================================================
  var MOTS_CLES = { False: 1, None: 1, True: 1, and: 1, as: 1, break: 1, "continue": 1, def: 1, elif: 1, "else": 1, "for": 1, from: 1, global: 1, "if": 1, "import": 1, "in": 1, is: 1, not: 1, or: 1, pass: 1, "return": 1, "while": 1, lambda: 1, "class": 1, "try": 1, except: 1, "with": 1, yield: 1, del: 1, assert: 1, raise: 1, nonlocal: 1, "finally": 1 };
  var OPERATEURS = ["**=", "//=", "...", "->", "**", "//", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=", "+", "-", "*", "/", "%", "<", ">", "=", "(", ")", "[", "]", "{", "}", ",", ":", ".", ";"];

  function decouper(source) {
    var s = String(source == null ? "" : source).replace(/\r\n?/g, "\n").replace(/\t/g, "    ");
    var jetons = [], i = 0, ligne = 1, n = s.length, profondeur = 0, pile = [0], debutLigne = true;
    function j(type, valeur, l) { jetons.push({ type: type, valeur: valeur, ligne: l || ligne }); }
    while (i < n) {
      if (debutLigne && profondeur === 0) {
        var k = i, col = 0;
        while (k < n && s[k] === " ") { col++; k++; }
        if (k >= n) { i = k; break; }
        if (s[k] === "\n" || s[k] === "#") { // ligne vide ou commentaire : pas d'indentation
          while (k < n && s[k] !== "\n") k++;
          i = k + 1; ligne++; continue;
        }
        if (col > pile[pile.length - 1]) { pile.push(col); j("INDENT", col); }
        else {
          while (col < pile[pile.length - 1]) { pile.pop(); j("DEDENT", col); }
          if (col !== pile[pile.length - 1]) throw erreur("IndentationError", "l'indentation (le retrait au début de la ligne) ne correspond à aucun bloc ouvert au-dessus.", ligne);
        }
        i = k; debutLigne = false;
      }
      var c = s[i];
      if (c === "\n") {
        if (profondeur === 0) { j("NEWLINE", ""); debutLigne = true; }
        ligne++; i++; continue;
      }
      if (c === " ") { i++; continue; }
      if (c === "\\" && s[i + 1] === "\n") { i += 2; ligne++; continue; }
      if (c === "#") { while (i < n && s[i] !== "\n") i++; continue; }
      // Chaînes (préfixes f, r, b ignorés sauf f)
      var m = /^([fFrRbBuU]{0,2})("""|'''|"|')/.exec(s.slice(i, i + 5));
      if (m && (m[1] === "" || /^[a-zA-Z]+$/.test(m[1])) && (m[1] !== "" || c === '"' || c === "'")) {
        var prefixe = m[1].toLowerCase(), delim = m[2], l0 = ligne;
        i += m[0].length;
        var txt = "", fini = false;
        while (i < n) {
          if (s.substr(i, delim.length) === delim) { i += delim.length; fini = true; break; }
          var ch = s[i];
          if (ch === "\n") { if (delim.length === 1) break; ligne++; }
          if (ch === "\\" && prefixe.indexOf("r") < 0) {
            var sv = s[i + 1]; i += 2;
            if (sv === "n") txt += "\n"; else if (sv === "t") txt += "\t"; else if (sv === "\\") txt += "\\";
            else if (sv === "'") txt += "'"; else if (sv === '"') txt += '"'; else if (sv === "\n") { ligne++; }
            else txt += "\\" + sv;
            continue;
          }
          txt += ch; i++;
        }
        if (!fini) throw erreur("SyntaxError", "un texte (chaîne de caractères) n'est pas fermé : il manque un guillemet " + delim + ".", l0);
        j(prefixe.indexOf("f") >= 0 ? "FSTRING" : "STRING", txt, l0);
        continue;
      }
      if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(s[i + 1] || ""))) {
        var mn = /^(\d[\d_]*\.?[\d_]*([eE][-+]?\d+)?|\.\d+([eE][-+]?\d+)?)/.exec(s.slice(i));
        var brut = mn[0].replace(/_/g, "");
        j("NUMBER", { v: parseFloat(brut), float: /[.eE]/.test(brut) });
        i += mn[0].length;
        if (/[A-Za-z_]/.test(s[i] || "")) throw erreur("SyntaxError", "un nom ne peut pas commencer par un chiffre.", ligne);
        continue;
      }
      if (/[A-Za-z_\u00C0-\u024F]/.test(c)) {
        var mm = /^[A-Za-z_\u00C0-\u024F][A-Za-z0-9_\u00C0-\u024F]*/.exec(s.slice(i));
        j(MOTS_CLES[mm[0]] ? "KW" : "NAME", mm[0]);
        i += mm[0].length; continue;
      }
      var op = null;
      for (var o = 0; o < OPERATEURS.length; o++) if (s.substr(i, OPERATEURS[o].length) === OPERATEURS[o]) { op = OPERATEURS[o]; break; }
      if (!op) {
        if (c === "!" ) throw erreur("SyntaxError", "« ! » seul n'existe pas en Python : « différent de » s'écrit != et « non » s'écrit not.", ligne);
        if (c === "\u2019" || c === "\u201c" || c === "\u201d" || c === "\u00ab" || c === "\u00bb") throw erreur("SyntaxError", "ce guillemet « " + c + " » n'est pas compris : utilise les guillemets droits \" ou '.", ligne);
        throw erreur("SyntaxError", "caractère inattendu « " + c + " ».", ligne);
      }
      if (op === "(" || op === "[" || op === "{") profondeur++;
      if (op === ")" || op === "]" || op === "}") profondeur = Math.max(0, profondeur - 1);
      j("OP", op); i += op.length;
    }
    if (jetons.length && jetons[jetons.length - 1].type !== "NEWLINE") j("NEWLINE", "");
    while (pile.length > 1) { pile.pop(); j("DEDENT", 0); }
    j("EOF", "");
    return jetons;
  }

  // =====================================================================================================
  // Analyse syntaxique → arbre
  // =====================================================================================================
  function Analyseur(jetons) { this.t = jetons; this.p = 0; }
  Analyseur.prototype = {
    vue: function (d) { return this.t[this.p + (d || 0)]; },
    est: function (type, valeur) { var x = this.t[this.p]; return x.type === type && (valeur === undefined || x.valeur === valeur); },
    estOp: function (v) { return this.est("OP", v); },
    estKw: function (v) { return this.est("KW", v); },
    suivant: function () { return this.t[this.p++]; },
    attendre: function (type, valeur, message) {
      if (!this.est(type, valeur)) {
        var x = this.vue();
        throw erreur("SyntaxError", message || ("« " + (valeur || type) + " » attendu" + (x.type === "NEWLINE" ? " avant la fin de la ligne." : ", mais « " + descr(x) + " » trouvé.")), x.ligne);
      }
      return this.suivant();
    },
    programme: function () {
      var corps = [];
      while (!this.est("EOF")) {
        if (this.est("NEWLINE")) { this.suivant(); continue; }
        if (this.est("INDENT")) throw erreur("IndentationError", "cette ligne est en retrait alors qu'aucun bloc (if, for, while, def…) ne l'annonce au-dessus.", this.vue().ligne);
        corps = corps.concat(this.instruction());
      }
      return corps;
    },
    bloc: function (quoi) {
      var l = this.vue().ligne;
      this.attendre("OP", ":", "il manque « : » à la fin de la ligne " + quoi + ".");
      if (!this.est("NEWLINE")) return this.simple(); // if x: pass
      this.suivant();
      if (!this.est("INDENT")) throw erreur("IndentationError", "après « : », la ligne suivante doit être en retrait (4 espaces) : c'est le contenu du bloc " + quoi + ".", this.vue().ligne || l);
      this.suivant();
      var corps = [];
      while (!this.est("DEDENT") && !this.est("EOF")) {
        if (this.est("NEWLINE")) { this.suivant(); continue; }
        corps = corps.concat(this.instruction());
      }
      if (this.est("DEDENT")) this.suivant();
      return corps;
    },
    instruction: function () {
      var x = this.vue();
      if (x.type === "KW") {
        if (x.valeur === "if") return [this.si()];
        if (x.valeur === "while") { this.suivant(); this.dansCondition = true; var c = this.expression(); this.dansCondition = false; return [{ k: "while", test: c, corps: this.bloc("while"), ligne: x.ligne }]; }
        if (x.valeur === "for") {
          this.suivant();
          var cible = this.cibles();
          this.attendre("KW", "in", "dans une boucle for, il faut « in » : for i in range(10):");
          var it = this.expression();
          return [{ k: "for", cible: cible, iter: it, corps: this.bloc("for"), ligne: x.ligne }];
        }
        if (x.valeur === "def") return [this.def()];
        if (x.valeur === "elif" || x.valeur === "else") throw erreur("SyntaxError", "« " + x.valeur + " » doit suivre un bloc « if » (au même retrait que le if).", x.ligne);
        if (x.valeur === "class" || x.valeur === "try" || x.valeur === "with" || x.valeur === "lambda" || x.valeur === "yield") throw erreur("SyntaxError", "« " + x.valeur + " » n'est pas utilisé dans ce cours.", x.ligne);
      }
      return this.simple();
    },
    simple: function () {
      var liste = [this.petite()];
      while (this.estOp(";")) { this.suivant(); if (this.est("NEWLINE")) break; liste.push(this.petite()); }
      if (!this.est("EOF")) {
        if (!this.est("NEWLINE")) throw erreur("SyntaxError", "fin de ligne attendue, mais « " + descr(this.vue()) + " » trouvé (une parenthèse ou un opérateur oublié ?).", this.vue().ligne);
        this.suivant();
      }
      return liste;
    },
    petite: function () {
      var x = this.vue(), l = x.ligne;
      if (x.type === "KW") {
        switch (x.valeur) {
          case "pass": this.suivant(); return { k: "pass", ligne: l };
          case "break": this.suivant(); return { k: "break", ligne: l };
          case "continue": this.suivant(); return { k: "continue", ligne: l };
          case "return": this.suivant(); return { k: "return", val: this.est("NEWLINE") || this.estOp(";") ? null : this.listeExpr(), ligne: l };
          case "global": case "nonlocal": {
            this.suivant(); var noms = [this.attendre("NAME").valeur];
            while (this.estOp(",")) { this.suivant(); noms.push(this.attendre("NAME").valeur); }
            return { k: "global", noms: noms, ligne: l };
          }
          case "import": {
            this.suivant(); var mods = [this.nomPointe()]; var alias = [null];
            if (this.estKw("as")) { this.suivant(); alias[0] = this.attendre("NAME").valeur; }
            while (this.estOp(",")) { this.suivant(); mods.push(this.nomPointe()); alias.push(null); }
            return { k: "import", modules: mods, alias: alias, ligne: l };
          }
          case "from": {
            this.suivant(); var mod = this.nomPointe(); this.attendre("KW", "import");
            var quoi = [];
            if (this.estOp("*")) { this.suivant(); quoi = ["*"]; }
            else { quoi.push(this.attendre("NAME").valeur); while (this.estOp(",")) { this.suivant(); quoi.push(this.attendre("NAME").valeur); } }
            return { k: "from", module: mod, noms: quoi, ligne: l };
          }
          case "del": case "assert": case "raise": throw erreur("SyntaxError", "« " + x.valeur + " » n'est pas utilisé dans ce cours.", l);
        }
      }
      var e = this.listeExpr();
      if (this.estOp("=")) {
        var cibles = [e];
        while (this.estOp("=")) { this.suivant(); cibles.push(this.listeExpr()); }
        var val = cibles.pop();
        cibles.forEach(function (c) { verifierCible(c); });
        return { k: "assign", cibles: cibles, val: val, ligne: l };
      }
      var ops = { "+=": "+", "-=": "-", "*=": "*", "/=": "/", "//=": "//", "%=": "%", "**=": "**" };
      if (this.est("OP") && ops[this.vue().valeur]) {
        var op = ops[this.suivant().valeur];
        verifierCible(e);
        if (e.k === "tuple") throw erreur("SyntaxError", "« " + op + "= » ne marche qu'avec une seule variable.", l);
        return { k: "augassign", cible: e, op: op, val: this.expression(), ligne: l };
      }
      if (this.est("OP", ":") ) throw erreur("SyntaxError", "« : » inattendu ici (les annotations de type ne sont pas utilisées dans ce cours).", l);
      return { k: "expr", val: e, ligne: l };
    },
    nomPointe: function () { var n = this.attendre("NAME").valeur; while (this.estOp(".")) { this.suivant(); n += "." + this.attendre("NAME").valeur; } return n; },
    si: function () {
      var l = this.suivant().ligne;
      this.dansCondition = true; var test = this.expression(); this.dansCondition = false;
      var corps = this.bloc("if"), sinon = [];
      if (this.estKw("elif")) { sinon = [this.si()]; }
      else if (this.estKw("else")) { this.suivant(); sinon = this.bloc("else"); }
      return { k: "if", test: test, corps: corps, sinon: sinon, ligne: l };
    },
    def: function () {
      var l = this.suivant().ligne;
      var nom = this.attendre("NAME", undefined, "après def, il faut le nom de la fonction.").valeur;
      this.attendre("OP", "(", "après le nom de la fonction, il faut des parenthèses : def " + nom + "():");
      var params = [], defauts = [];
      while (!this.estOp(")")) {
        var p = this.attendre("NAME", undefined, "nom de paramètre attendu.").valeur;
        if (this.estOp(":")) { this.suivant(); this.expression(); } // annotation ignorée
        params.push(p);
        if (this.estOp("=")) { this.suivant(); defauts.push(this.expression()); } else if (defauts.length) throw erreur("SyntaxError", "un paramètre sans valeur par défaut ne peut pas suivre un paramètre avec valeur par défaut.", l);
        if (!this.estOp(",")) break;
        this.suivant();
      }
      this.attendre("OP", ")");
      if (this.estOp("->")) { this.suivant(); this.expression(); }
      var corps = this.bloc("def");
      return { k: "def", nom: nom, params: params, defauts: defauts, corps: corps, ligne: l, locales: localesDe(corps, params) };
    },
    cibles: function () {
      var c = [this.primaire()];
      while (this.estOp(",")) { this.suivant(); c.push(this.primaire()); }
      var cible = c.length === 1 ? c[0] : { k: "tuple", elts: c, ligne: c[0].ligne };
      verifierCible(cible);
      return cible;
    },
    listeExpr: function () {
      var l = this.vue().ligne, e = this.expression();
      if (!this.estOp(",")) return e;
      var elts = [e];
      while (this.estOp(",")) { this.suivant(); if (this.est("NEWLINE") || this.estOp("=") || this.estOp(")")) break; elts.push(this.expression()); }
      return { k: "tuple", elts: elts, ligne: l };
    },
    expression: function () {
      var l = this.vue().ligne;
      var e = this.ou();
      if (this.estKw("if")) {
        this.suivant(); var test = this.ou();
        this.attendre("KW", "else", "une expression « a if condition else b » doit avoir son « else ».");
        return { k: "ternaire", test: test, oui: e, non: this.expression(), ligne: l };
      }
      return e;
    },
    ou: function () { var e = this.et(); while (this.estKw("or")) { var l = this.suivant().ligne; e = { k: "bool", op: "or", a: e, b: this.et(), ligne: l }; } return e; },
    et: function () { var e = this.non(); while (this.estKw("and")) { var l = this.suivant().ligne; e = { k: "bool", op: "and", a: e, b: this.non(), ligne: l }; } return e; },
    non: function () { if (this.estKw("not")) { var l = this.suivant().ligne; return { k: "not", a: this.non(), ligne: l }; } return this.comparaison(); },
    comparaison: function () {
      var l = this.vue().ligne, a = this.arith(), ops = [], vals = [];
      for (;;) {
        var x = this.vue(), op = null;
        if (x.type === "OP" && /^(<|>|==|>=|<=|!=)$/.test(x.valeur)) { op = x.valeur; this.suivant(); }
        else if (x.type === "OP" && x.valeur === "=" ) {
          // « if x = 3: » : erreur fréquente
          if (this.dansCondition) throw erreur("SyntaxError", "pour comparer, il faut « == » (deux signes égal) ; « = » sert à donner une valeur à une variable.", x.ligne);
          break;
        }
        else if (x.type === "KW" && x.valeur === "in") { op = "in"; this.suivant(); }
        else if (x.type === "KW" && x.valeur === "not" && this.vue(1).type === "KW" && this.vue(1).valeur === "in") { op = "not in"; this.suivant(); this.suivant(); }
        else if (x.type === "KW" && x.valeur === "is") { this.suivant(); op = "is"; if (this.estKw("not")) { this.suivant(); op = "is not"; } }
        else break;
        ops.push(op); vals.push(this.arith());
      }
      return ops.length ? { k: "compare", a: a, ops: ops, vals: vals, ligne: l } : a;
    },
    arith: function () {
      var e = this.terme();
      while (this.estOp("+") || this.estOp("-")) { var x = this.suivant(); e = { k: "bin", op: x.valeur, a: e, b: this.terme(), ligne: x.ligne }; }
      return e;
    },
    terme: function () {
      var e = this.facteur();
      while (this.estOp("*") || this.estOp("/") || this.estOp("//") || this.estOp("%")) { var x = this.suivant(); e = { k: "bin", op: x.valeur, a: e, b: this.facteur(), ligne: x.ligne }; }
      return e;
    },
    facteur: function () {
      if (this.estOp("-") || this.estOp("+")) { var x = this.suivant(); return { k: "unaire", op: x.valeur, a: this.facteur(), ligne: x.ligne }; }
      return this.puissance();
    },
    puissance: function () {
      var e = this.primaire();
      if (this.estOp("**")) { var x = this.suivant(); return { k: "bin", op: "**", a: e, b: this.facteur(), ligne: x.ligne }; }
      return e;
    },
    primaire: function () {
      var e = this.atome();
      for (;;) {
        if (this.estOp("(")) {
          var l = this.suivant().ligne, args = [], kw = [];
          while (!this.estOp(")")) {
            if (this.est("NAME") && this.vue(1).type === "OP" && this.vue(1).valeur === "=") {
              var nom = this.suivant().valeur; this.suivant(); kw.push({ nom: nom, val: this.expression() });
            } else {
              if (kw.length) throw erreur("SyntaxError", "un argument sans nom ne peut pas suivre un argument nommé.", l);
              args.push(this.expression());
            }
            if (!this.estOp(",")) break;
            this.suivant();
          }
          this.attendre("OP", ")", "il manque une parenthèse fermante « ) ».");
          e = { k: "appel", f: e, args: args, kw: kw, ligne: l };
        } else if (this.estOp(".")) {
          var l2 = this.suivant().ligne;
          e = { k: "attr", obj: e, nom: this.attendre("NAME", undefined, "après un point, il faut un nom.").valeur, ligne: l2 };
        } else if (this.estOp("[")) {
          var l3 = this.suivant().ligne, deb = null, fin = null, tranche = false;
          if (!this.estOp(":")) deb = this.expression();
          if (this.estOp(":")) { tranche = true; this.suivant(); if (!this.estOp("]")) fin = this.expression(); }
          this.attendre("OP", "]", "il manque un crochet fermant « ] ».");
          e = tranche ? { k: "tranche", obj: e, deb: deb, fin: fin, ligne: l3 } : { k: "indice", obj: e, idx: deb, ligne: l3 };
        } else return e;
      }
    },
    atome: function () {
      var x = this.vue(), l = x.ligne;
      if (x.type === "NUMBER") { this.suivant(); return { k: "num", v: x.valeur.v, float: x.valeur.float, ligne: l }; }
      if (x.type === "STRING" || x.type === "FSTRING") {
        var morceaux = [];
        while (this.est("STRING") || this.est("FSTRING")) {
          var s = this.suivant();
          if (s.type === "STRING") morceaux.push({ k: "str", v: s.valeur, ligne: l });
          else morceaux.push(fString(s.valeur, l));
        }
        if (morceaux.length === 1) return morceaux[0];
        return { k: "fstr", parts: morceaux.map(function (m) { return m.k === "str" ? m.v : m; }), ligne: l };
      }
      if (x.type === "NAME") { this.suivant(); return { k: "nom", nom: x.valeur, ligne: l }; }
      if (x.type === "KW") {
        if (x.valeur === "True" || x.valeur === "False") { this.suivant(); return { k: "const", v: x.valeur === "True", ligne: l }; }
        if (x.valeur === "None") { this.suivant(); return { k: "const", v: null, ligne: l }; }
        throw erreur("SyntaxError", "le mot réservé « " + x.valeur + " » ne peut pas être utilisé ici" + (/^(if|for|while|def|else|elif)$/.test(x.valeur) ? " (il doit commencer une ligne)." : " (ce n'est pas un nom de variable possible)."), l);
      }
      if (x.type === "OP") {
        if (x.valeur === "(") {
          this.suivant();
          if (this.estOp(")")) { this.suivant(); return { k: "tuple", elts: [], ligne: l }; }
          var e = this.expression();
          if (this.estOp(",")) {
            var elts = [e];
            while (this.estOp(",")) { this.suivant(); if (this.estOp(")")) break; elts.push(this.expression()); }
            e = { k: "tuple", elts: elts, ligne: l };
          }
          this.attendre("OP", ")", "il manque une parenthèse fermante « ) ».");
          return e.k === "tuple" ? e : { k: "paren", a: e, ligne: l };
        }
        if (x.valeur === "[") {
          this.suivant();
          var liste = [];
          if (!this.estOp("]")) {
            var premier = this.expression();
            if (this.estKw("for")) { // compréhension de liste simple
              this.suivant(); var cible = this.cibles(); this.attendre("KW", "in"); var iter = this.ou(), cond = null;
              if (this.estKw("if")) { this.suivant(); cond = this.ou(); }
              this.attendre("OP", "]");
              return { k: "comprehension", elt: premier, cible: cible, iter: iter, cond: cond, ligne: l };
            }
            liste.push(premier);
            while (this.estOp(",")) { this.suivant(); if (this.estOp("]")) break; liste.push(this.expression()); }
          }
          this.attendre("OP", "]", "il manque un crochet fermant « ] ».");
          return { k: "liste", elts: liste, ligne: l };
        }
        if (x.valeur === "{") {
          this.suivant();
          var cles = [], vals = [];
          while (!this.estOp("}")) {
            cles.push(this.expression()); this.attendre("OP", ":"); vals.push(this.expression());
            if (!this.estOp(",")) break; this.suivant();
          }
          this.attendre("OP", "}", "il manque une accolade fermante « } ».");
          return { k: "dict", cles: cles, vals: vals, ligne: l };
        }
      }
      if (x.type === "NEWLINE" || x.type === "EOF") throw erreur("SyntaxError", "la ligne s'arrête trop tôt : il manque quelque chose après « " + descr(this.t[this.p - 1] || x) + " ».", (this.t[this.p - 1] || x).ligne);
      if (x.type === "INDENT") throw erreur("IndentationError", "retrait inattendu.", l);
      throw erreur("SyntaxError", "« " + descr(x) + " » inattendu ici.", l);
    },
  };
  function descr(x) {
    if (!x) return "?";
    if (x.type === "NEWLINE") return "fin de ligne";
    if (x.type === "STRING" || x.type === "FSTRING") return "\"" + String(x.valeur).slice(0, 20) + "\"";
    if (x.type === "NUMBER") return String(x.valeur.v);
    if (x.type === "INDENT" || x.type === "DEDENT") return "retrait";
    if (x.type === "EOF") return "fin du programme";
    return String(x.valeur);
  }
  function verifierCible(c) {
    if (c.k === "nom" || c.k === "attr" || c.k === "indice") return;
    if (c.k === "tuple") { c.elts.forEach(verifierCible); return; }
    if (c.k === "appel") throw erreur("SyntaxError", "on ne peut pas donner une valeur à un appel de fonction (« = » sert à remplir une variable ; pour comparer, utilise « == »).", c.ligne);
    if (c.k === "num" || c.k === "str" || c.k === "const") throw erreur("SyntaxError", "à gauche du « = », il faut un nom de variable, pas une valeur.", c.ligne);
    throw erreur("SyntaxError", "on ne peut pas donner une valeur à cette expression.", c.ligne);
  }
  function fString(txt, ligne) {
    var parts = [], i = 0, cour = "";
    while (i < txt.length) {
      var c = txt[i];
      if (c === "{" && txt[i + 1] === "{") { cour += "{"; i += 2; continue; }
      if (c === "}" && txt[i + 1] === "}") { cour += "}"; i += 2; continue; }
      if (c === "{") {
        var prof = 1, k = i + 1;
        while (k < txt.length && prof) { if (txt[k] === "{") prof++; else if (txt[k] === "}") prof--; if (prof) k++; }
        if (prof) throw erreur("SyntaxError", "accolade « { » non fermée dans la f-string.", ligne);
        var dedans = txt.slice(i + 1, k), spec = "";
        var deux = dedans.lastIndexOf(":");
        if (deux > 0 && /^[<>^]?\d*(\.\d+)?[dfs%]?$/.test(dedans.slice(deux + 1))) { spec = dedans.slice(deux + 1); dedans = dedans.slice(0, deux); }
        if (cour) parts.push(cour); cour = "";
        var a = new Analyseur(decouper(dedans).filter(function (j) { return j.type !== "NEWLINE"; }));
        a.t.forEach(function (j) { j.ligne = ligne; });
        var e = a.expression();
        parts.push({ k: "fval", e: e, spec: spec });
        i = k + 1; continue;
      }
      cour += c; i++;
    }
    if (cour) parts.push(cour);
    return { k: "fstr", parts: parts, ligne: ligne };
  }
  // Noms locaux d'une fonction : paramètres + noms assignés (hors « global »)
  function localesDe(corps, params) {
    var loc = {}, glob = {};
    params.forEach(function (p) { loc[p] = 1; });
    function cible(c) { if (c.k === "nom") loc[c.nom] = 1; else if (c.k === "tuple") c.elts.forEach(cible); }
    function parcourir(liste) {
      liste.forEach(function (s) {
        switch (s.k) {
          case "assign": s.cibles.forEach(cible); break;
          case "augassign": cible(s.cible); break;
          case "for": cible(s.cible); parcourir(s.corps); break;
          case "while": parcourir(s.corps); break;
          case "if": parcourir(s.corps); parcourir(s.sinon); break;
          case "def": loc[s.nom] = 1; break;
          case "global": s.noms.forEach(function (n) { glob[n] = 1; }); break;
          case "import": s.modules.forEach(function (m, i) { loc[s.alias[i] || m.split(".")[0]] = 1; }); break;
          case "from": s.noms.forEach(function (n) { if (n !== "*") loc[n] = 1; }); break;
        }
      });
    }
    parcourir(corps);
    Object.keys(glob).forEach(function (g) { delete loc[g]; });
    return { locales: loc, globales: glob };
  }

  function analyser(source) {
    var a = new Analyseur(decouper(source));
    var corps = a.programme();
    var info = localesDe(corps, []);
    return { corps: corps, globalesModule: info };
  }

  // =====================================================================================================
  // Valeurs
  // =====================================================================================================
  function PyFloat(v) { this.v = v; }
  function PyTuple(items) { this.items = items; }
  function PyDict() { this.cles = []; this.vals = []; }
  PyDict.prototype.trouver = function (k) { for (var i = 0; i < this.cles.length; i++) if (egal(this.cles[i], k)) return i; return -1; };
  function PyFonction(def, interp) { this.def = def; this.nom = def.nom; this.interp = interp; }
  function Natif(nom, fn, gen) { this.nom = nom; this.fn = fn; this.gen = !!gen; }
  function PyModule(nom, attrs) { this.nom = nom; this.attrs = attrs; }
  function PyMethode(obj, nom, fn) { this.obj = obj; this.nom = nom; this.fn = fn; }
  function PyRange(deb, fin, pas) { this.deb = deb; this.fin = fin; this.pas = pas; }
  function Enum(nom, valeur) { this.nom = nom; this.valeur = valeur; }
  Enum.prototype.toString = function () { return this.nom; };

  function estTableau(v) { return Object.prototype.toString.call(v) === "[object Array]"; }
  function num(v) { return v instanceof PyFloat ? v.v : v; }
  function estNombre(v) { return typeof v === "number" || v instanceof PyFloat; }
  function estEntier(v) { return typeof v === "number"; }
  function nomType(v) {
    if (v === null || v === undefined) return "NoneType";
    if (typeof v === "boolean") return "bool";
    if (typeof v === "number") return "int";
    if (v instanceof PyFloat) return "float";
    if (typeof v === "string") return "str";
    if (estTableau(v)) return "list";
    if (v instanceof PyTuple) return "tuple";
    if (v instanceof PyDict) return "dict";
    if (v instanceof PyRange) return "range";
    if (v instanceof PyFonction || v instanceof Natif || v instanceof PyMethode) return "function";
    if (v instanceof PyModule) return "module";
    if (v instanceof Enum) return "enum";
    return "objet";
  }
  var NOMS_TYPES = { int: "un nombre entier (int)", float: "un nombre décimal (float)", str: "un texte (str)", bool: "un booléen (bool)", list: "une liste", tuple: "un tuple", NoneType: "None", "function": "une fonction", dict: "un dictionnaire", range: "un range" };
  function decrireType(v) { return NOMS_TYPES[nomType(v)] || nomType(v); }

  function formaterFloat(x, mode) {
    if (!isFinite(x)) return isNaN(x) ? "nan" : (x > 0 ? "inf" : "-inf");
    if (mode === "makecode" && Math.floor(x) === x && Math.abs(x) < 1e16) return String(x);
    if (Math.floor(x) === x && Math.abs(x) < 1e16) return x.toFixed(1);
    var s = String(x);
    if (/e/.test(s)) { s = s.replace(/e\+?/, "e+").replace("e+-", "e-"); var mm = /^(.*)e([+-])(\d)$/.exec(s); if (mm) s = mm[1] + "e" + mm[2] + "0" + mm[3]; }
    return s;
  }
  function enTexte(v, mode, repr) {
    if (v === null || v === undefined) return "None";
    if (v === true) return "True";
    if (v === false) return "False";
    if (typeof v === "number") return String(v);
    if (v instanceof PyFloat) return formaterFloat(v.v, mode);
    if (typeof v === "string") return repr ? "'" + v.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n") + "'" : v;
    if (estTableau(v)) return "[" + v.map(function (x) { return enTexte(x, mode, true); }).join(", ") + "]";
    if (v instanceof PyTuple) return "(" + v.items.map(function (x) { return enTexte(x, mode, true); }).join(", ") + (v.items.length === 1 ? "," : "") + ")";
    if (v instanceof PyDict) return "{" + v.cles.map(function (k, i) { return enTexte(k, mode, true) + ": " + enTexte(v.vals[i], mode, true); }).join(", ") + "}";
    if (v instanceof PyRange) return "range(" + v.deb + ", " + v.fin + (v.pas !== 1 ? ", " + v.pas : "") + ")";
    if (v instanceof PyFonction || v instanceof Natif) return "<function " + v.nom + ">";
    if (v instanceof PyModule) return "<module " + v.nom + ">";
    if (v instanceof Enum) return v.nom;
    return String(v);
  }
  function vrai(v) {
    if (v === null || v === undefined || v === false) return false;
    if (v === true) return true;
    if (typeof v === "number") return v !== 0;
    if (v instanceof PyFloat) return v.v !== 0;
    if (typeof v === "string") return v.length > 0;
    if (estTableau(v)) return v.length > 0;
    if (v instanceof PyTuple) return v.items.length > 0;
    if (v instanceof PyDict) return v.cles.length > 0;
    return true;
  }
  function egal(a, b) {
    if (estNombre(a) || typeof a === "boolean") { if (estNombre(b) || typeof b === "boolean") return Number(num(a)) === Number(num(b)); return false; }
    if (typeof a === "string") return a === b;
    if (a === null || a === undefined) return b === null || b === undefined;
    if (estTableau(a)) return estTableau(b) && a.length === b.length && a.every(function (x, i) { return egal(x, b[i]); });
    if (a instanceof PyTuple) return b instanceof PyTuple && a.items.length === b.items.length && a.items.every(function (x, i) { return egal(x, b.items[i]); });
    if (a instanceof Enum) return b instanceof Enum && a.nom === b.nom;
    return a === b;
  }

  // =====================================================================================================
  // Polices et images de la matrice 5 × 5
  // =====================================================================================================
  var POLICE = {
    "0": "01100:10010:10010:10010:01100", "1": "00100:01100:00100:00100:01110", "2": "11100:00010:01100:10000:11110",
    "3": "11110:00010:00100:10010:01100", "4": "00110:01010:10010:11111:00010", "5": "11111:10000:11110:00001:11110",
    "6": "00010:00100:01110:10001:01110", "7": "11111:00010:00100:01000:10000", "8": "01110:10001:01110:10001:01110",
    "9": "01110:10001:01110:00100:01000", "A": "01100:10010:11110:10010:10010", "B": "11100:10010:11100:10010:11100",
    "C": "01110:10000:10000:10000:01110", "D": "11100:10010:10010:10010:11100", "E": "11110:10000:11100:10000:11110",
    "F": "11110:10000:11100:10000:10000", "G": "01110:10000:10011:10001:01110", "H": "10010:10010:11110:10010:10010",
    "I": "11100:01000:01000:01000:11100", "J": "11111:00010:00010:10010:01100", "K": "10010:10100:11000:10100:10010",
    "L": "10000:10000:10000:10000:11110", "M": "10001:11011:10101:10001:10001", "N": "10001:11001:10101:10011:10001",
    "O": "01100:10010:10010:10010:01100", "P": "11100:10010:11100:10000:10000", "Q": "01100:10010:10010:01100:00110",
    "R": "11100:10010:11100:10010:10001", "S": "01110:10000:01100:00010:11100", "T": "11111:00100:00100:00100:00100",
    "U": "10010:10010:10010:10010:01100", "V": "10001:10001:10001:01010:00100", "W": "10001:10001:10101:11011:10001",
    "X": "10010:10010:01100:10010:10010", "Y": "10001:01010:00100:00100:00100", "Z": "11110:00100:01000:10000:11110",
    " ": "00000:00000:00000:00000:00000", "!": "01000:01000:01000:00000:01000", "?": "01110:10001:00110:00000:00100",
    ".": "00000:00000:00000:00000:01000", ",": "00000:00000:00000:01000:10000", "-": "00000:00000:11100:00000:00000",
    "+": "00000:01000:11100:01000:00000", "=": "00000:11100:00000:11100:00000", ":": "00000:01000:00000:01000:00000",
    "'": "01000:01000:00000:00000:00000", "/": "00001:00010:00100:01000:10000", "*": "00000:01010:00100:01010:00000",
    "%": "11001:11010:00100:01011:10011", "(": "00100:01000:01000:01000:00100", ")": "01000:00100:00100:00100:01000",
    "<": "00010:00100:01000:00100:00010", ">": "01000:00100:00010:00100:01000", "#": "01010:11111:01010:11111:01010"
  };
  var ICONES = {
    HEART: "01010:11111:11111:01110:00100", SMALL_HEART: "00000:01010:01110:00100:00000", YES: "00000:00001:00010:10100:01000",
    NO: "10001:01010:00100:01010:10001", HAPPY: "00000:01010:00000:10001:01110", SAD: "00000:01010:00000:01110:10001",
    CONFUSED: "00000:01010:00000:01010:10101", ANGRY: "10001:01010:00000:11111:10101", ASLEEP: "00000:11011:00000:01110:00000",
    SURPRISED: "01010:00000:00100:01010:00100", SILLY: "10001:00000:11111:00101:00111", SKULL: "01110:10101:11111:01110:01110",
    GHOST: "11111:10101:11111:11111:10101", DIAMOND: "00100:01010:10001:01010:00100", SMALL_DIAMOND: "00000:00100:01010:00100:00000",
    SQUARE: "11111:10001:10001:10001:11111", SMALL_SQUARE: "00000:01110:01010:01110:00000", TARGET: "00100:01110:11011:01110:00100",
    TRIANGLE: "00000:00100:01010:11111:00000", CHESSBOARD: "01010:10101:01010:10101:01010", HOUSE: "00100:01110:11111:01110:01010",
    UMBRELLA: "01110:11111:00100:10100:01100", SWORD: "00100:00100:00100:01110:00100", PITCHFORK: "10101:10101:11111:00100:00100",
    QUARTER_NOTE: "00100:00100:00100:11100:11100", EIGHTH_NOTE: "00100:00110:00101:11100:11100", SNAKE: "11000:11011:01010:01110:00000",
    RABBIT: "10100:10100:11110:11010:11110", DUCK: "01100:11100:01111:01110:00000", TSHIRT: "11011:11111:01110:01110:01110",
    GIRAFFE: "11000:01000:01000:01110:01010", BUTTERFLY: "11011:11111:00100:11111:11011", TORTOISE: "00000:01110:11111:01010:00000",
    STICK_FIGURE: "00100:11111:00100:01010:10001", SCISSORS: "11001:11010:00100:11010:11001", FABULOUS: "11111:11011:00000:01010:01110",
    MEH: "01010:00000:00010:00100:01000", COW: "10001:10001:11111:01110:00100", ROLLERSKATE: "00011:00011:11111:11111:01010",
    LEFT_TRIANGLE: "10000:11000:10100:10010:11111"
  };
  var FLECHES = {
    NORTH: "00100:01110:10101:00100:00100", NORTH_EAST: "00111:00011:00101:01000:10000", EAST: "00100:00010:11111:00010:00100",
    SOUTH_EAST: "10000:01000:00101:00011:00111", SOUTH: "00100:00100:10101:01110:00100", SOUTH_WEST: "00001:00010:10100:11000:11100",
    WEST: "00100:01000:11111:01000:00100", NORTH_WEST: "11100:11000:10100:00010:00001"
  };
  function motif(m) { return m.split(":").map(function (r) { return r.split("").map(function (x) { return x === "1" ? 255 : 0; }); }); }

  // Notes (fréquences en Hz)
  var NOTES = { C: 262, CSHARP: 277, D: 294, EB: 311, E: 330, F: 349, FSHARP: 370, G: 392, GSHARP: 415, A: 440, BB: 466, B: 494,
    C3: 131, D3: 147, E3: 165, F3: 175, G3: 196, A3: 220, B3: 247, C4: 262, D4: 294, E4: 330, F4: 349, G4: 392, A4: 440, B4: 494,
    C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, B5: 988 };
  var MELODIES = {
    DADADADUM: [[392, 1], [392, 1], [392, 1], [311, 4], [0, 1], [349, 1], [349, 1], [349, 1], [294, 4]],
    ENTERTAINER: [[294, 1], [311, 1], [330, 1], [523, 2], [330, 1], [523, 2], [330, 1], [523, 6]],
    PRELUDE: [[262, 1], [330, 1], [392, 1], [523, 1], [659, 1], [392, 1], [523, 1], [659, 1]],
    ODE: [[330, 2], [330, 2], [349, 2], [392, 2], [392, 2], [349, 2], [330, 2], [294, 2], [262, 2], [262, 2], [294, 2], [330, 2], [330, 3], [294, 1], [294, 4]],
    NYAN: [[740, 1], [831, 1], [554, 1], [622, 1], [0, 1], [494, 1], [587, 1], [554, 1], [494, 2]],
    BIRTHDAY: [[262, 1], [262, 1], [294, 2], [262, 2], [349, 2], [330, 4]],
    POWER_UP: [[262, 1], [330, 1], [392, 1], [523, 1], [392, 1], [523, 3]],
    POWER_DOWN: [[523, 1], [392, 1], [330, 1], [262, 1], [196, 3]],
    BA_DING: [[988, 1], [1319, 3]], WAWAWAWAA: [[311, 2], [294, 2], [277, 2], [262, 6]], JUMP_UP: [[523, 1], [587, 1], [659, 1], [698, 1], [784, 1]],
    JUMP_DOWN: [[784, 1], [698, 1], [659, 1], [587, 1], [523, 1]]
  };

  // =====================================================================================================
  // Monde : carte AstroBit + rover + drone
  // =====================================================================================================
  var PAS_MONDE = 10; // ms
  function Monde(scenario) {
    scenario = scenario || {};
    this.scenario = scenario;
    this.grille = [0, 1, 2, 3, 4].map(function () { return [0, 0, 0, 0, 0]; });
    this.instantanes = [];     // [{ t, g: "0101…" }] : état de la matrice à chaque changement
    this.affichages = [];      // [{ t, quoi: "nombre"|"texte"|"icone"|"leds"|"fleche", valeur }]
    this.sorties = [];         // lignes écrites par print (et le terminal)
    this.sons = [];            // [{ t, f, d }]
    this.radioEnvois = [];     // [{ t, valeur }]
    this.radioGroupe = 0;
    this.capteurs = { lumiere: 128, temperature: 21, boussole: 0, accX: 0, accY: 0, accZ: -1023, son: 30 };
    if (scenario.capteurs) for (var k in scenario.capteurs) this.capteurs[k] = scenario.capteurs[k];
    this.boutons = { A: false, B: false, logo: false };
    this.rover = scenario.arene ? new Rover(scenario.arene) : null;
    this.drone = scenario.espace ? new Drone(scenario.espace) : null;
  }
  Monde.prototype.cle = function () { return this.grille.map(function (r) { return r.map(function (x) { return x > 0 ? (x >= 255 ? "9" : String(Math.max(1, Math.round(x / 28.4)))) : "0"; }).join(""); }).join(""); };
  Monde.prototype.noter = function (t) {
    var g = this.cle(), d = this.instantanes[this.instantanes.length - 1];
    if (d && d.g === g) return;
    if (d && d.t === t) { d.g = g; return; }
    if (this.instantanes.length < 20000) this.instantanes.push({ t: t, g: g });
  };
  Monde.prototype.grilleA = function (t) {
    var g = "0000000000000000000000000";
    for (var i = 0; i < this.instantanes.length && this.instantanes[i].t <= t; i++) g = this.instantanes[i].g;
    return g;
  };

  // Rover : arène en cm. arene = { l, h, depart: { x, y, cap }, murs: [{ x, y, l, h }], piste: [[x, y], …], largeurPiste, zones: [{ id, x, y, r }] }
  function Rover(arene) {
    this.arene = arene;
    var d = arene.depart || { x: 20, y: 20, cap: 0 };
    this.x = d.x; this.y = d.y; this.cap = d.cap || 0; // cap en degrés, 0 = vers la droite (est), sens horaire (y vers le bas)
    this.vg = 0; this.vd = 0; // consigne de vitesse des roues en % (-100…100)
    this.rg = 0; this.rd = 0; // vitesse réelle des roues en cm/s : elle rejoint la consigne progressivement (inertie)
    this.collisions = 0; this.enCollision = false;
    this.trace = []; this.zones = {}; this.surLigne = 0; this.pasTotal = 0; this.phares = null;
    this.parcouru = 0;
  }
  // ACCELERATION : un vrai robot ne démarre pas et ne s'arrête pas net. À 100 % (60 cm/s), il lui faut 0,25 s et 7,5 cm pour s'arrêter.
  var VITESSE_MAX = 60, ENTRAXE = 9.5, RAYON_ROVER = 7, ACCELERATION = 240;
  Rover.prototype.avancer = function (dt, t) {
    var s = dt / 1000, dv = ACCELERATION * s;
    var cg = this.vg / 100 * VITESSE_MAX, cd = this.vd / 100 * VITESSE_MAX;
    this.rg += Math.max(-dv, Math.min(dv, cg - this.rg));
    this.rd += Math.max(-dv, Math.min(dv, cd - this.rd));
    var vg = this.rg, vd = this.rd;
    var v = (vg + vd) / 2, w = (vd - vg) / ENTRAXE; // rad/s (sens trigonométrique, donc on soustrait en repère écran)
    var cap = this.cap * Math.PI / 180;
    var nx = this.x + Math.cos(cap) * v * s, ny = this.y + Math.sin(cap) * v * s;
    var ncap = this.cap - w * s * 180 / Math.PI;
    if (this.collision(nx, ny)) {
      if (!this.enCollision) { this.collisions++; this.enCollision = true; }
    } else {
      this.parcouru += Math.abs(v * s);
      this.x = nx; this.y = ny; this.enCollision = false;
    }
    this.cap = ((ncap % 360) + 360) % 360;
    this.pasTotal++;
    if (this.capteurLigne(-1) || this.capteurLigne(1)) this.surLigne++;
    var zs = this.arene.zones || [];
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i];
      if (this.zones[z.id] === undefined && Math.hypot(this.x - z.x, this.y - z.y) <= (z.r || 10)) this.zones[z.id] = t;
    }
    if (this.pasTotal % 5 === 0 && this.trace.length < 4000) this.trace.push([Math.round(t), Math.round(this.x * 10) / 10, Math.round(this.y * 10) / 10, Math.round(this.cap)]);
  };
  Rover.prototype.collision = function (x, y) {
    var a = this.arene, r = RAYON_ROVER;
    if (x - r < 0 || y - r < 0 || x + r > (a.l || 200) || y + r > (a.h || 150)) return true;
    var murs = a.murs || [];
    for (var i = 0; i < murs.length; i++) {
      var m = murs[i];
      var cx = Math.max(m.x, Math.min(x, m.x + m.l)), cy = Math.max(m.y, Math.min(y, m.y + m.h));
      if (Math.hypot(x - cx, y - cy) < r) return true;
    }
    return false;
  };
  Rover.prototype.distance = function () { // capteur à ultrasons, à l'avant, en cm (max 255)
    var cap = this.cap * Math.PI / 180, ox = this.x + Math.cos(cap) * RAYON_ROVER, oy = this.y + Math.sin(cap) * RAYON_ROVER;
    var a = this.arene, murs = (a.murs || []).concat([{ x: -10, y: -10, l: (a.l || 200) + 20, h: 10 }, { x: -10, y: a.h || 150, l: (a.l || 200) + 20, h: 10 }, { x: -10, y: -10, l: 10, h: (a.h || 150) + 20 }, { x: a.l || 200, y: -10, l: 10, h: (a.h || 150) + 20 }]);
    for (var d = 0; d <= 255; d += 1) {
      var px = ox + Math.cos(cap) * d, py = oy + Math.sin(cap) * d;
      for (var i = 0; i < murs.length; i++) { var m = murs[i]; if (px >= m.x && px <= m.x + m.l && py >= m.y && py <= m.y + m.h) return d; }
    }
    return 255;
  };
  Rover.prototype.capteurLigne = function (cote) { // cote -1 = gauche, 1 = droite ; capteurs sous l'avant du rover
    var piste = this.arene.piste;
    if (!piste || piste.length < 2) return false;
    var cap = this.cap * Math.PI / 180;
    var px = this.x + Math.cos(cap) * 5 + Math.cos(cap + Math.PI / 2) * 1.2 * cote;
    var py = this.y + Math.sin(cap) * 5 + Math.sin(cap + Math.PI / 2) * 1.2 * cote;
    var demi = (this.arene.largeurPiste || 2.5) / 2;
    for (var i = 0; i < piste.length - 1; i++) if (distSegment(px, py, piste[i], piste[i + 1]) <= demi) return true;
    return false;
  };
  function distSegment(px, py, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    var t = l2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)) : 0;
    return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
  }

  // Drone : espace en cm. espace = { l, h, depart: { x, y }, plafond, balises: [{ id, x, y, z, r }], piste: { x, y, r } }
  function Drone(espace) {
    this.espace = espace;
    var d = espace.depart || { x: 50, y: 50 };
    this.x = d.x; this.y = d.y; this.z = 0; this.cap = 0; this.enVol = false; this.arme = false;
    this.batterie = espace.batterie || 100; this.zMax = 0; this.balises = {}; this.crash = null; this.trace = []; this.atterrissages = 0;
    this.cible = null; // mouvement en cours { x, y, z, cap, vitesse }
  }
  Drone.prototype.avancer = function (dt, t) {
    var c = this.cible;
    if (c && this.enVol) {
      var s = dt / 1000, v = 50 * s; // 50 cm/s
      var dx = c.x - this.x, dy = c.y - this.y, dz = c.z - this.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d <= v) { this.x = c.x; this.y = c.y; this.z = c.z; }
      else { this.x += dx / d * v; this.y += dy / d * v; this.z += dz / d * v; }
      if (c.cap !== undefined) {
        var dc = ((c.cap - this.cap + 540) % 360) - 180, w = 90 * s;
        this.cap = Math.abs(dc) <= w ? ((c.cap % 360) + 360) % 360 : ((this.cap + (dc > 0 ? w : -w)) % 360 + 360) % 360;
      }
      if (this.x === c.x && this.y === c.y && this.z === c.z && (c.cap === undefined || Math.abs(this.cap - ((c.cap % 360) + 360) % 360) < 0.01)) this.cible = null;
    }
    if (this.enVol) this.batterie = Math.max(0, this.batterie - dt / 1000 * 0.8);
    if (this.enVol && this.batterie <= 0 && !this.crash) { this.crash = "batterie vide"; this.enVol = false; this.z = 0; this.cible = null; }
    var e = this.espace;
    if (this.enVol && !this.crash) {
      if (this.x < 0 || this.y < 0 || this.x > (e.l || 400) || this.y > (e.h || 300)) { this.crash = "sorti de la zone de vol"; this.enVol = false; this.z = 0; this.cible = null; }
      else if (this.z > (e.plafond || 250)) { this.crash = "trop haut (plafond de " + (e.plafond || 250) + " cm)"; this.enVol = false; this.z = 0; this.cible = null; }
      var obs = e.obstacles || [];
      for (var i = 0; i < obs.length && !this.crash; i++) { var o = obs[i]; if (this.x >= o.x && this.x <= o.x + o.l && this.y >= o.y && this.y <= o.y + o.h && this.z <= (o.z || 300)) { this.crash = "choc contre un obstacle"; this.enVol = false; this.z = 0; this.cible = null; } }
    }
    this.zMax = Math.max(this.zMax, this.z);
    var bs = e.balises || [];
    for (var j = 0; j < bs.length; j++) {
      var b = bs[j];
      if (this.balises[b.id] === undefined && this.enVol && Math.hypot(this.x - b.x, this.y - b.y) <= (b.r || 20) && Math.abs(this.z - (b.z || this.z)) <= 30) this.balises[b.id] = t;
    }
    if (Math.round(t) % 50 === 0 && this.trace.length < 4000) this.trace.push([Math.round(t), Math.round(this.x), Math.round(this.y), Math.round(this.z), Math.round(this.cap)]);
  };

  // =====================================================================================================
  // Interpréteur
  // =====================================================================================================
  var COUT_PAS = 0.002; // ms virtuelles par instruction (≈ 500 000 instructions par seconde)

  function Signal(type, valeur) { this.type = type; this.valeur = valeur; }
  var BREAK = new Signal("break"), CONTINUE = new Signal("continue");

  function Machine(source, options) {
    options = options || {};
    this.mode = options.mode === "python" ? "python" : "makecode";
    this.scenario = options.scenario || {};
    this.monde = new Monde(this.scenario);
    this.t = 0; this.pas = 0; this.maxPas = options.maxPas || 3000000;
    this.fibres = []; this.gestionnaires = { bouton: {}, geste: {}, logo: [], radioNombre: [], radioTexte: [], radioValeur: [] };
    this.erreur = null; this.termine = false; this.entrees = (this.scenario.entrees || []).slice();
    this.attenteSaisie = null; this.interactif = !!options.interactif;
    this.evenements = (this.scenario.evenements || []).slice().sort(function (a, b) { return a.t - b.t; });
    this.prochainEv = 0; this.appels = {}; this.globales = {}; this.ecouteur = options.ecouteur || null;
    this.boutonsTenus = [];
    this.importes = {};
    this.ast = null;
    try { this.ast = analyser(source); } catch (e) { if (e instanceof ErreurPy) this.erreur = e; else throw e; }
    this.natifs = this.creerNatifs();
    if (this.ast) {
      var self = this;
      this.lancerFibre("principal", (function* () { yield* self.execBloc(self.ast.corps, null); })());
    }
  }

  Machine.prototype.lancerFibre = function (nom, gen, priorite) {
    var f = { nom: nom, gen: gen, reveil: this.t, fini: false, envoi: undefined };
    this.fibres.push(f);
    return f;
  };
  Machine.prototype.compter = function (ligne) {
    this.pas++;
    if (this.pas > this.maxPas) throw erreur("Limite", "le programme fait trop de calculs sans s'arrêter (boucle infinie ?).", ligne);
  };

  // --- Portée -----------------------------------------------------------------------------------------
  Machine.prototype.lire = function (nom, cadre, ligne) {
    if (cadre && cadre.def.locales.locales[nom]) {
      if (Object.prototype.hasOwnProperty.call(cadre.vars, nom)) return cadre.vars[nom];
      throw erreur("UnboundLocalError", "la variable « " + nom + " » est utilisée dans la fonction avant d'avoir reçu une valeur." + (Object.prototype.hasOwnProperty.call(this.globales, nom) ? " Pour modifier la variable du programme, écris « global " + nom + " » au début de la fonction." : ""), ligne);
    }
    if (Object.prototype.hasOwnProperty.call(this.globales, nom)) return this.globales[nom];
    if (Object.prototype.hasOwnProperty.call(this.natifs, nom)) return this.natifs[nom];
    var proche = this.nomProche(nom, cadre);
    throw erreur("NameError", "le nom « " + nom + " » n'est pas défini." + (proche ? " Voulais-tu écrire « " + proche + " » ?" : " (variable pas encore créée, faute de frappe, ou guillemets oubliés autour d'un texte ?)"), ligne);
  };
  Machine.prototype.nomProche = function (nom, cadre) {
    var noms = Object.keys(this.globales).concat(Object.keys(this.natifs)).concat(cadre ? Object.keys(cadre.vars) : []);
    var bas = nom.toLowerCase();
    for (var i = 0; i < noms.length; i++) if (noms[i].toLowerCase() === bas) return noms[i];
    for (var j = 0; j < noms.length; j++) if (noms[j].length > 3 && distanceEdition(noms[j], nom) === 1) return noms[j];
    return null;
  };
  function distanceEdition(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    var m = [], i, j;
    for (i = 0; i <= a.length; i++) { m[i] = [i]; }
    for (j = 0; j <= b.length; j++) m[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  }
  Machine.prototype.ecrire = function (nom, val, cadre) {
    if (cadre && cadre.def.locales.locales[nom]) cadre.vars[nom] = val; else this.globales[nom] = val;
  };

  // --- Instructions ----------------------------------------------------------------------------------
  Machine.prototype.execBloc = function* (liste, cadre) {
    for (var i = 0; i < liste.length; i++) {
      var r = yield* this.exec(liste[i], cadre);
      if (r) return r;
    }
    return null;
  };
  Machine.prototype.exec = function* (s, cadre) {
    this.compter(s.ligne);
    this.ligneCourante = s.ligne;
    switch (s.k) {
      case "expr": yield* this.ev(s.val, cadre); return null;
      case "assign": {
        var v = yield* this.ev(s.val, cadre);
        for (var i = 0; i < s.cibles.length; i++) yield* this.affecter(s.cibles[i], v, cadre);
        return null;
      }
      case "augassign": {
        var actuel = yield* this.ev(s.cible, cadre);
        var droite = yield* this.ev(s.val, cadre);
        var res = this.binaire(s.op, actuel, droite, s.ligne);
        if (estTableau(actuel) && s.op === "+") { Array.prototype.push.apply(actuel, res.slice(actuel.length)); return null; }
        yield* this.affecter(s.cible, res, cadre);
        return null;
      }
      case "if": {
        var c = yield* this.ev(s.test, cadre);
        if (vrai(c)) return yield* this.execBloc(s.corps, cadre);
        return yield* this.execBloc(s.sinon, cadre);
      }
      case "while": {
        var tours = 0;
        for (;;) {
          var t = yield* this.ev(s.test, cadre);
          if (!vrai(t)) break;
          var r = yield* this.execBloc(s.corps, cadre);
          if (r === BREAK) break;
          if (r && r !== CONTINUE) return r;
          if (++tours % 50 === 0) yield new Signal("tick");
        }
        return null;
      }
      case "for": {
        var it = yield* this.ev(s.iter, cadre);
        var elements = this.iterable(it, s.ligne);
        var n = 0;
        for (var k = 0; k < elements.longueur(); k++) {
          yield* this.affecter(s.cible, elements.a(k), cadre);
          var r2 = yield* this.execBloc(s.corps, cadre);
          if (r2 === BREAK) break;
          if (r2 && r2 !== CONTINUE) return r2;
          if (++n % 50 === 0) yield new Signal("tick");
        }
        return null;
      }
      case "break": return BREAK;
      case "continue": return CONTINUE;
      case "pass": return null;
      case "return": {
        if (!cadre) throw erreur("SyntaxError", "« return » ne peut être utilisé que dans une fonction (def).", s.ligne);
        return new Signal("return", s.val ? yield* this.ev(s.val, cadre) : null);
      }
      case "def": this.ecrire(s.nom, new PyFonction(s, this), cadre); return null;
      case "global": return null;
      case "import": {
        for (var m = 0; m < s.modules.length; m++) {
          if (s.modules[m] === "this" && this.mode === "python") { // clin d'œil : comme dans le vrai Python, « import this » affiche le Zen de Python
            this.ecrireSortie(ZEN_DE_PYTHON.join("\n") + "\n");
            this.ecrire(s.alias[m] || "this", new PyModule("this", {}), cadre);
            continue;
          }
          var mod = this.module(s.modules[m], s.ligne);
          this.ecrire(s.alias[m] || s.modules[m].split(".")[0], mod, cadre);
        }
        return null;
      }
      case "from": {
        var md = this.module(s.module, s.ligne);
        var noms = s.noms[0] === "*" ? Object.keys(md.attrs) : s.noms;
        for (var q = 0; q < noms.length; q++) {
          if (!Object.prototype.hasOwnProperty.call(md.attrs, noms[q])) throw erreur("ImportError", "« " + noms[q] + " » n'existe pas dans le module " + s.module + ".", s.ligne);
          this.ecrire(noms[q], md.attrs[noms[q]], cadre);
        }
        return null;
      }
    }
    throw erreur("SyntaxError", "instruction inconnue.", s.ligne);
  };
  // Le Zen de Python (Tim Peters, PEP 20, domaine public), traduit : affiché par « import this ».
  var ZEN_DE_PYTHON = ["Le Zen de Python, par Tim Peters", "",
    "Le beau vaut mieux que le laid.", "L'explicite vaut mieux que l'implicite.", "Le simple vaut mieux que le complexe.", "Le complexe vaut mieux que le compliqué.",
    "À plat vaut mieux qu'imbriqué.", "L'aéré vaut mieux que le dense.", "La lisibilité compte.", "Les cas particuliers ne le sont pas assez pour enfreindre les règles.",
    "Même si l'aspect pratique l'emporte sur la pureté.", "Les erreurs ne devraient jamais passer sous silence.", "À moins d'avoir été explicitement réduites au silence.",
    "Face à l'ambiguïté, refuse la tentation de deviner.", "Il devrait y avoir une façon évidente, et de préférence une seule, de faire les choses.",
    "Même si cette façon n'est pas évidente au premier abord, à moins d'être néerlandais.", "Maintenant vaut mieux que jamais.", "Même si jamais vaut souvent mieux que « tout de suite ».",
    "Si la solution est difficile à expliquer, c'est une mauvaise idée.", "Si la solution est facile à expliquer, c'est peut-être une bonne idée.",
    "Les espaces de noms sont une sacrée bonne idée : utilisons-en davantage !"];
  Machine.prototype.module = function (nom, ligne) {
    var m = this.natifs.__modules[nom];
    if (!m) throw erreur("ModuleNotFoundError", "le module « " + nom + " » n'existe pas ici.", ligne);
    return m;
  };
  Machine.prototype.affecter = function* (c, v, cadre) {
    if (c.k === "nom") { this.ecrire(c.nom, v, cadre); return; }
    if (c.k === "tuple") {
      var items = this.iterable(v, c.ligne);
      if (items.longueur() !== c.elts.length) throw erreur("ValueError", "il y a " + c.elts.length + " variables à gauche mais " + items.longueur() + " valeurs à droite.", c.ligne);
      for (var i = 0; i < c.elts.length; i++) yield* this.affecter(c.elts[i], items.a(i), cadre);
      return;
    }
    if (c.k === "indice") {
      var obj = yield* this.ev(c.obj, cadre), idx = yield* this.ev(c.idx, cadre);
      if (estTableau(obj)) { obj[this.position(obj.length, idx, c.ligne)] = v; return; }
      if (obj instanceof PyDict) { var p = obj.trouver(idx); if (p >= 0) obj.vals[p] = v; else { obj.cles.push(idx); obj.vals.push(v); } return; }
      if (typeof obj === "string") throw erreur("TypeError", "on ne peut pas modifier une lettre d'un texte (les textes ne se modifient pas) : crée un nouveau texte.", c.ligne);
      throw erreur("TypeError", decrireType(obj) + " ne se modifie pas avec des crochets.", c.ligne);
    }
    if (c.k === "attr") throw erreur("AttributeError", "on ne peut pas modifier « " + c.nom + " ».", c.ligne);
  };
  Machine.prototype.position = function (n, idx, ligne) {
    if (!estEntier(idx)) throw erreur("TypeError", "la position dans une liste doit être un nombre entier, pas " + decrireType(idx) + ".", ligne);
    var i = idx < 0 ? n + idx : idx;
    if (i < 0 || i >= n) throw erreur("IndexError", "la position " + idx + " n'existe pas : il y a " + n + " élément" + (n > 1 ? "s" : "") + " (positions 0 à " + (n - 1) + ").", ligne);
    return i;
  };
  Machine.prototype.iterable = function (v, ligne) {
    if (estTableau(v)) { var copie = v; return { longueur: function () { return copie.length; }, a: function (i) { return copie[i]; } }; }
    if (v instanceof PyTuple) return { longueur: function () { return v.items.length; }, a: function (i) { return v.items[i]; } };
    if (typeof v === "string") return { longueur: function () { return v.length; }, a: function (i) { return v[i]; } };
    if (v instanceof PyRange) {
      var n = v.pas > 0 ? Math.max(0, Math.ceil((v.fin - v.deb) / v.pas)) : Math.max(0, Math.ceil((v.deb - v.fin) / -v.pas));
      return { longueur: function () { return n; }, a: function (i) { return v.deb + i * v.pas; } };
    }
    if (v instanceof PyDict) return { longueur: function () { return v.cles.length; }, a: function (i) { return v.cles[i]; } };
    throw erreur("TypeError", "on ne peut pas parcourir " + decrireType(v) + " avec for (il faut une liste, un texte ou range(…)).", ligne);
  };

  // --- Expressions -----------------------------------------------------------------------------------
  Machine.prototype.ev = function* (e, cadre) {
    switch (e.k) {
      case "num": return e.float ? new PyFloat(e.v) : e.v;
      case "str": return e.v;
      case "const": return e.v;
      case "paren": return yield* this.ev(e.a, cadre);
      case "nom": return this.lire(e.nom, cadre, e.ligne);
      case "fstr": {
        var s = "";
        for (var i = 0; i < e.parts.length; i++) {
          var p = e.parts[i];
          if (typeof p === "string") s += p;
          else if (p.k === "fval") s += this.formatSpec(yield* this.ev(p.e, cadre), p.spec, e.ligne);
          else s += yield* this.ev(p, cadre);
        }
        return s;
      }
      case "liste": { var l = []; for (var j = 0; j < e.elts.length; j++) l.push(yield* this.ev(e.elts[j], cadre)); return l; }
      case "tuple": { var t = []; for (var k = 0; k < e.elts.length; k++) t.push(yield* this.ev(e.elts[k], cadre)); return new PyTuple(t); }
      case "dict": { var d = new PyDict(); for (var q = 0; q < e.cles.length; q++) { var kk = yield* this.ev(e.cles[q], cadre), vv = yield* this.ev(e.vals[q], cadre); var pos = d.trouver(kk); if (pos >= 0) d.vals[pos] = vv; else { d.cles.push(kk); d.vals.push(vv); } } return d; }
      case "comprehension": {
        var src = this.iterable(yield* this.ev(e.iter, cadre), e.ligne), res = [];
        for (var z = 0; z < src.longueur(); z++) {
          yield* this.affecter(e.cible, src.a(z), cadre);
          if (e.cond && !vrai(yield* this.ev(e.cond, cadre))) continue;
          res.push(yield* this.ev(e.elt, cadre));
        }
        return res;
      }
      case "ternaire": return vrai(yield* this.ev(e.test, cadre)) ? yield* this.ev(e.oui, cadre) : yield* this.ev(e.non, cadre);
      case "bool": {
        var a = yield* this.ev(e.a, cadre);
        if (e.op === "and") return vrai(a) ? yield* this.ev(e.b, cadre) : a;
        return vrai(a) ? a : yield* this.ev(e.b, cadre);
      }
      case "not": return !vrai(yield* this.ev(e.a, cadre));
      case "unaire": {
        var u = yield* this.ev(e.a, cadre);
        if (typeof u === "boolean") u = u ? 1 : 0;
        if (!estNombre(u)) throw erreur("TypeError", "le signe « " + e.op + " » ne s'applique qu'à un nombre, pas à " + decrireType(u) + ".", e.ligne);
        if (e.op === "+") return u;
        return u instanceof PyFloat ? new PyFloat(-u.v) : -u;
      }
      case "bin": {
        var ga = yield* this.ev(e.a, cadre), dr = yield* this.ev(e.b, cadre);
        return this.binaire(e.op, ga, dr, e.ligne);
      }
      case "compare": {
        var gauche = yield* this.ev(e.a, cadre);
        for (var c = 0; c < e.ops.length; c++) {
          var droite = yield* this.ev(e.vals[c], cadre);
          if (!this.comparer(e.ops[c], gauche, droite, e.ligne)) return false;
          gauche = droite;
        }
        return true;
      }
      case "attr": {
        var obj = yield* this.ev(e.obj, cadre);
        return this.attribut(obj, e.nom, e.ligne);
      }
      case "indice": {
        var o = yield* this.ev(e.obj, cadre), idx = yield* this.ev(e.idx, cadre);
        if (estTableau(o)) return o[this.position(o.length, idx, e.ligne)];
        if (o instanceof PyTuple) return o.items[this.position(o.items.length, idx, e.ligne)];
        if (typeof o === "string") return o[this.position(o.length, idx, e.ligne)];
        if (o instanceof PyDict) { var pp = o.trouver(idx); if (pp < 0) throw erreur("KeyError", "la clé " + enTexte(idx, this.mode, true) + " n'existe pas dans le dictionnaire.", e.ligne); return o.vals[pp]; }
        throw erreur("TypeError", decrireType(o) + " ne s'utilise pas avec des crochets [ ].", e.ligne);
      }
      case "tranche": {
        var ob = yield* this.ev(e.obj, cadre);
        var deb = e.deb ? yield* this.ev(e.deb, cadre) : null, fin = e.fin ? yield* this.ev(e.fin, cadre) : null;
        var seq = estTableau(ob) ? ob : typeof ob === "string" ? ob : ob instanceof PyTuple ? ob.items : null;
        if (!seq) throw erreur("TypeError", decrireType(ob) + " ne se découpe pas avec [ : ].", e.ligne);
        var n = seq.length, d0 = deb === null ? 0 : num(deb), f0 = fin === null ? n : num(fin);
        if (d0 < 0) d0 = Math.max(0, n + d0); if (f0 < 0) f0 = Math.max(0, n + f0);
        var r = seq.slice(Math.min(d0, n), Math.min(f0, n));
        return ob instanceof PyTuple ? new PyTuple(r) : r;
      }
      case "appel": {
        var f = yield* this.ev(e.f, cadre);
        var args = [];
        for (var ai = 0; ai < e.args.length; ai++) args.push(yield* this.ev(e.args[ai], cadre));
        var kw = {};
        for (var ki = 0; ki < e.kw.length; ki++) kw[e.kw[ki].nom] = yield* this.ev(e.kw[ki].val, cadre);
        var nomF = e.f.k === "attr" ? (e.f.obj.k === "nom" ? e.f.obj.nom + "." : "") + e.f.nom : e.f.k === "nom" ? e.f.nom : "?";
        this.appels[nomF] = (this.appels[nomF] || 0) + 1;
        return yield* this.appeler(f, args, kw, e.ligne, nomF);
      }
    }
    throw erreur("SyntaxError", "expression inconnue.", e.ligne);
  };
  Machine.prototype.formatSpec = function (v, spec, ligne) {
    if (!spec) return enTexte(v, this.mode);
    var m = /^([<>^]?)(\d*)(?:\.(\d+))?([dfs%]?)$/.exec(spec);
    var s;
    if (m[4] === "f" || (m[3] !== undefined && m[4] !== "s")) { if (!estNombre(v)) throw erreur("ValueError", "le format « ." + m[3] + "f » demande un nombre.", ligne); s = num(v).toFixed(m[3] === undefined ? 6 : Number(m[3])); }
    else if (m[4] === "%") s = (num(v) * 100).toFixed(m[3] === undefined ? 6 : Number(m[3])) + "%";
    else if (m[4] === "d") { if (!estEntier(v)) throw erreur("ValueError", "le format « d » demande un nombre entier.", ligne); s = String(v); }
    else s = enTexte(v, this.mode);
    var larg = Number(m[2] || 0);
    if (s.length < larg) { var pad = Array(larg - s.length + 1).join(" "); s = m[1] === "<" || (!m[1] && !estNombre(v)) ? s + pad : m[1] === "^" ? pad.slice(0, pad.length >> 1) + s + pad.slice(pad.length >> 1) : pad + s; }
    return s;
  };
  Machine.prototype.binaire = function (op, a, b, ligne) {
    if (typeof a === "boolean" && estNombre(b)) a = a ? 1 : 0;
    if (typeof b === "boolean" && estNombre(a)) b = b ? 1 : 0;
    if (estNombre(a) && estNombre(b)) {
      var x = num(a), y = num(b), flottant = a instanceof PyFloat || b instanceof PyFloat;
      switch (op) {
        case "+": return flottant ? new PyFloat(x + y) : x + y;
        case "-": return flottant ? new PyFloat(x - y) : x - y;
        case "*": return flottant ? new PyFloat(x * y) : x * y;
        case "/":
          if (y === 0) throw erreur("ZeroDivisionError", "division par zéro impossible.", ligne);
          return new PyFloat(x / y);
        case "//":
          if (y === 0) throw erreur("ZeroDivisionError", "division par zéro impossible.", ligne);
          return flottant ? new PyFloat(Math.floor(x / y)) : Math.floor(x / y);
        case "%":
          if (y === 0) throw erreur("ZeroDivisionError", "reste d'une division par zéro impossible.", ligne);
          var r = x - Math.floor(x / y) * y;
          return flottant ? new PyFloat(r) : r;
        case "**": var p = Math.pow(x, y); return flottant || y < 0 ? new PyFloat(p) : p;
      }
    }
    if (op === "+") {
      if (typeof a === "string" && typeof b === "string") return a + b;
      if (estTableau(a) && estTableau(b)) return a.concat(b);
      if (a instanceof PyTuple && b instanceof PyTuple) return new PyTuple(a.items.concat(b.items));
      if (this.mode === "makecode" && (typeof a === "string" || typeof b === "string") && (estNombre(a) || estNombre(b))) {
        throw erreur("TypeError", "on ne peut pas coller un texte et un nombre avec « + » : transforme le nombre en texte avec str(…).", ligne);
      }
      if (typeof a === "string" || typeof b === "string") throw erreur("TypeError", "on ne peut pas additionner " + decrireType(a) + " et " + decrireType(b) + (estNombre(a) || estNombre(b) ? " : pour coller un nombre à un texte, utilise str(nombre) ; pour calculer avec un texte tapé, utilise int(texte)." : "."), ligne);
    }
    if (op === "*") {
      if (typeof a === "string" && estEntier(b)) return b > 0 ? Array(b + 1).join(a) : "";
      if (estEntier(a) && typeof b === "string") return a > 0 ? Array(a + 1).join(b) : "";
      if (estTableau(a) && estEntier(b)) { var res = []; for (var i = 0; i < b; i++) res = res.concat(a); return res; }
    }
    if (op === "%" && typeof a === "string") throw erreur("TypeError", "« % » avec un texte n'est pas utilisé dans ce cours : utilise une f-string.", ligne);
    throw erreur("TypeError", "l'opération « " + op + " » est impossible entre " + decrireType(a) + " et " + decrireType(b) + (typeof a === "string" || typeof b === "string" ? " (un texte tapé avec input doit être converti avec int(…) ou float(…) pour calculer)." : "."), ligne);
  };
  Machine.prototype.comparer = function (op, a, b, ligne) {
    switch (op) {
      case "==": return egal(a, b);
      case "!=": return !egal(a, b);
      case "is": return a === b || (a === null && b === null) || (typeof a === "boolean" && a === b);
      case "is not": return !(a === b || (a === null && b === null));
      case "in": case "not in": {
        var dedans;
        if (typeof b === "string") { if (typeof a !== "string") throw erreur("TypeError", "pour chercher dans un texte, il faut un texte.", ligne); dedans = b.indexOf(a) >= 0; }
        else if (b instanceof PyDict) dedans = b.trouver(a) >= 0;
        else { var it = this.iterable(b, ligne); dedans = false; for (var i = 0; i < it.longueur(); i++) if (egal(it.a(i), a)) { dedans = true; break; } }
        return op === "in" ? dedans : !dedans;
      }
    }
    if (typeof a === "boolean") a = a ? 1 : 0;
    if (typeof b === "boolean") b = b ? 1 : 0;
    var ok = (estNombre(a) && estNombre(b)) || (typeof a === "string" && typeof b === "string");
    if (!ok) throw erreur("TypeError", "on ne peut pas comparer " + decrireType(a) + " et " + decrireType(b) + " avec « " + op + " »" + ((typeof a === "string") !== (typeof b === "string") ? " (un texte tapé avec input doit être converti avec int(…) pour être comparé à un nombre)." : "."), ligne);
    var x = typeof a === "string" ? a : num(a), y = typeof b === "string" ? b : num(b);
    switch (op) { case "<": return x < y; case ">": return x > y; case "<=": return x <= y; case ">=": return x >= y; }
    return false;
  };
  Machine.prototype.attribut = function (obj, nom, ligne) {
    if (obj instanceof PyModule) {
      if (Object.prototype.hasOwnProperty.call(obj.attrs, nom)) return obj.attrs[nom];
      var cands = Object.keys(obj.attrs).filter(function (k) { return k.toLowerCase() === nom.toLowerCase() || distanceEdition(k, nom) === 1; });
      throw erreur("AttributeError", "« " + obj.nom + "." + nom + " » n'existe pas." + (cands.length ? " Voulais-tu écrire « " + obj.nom + "." + cands[0] + " » ?" : ""), ligne);
    }
    var m = this.methode(obj, nom, ligne);
    if (m) return new PyMethode(obj, nom, m);
    throw erreur("AttributeError", decrireType(obj) + " n'a pas de « ." + nom + " ».", ligne);
  };
  Machine.prototype.methode = function (obj, nom, ligne) {
    var self = this;
    if (typeof obj === "string") {
      var S = {
        upper: function () { return obj.toUpperCase(); }, lower: function () { return obj.toLowerCase(); },
        capitalize: function () { return obj.charAt(0).toUpperCase() + obj.slice(1).toLowerCase(); },
        title: function () { return obj.replace(/\w\S*/g, function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }); },
        strip: function (c) { return c === undefined || c === null ? obj.trim() : obj.replace(new RegExp("^[" + echapper(c) + "]+|[" + echapper(c) + "]+$", "g"), ""); },
        lstrip: function () { return obj.replace(/^\s+/, ""); }, rstrip: function () { return obj.replace(/\s+$/, ""); },
        split: function (sep) { return sep === undefined || sep === null ? obj.trim().split(/\s+/).filter(function (x) { return x; }) : obj.split(sep); },
        replace: function (a, b) { return obj.split(a).join(b); },
        startswith: function (p) { return obj.indexOf(p) === 0; }, endswith: function (p) { return obj.length >= p.length && obj.slice(obj.length - p.length) === p; },
        find: function (p) { return obj.indexOf(p); }, index: function (p) { var i = obj.indexOf(p); if (i < 0) throw erreur("ValueError", "« " + p + " » n'est pas dans le texte.", ligne); return i; },
        count: function (p) { return p ? obj.split(p).length - 1 : obj.length + 1; },
        isdigit: function () { return /^\d+$/.test(obj); }, isalpha: function () { return /^[A-Za-zÀ-ÿ]+$/.test(obj); },
        isupper: function () { return /[A-Z]/.test(obj) && obj === obj.toUpperCase(); }, islower: function () { return /[a-z]/.test(obj) && obj === obj.toLowerCase(); },
        isalnum: function () { return /^[A-Za-z0-9À-ÿ]+$/.test(obj); }, isspace: function () { return /^\s+$/.test(obj); },
        join: function (l) { return self.iterableListe(l, ligne).map(function (x) { if (typeof x !== "string") throw erreur("TypeError", "join ne colle que des textes (utilise str(…)).", ligne); return x; }).join(obj); },
        zfill: function (n) { var s = obj; while (s.length < n) s = "0" + s; return s; },
        center: function (n) { var s = obj; while (s.length < n) s = s.length % 2 ? s + " " : " " + s; return s; },
      };
      return S[nom] || null;
    }
    if (estTableau(obj)) {
      var L = {
        append: function (x) { obj.push(x); return null; },
        insert: function (i, x) { var p = num(i); if (p < 0) p = Math.max(0, obj.length + p); obj.splice(Math.min(p, obj.length), 0, x); return null; },
        pop: function (i) { if (!obj.length) throw erreur("IndexError", "pop sur une liste vide.", ligne); if (i === undefined) return obj.pop(); var p = self.position(obj.length, i, ligne); return obj.splice(p, 1)[0]; },
        remove: function (x) { for (var i = 0; i < obj.length; i++) if (egal(obj[i], x)) { obj.splice(i, 1); return null; } throw erreur("ValueError", enTexte(x, self.mode, true) + " n'est pas dans la liste.", ligne); },
        index: function (x) { for (var i = 0; i < obj.length; i++) if (egal(obj[i], x)) return i; throw erreur("ValueError", enTexte(x, self.mode, true) + " n'est pas dans la liste.", ligne); },
        count: function (x) { return obj.filter(function (y) { return egal(x, y); }).length; },
        sort: function () { var t = trier(obj, ligne); obj.length = 0; Array.prototype.push.apply(obj, t); return null; },
        reverse: function () { obj.reverse(); return null; },
        clear: function () { obj.length = 0; return null; },
        extend: function (l) { Array.prototype.push.apply(obj, self.iterableListe(l, ligne)); return null; },
        copy: function () { return obj.slice(); },
      };
      return L[nom] || null;
    }
    if (obj instanceof PyDict) {
      var D = {
        get: function (k, d) { var p = obj.trouver(k); return p >= 0 ? obj.vals[p] : (d === undefined ? null : d); },
        keys: function () { return obj.cles.slice(); }, values: function () { return obj.vals.slice(); },
        items: function () { return obj.cles.map(function (k, i) { return new PyTuple([k, obj.vals[i]]); }); },
      };
      return D[nom] || null;
    }
    return null;
  };
  function echapper(c) { return String(c).replace(/[\\\]\[^-]/g, "\\$&"); }
  function trier(liste, ligne) {
    var types = {};
    liste.forEach(function (x) { types[estNombre(x) || typeof x === "boolean" ? "n" : typeof x === "string" ? "s" : "autre"] = 1; });
    if (Object.keys(types).length > 1 || types.autre) throw erreur("TypeError", "on ne peut trier qu'une liste de nombres ou une liste de textes.", ligne);
    return liste.slice().sort(function (a, b) { var x = typeof a === "string" ? a : num(a), y = typeof b === "string" ? b : num(b); return x < y ? -1 : x > y ? 1 : 0; });
  }
  Machine.prototype.iterableListe = function (v, ligne) { var it = this.iterable(v, ligne), r = []; for (var i = 0; i < it.longueur(); i++) r.push(it.a(i)); return r; };

  Machine.prototype.appeler = function* (f, args, kw, ligne, nomF) {
    if (f instanceof PyFonction) {
      var d = f.def;
      var nMin = d.params.length - d.defauts.length;
      if (args.length > d.params.length) throw erreur("TypeError", "la fonction " + d.nom + " attend " + d.params.length + " valeur" + (d.params.length > 1 ? "s" : "") + " entre parenthèses, mais en reçoit " + args.length + ".", ligne);
      var cadre = { def: d, vars: {} };
      for (var i = 0; i < d.params.length; i++) {
        if (i < args.length) cadre.vars[d.params[i]] = args[i];
        else if (Object.prototype.hasOwnProperty.call(kw, d.params[i])) cadre.vars[d.params[i]] = kw[d.params[i]];
        else if (i >= nMin) cadre.vars[d.params[i]] = yield* this.ev(d.defauts[i - nMin], null);
        else throw erreur("TypeError", "la fonction " + d.nom + " attend " + nMin + " valeur" + (nMin > 1 ? "s" : "") + " entre parenthèses (" + d.params.slice(0, nMin).join(", ") + "), mais en reçoit " + args.length + ".", ligne);
      }
      this.profondeur = (this.profondeur || 0) + 1;
      if (this.profondeur > 200) { this.profondeur = 0; throw erreur("RecursionError", "trop d'appels de fonctions imbriqués (une fonction qui s'appelle elle-même sans fin ?).", ligne); }
      try {
        var r = yield* this.execBloc(d.corps, { def: d.locales ? d : d, vars: cadre.vars });
        if (r === BREAK || r === CONTINUE) return null;
        return r ? r.valeur : null;
      } finally { this.profondeur--; }
    }
    if (f instanceof Natif) {
      if (f.gen) return yield* f.fn.call(this, args, kw, ligne);
      return f.fn.call(this, args, kw, ligne);
    }
    if (f instanceof PyMethode) return f.fn.apply(null, args);
    throw erreur("TypeError", decrireType(f) + " ne peut pas être appelé(e) avec des parenthèses" + (typeof f === "string" || estNombre(f) ? " (une variable porte peut-être le même nom qu'une fonction ?)." : "."), ligne);
  };

  // =====================================================================================================
  // Fonctions natives, modules Python et API de la carte
  // =====================================================================================================
  function natif(nom, fn) { return new Natif(nom, fn, false); }
  function natifGen(nom, fn) { return new Natif(nom, fn, true); }
  function entierDe(v, ligne, quoi) {
    if (typeof v === "boolean") return v ? 1 : 0;
    if (!estNombre(v)) throw erreur("TypeError", (quoi || "cette valeur") + " doit être un nombre, pas " + decrireType(v) + ".", ligne);
    return Math.trunc ? Math.trunc(num(v)) : (num(v) < 0 ? Math.ceil(num(v)) : Math.floor(num(v)));
  }
  function nombreDe(v, ligne, quoi) {
    if (typeof v === "boolean") return v ? 1 : 0;
    if (!estNombre(v)) throw erreur("TypeError", (quoi || "cette valeur") + " doit être un nombre, pas " + decrireType(v) + ".", ligne);
    return num(v);
  }
  function enums(nomType, noms) { var o = {}; noms.forEach(function (n) { o[n] = new Enum(nomType + "." + n, n); }); return new PyModule(nomType, o); }

  Machine.prototype.creerNatifs = function () {
    var M = this, monde = this.monde;
    var hasard = graine(M.scenario.graine || 12345);
    function aleatoire(a, b) { return a + Math.floor(hasard() * (b - a + 1)); }
    var N = {
      print: natif("print", function (args, kw) {
        var sep = kw.sep === undefined ? " " : enTexte(kw.sep, M.mode), fin = kw.end === undefined ? "\n" : enTexte(kw.end, M.mode);
        M.ecrireSortie(args.map(function (a) { return enTexte(a, M.mode); }).join(sep) + fin);
        return null;
      }),
      input: natifGen("input", function* (args) {
        var invite = args.length ? enTexte(args[0], M.mode) : "";
        if (invite) M.ecrireSortie(invite);
        var v;
        if (M.entrees.length) v = String(M.entrees.shift());
        else if (M.interactif) v = yield new Signal("saisie", invite);
        else throw erreur("EOFError", "le programme demande une valeur de plus (input) que ce que le test lui donne.", M.ligneCourante);
        M.ecrireSortie(v + "\n", true);
        return v;
      }),
      int: natif("int", function (args, kw, ligne) {
        var v = args[0];
        if (v === undefined) return 0;
        if (typeof v === "string") {
          var t = v.trim();
          if (!/^[-+]?\d+$/.test(t)) throw erreur("ValueError", "int() ne peut pas transformer « " + v + " » en nombre entier" + (/^[-+]?\d*[.,]\d+$/.test(t) ? " (c'est un nombre décimal : utilise float(…), avec un point et pas une virgule)." : "."), ligne);
          return parseInt(t, 10);
        }
        return entierDe(v, ligne, "la valeur donnée à int()");
      }),
      float: natif("float", function (args, kw, ligne) {
        var v = args[0];
        if (v === undefined) return new PyFloat(0);
        if (typeof v === "string") {
          var t = v.trim();
          if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) throw erreur("ValueError", "float() ne peut pas transformer « " + v + " » en nombre" + (/,/.test(t) ? " (en Python, les décimales s'écrivent avec un point : 2.5)." : "."), ligne);
          return new PyFloat(parseFloat(t));
        }
        return new PyFloat(nombreDe(v, ligne, "la valeur donnée à float()"));
      }),
      str: natif("str", function (args) { return args.length ? enTexte(args[0], M.mode) : ""; }),
      bool: natif("bool", function (args) { return args.length ? vrai(args[0]) : false; }),
      len: natif("len", function (args, kw, ligne) {
        var v = args[0];
        if (typeof v === "string" || estTableau(v)) return v.length;
        if (v instanceof PyTuple) return v.items.length;
        if (v instanceof PyDict) return v.cles.length;
        if (v instanceof PyRange) return M.iterable(v, ligne).longueur();
        throw erreur("TypeError", "len() mesure un texte ou une liste, pas " + decrireType(v) + ".", ligne);
      }),
      range: natif("range", function (args, kw, ligne) {
        var a = args.map(function (x) { if (!estEntier(x) && typeof x !== "boolean") throw erreur("TypeError", "range() demande des nombres entiers, pas " + decrireType(x) + (typeof x === "string" ? " (as-tu oublié int(…) autour de input ?)" : "") + ".", ligne); return Number(x); });
        if (!a.length || a.length > 3) throw erreur("TypeError", "range() demande 1 à 3 nombres : range(fin), range(début, fin) ou range(début, fin, pas).", ligne);
        if (a[2] === 0) throw erreur("ValueError", "le pas de range() ne peut pas être 0.", ligne);
        return a.length === 1 ? new PyRange(0, a[0], 1) : new PyRange(a[0], a[1], a.length > 2 ? a[2] : 1);
      }),
      abs: natif("abs", function (args, kw, ligne) { var v = args[0]; nombreDe(v, ligne); return v instanceof PyFloat ? new PyFloat(Math.abs(v.v)) : Math.abs(v); }),
      round: natif("round", function (args, kw, ligne) {
        var x = nombreDe(args[0], ligne), n = args.length > 1 ? entierDe(args[1], ligne) : null;
        if (n === null) { var r = Math.round(x); if (Math.abs(x % 1) === 0.5) r = 2 * Math.round(x / 2); return r; }
        var f = Math.pow(10, n); return new PyFloat(Math.round(x * f) / f);
      }),
      min: natif("min", function (args, kw, ligne) { var l = args.length === 1 ? M.iterableListe(args[0], ligne) : args; if (!l.length) throw erreur("ValueError", "min() d'une liste vide.", ligne); return trier(l, ligne)[0]; }),
      max: natif("max", function (args, kw, ligne) { var l = args.length === 1 ? M.iterableListe(args[0], ligne) : args; if (!l.length) throw erreur("ValueError", "max() d'une liste vide.", ligne); var t = trier(l, ligne); return t[t.length - 1]; }),
      sum: natif("sum", function (args, kw, ligne) { var l = M.iterableListe(args[0], ligne), s = 0; l.forEach(function (x) { s = M.binaire("+", s, x, ligne); }); return s; }),
      sorted: natif("sorted", function (args, kw, ligne) { var t = trier(M.iterableListe(args[0], ligne), ligne); if (kw.reverse && vrai(kw.reverse)) t.reverse(); return t; }),
      list: natif("list", function (args, kw, ligne) { return args.length ? M.iterableListe(args[0], ligne) : []; }),
      ord: natif("ord", function (args, kw, ligne) { if (typeof args[0] !== "string" || args[0].length !== 1) throw erreur("TypeError", "ord() demande un seul caractère.", ligne); return args[0].charCodeAt(0); }),
      chr: natif("chr", function (args, kw, ligne) { return String.fromCharCode(entierDe(args[0], ligne)); }),
      type: natif("type", function (args) { return "<class '" + nomType(args[0]) + "'>"; }),
      enumerate: natif("enumerate", function (args, kw, ligne) { return M.iterableListe(args[0], ligne).map(function (x, i) { return new PyTuple([i, x]); }); }),
      randint: natif("randint", function (args, kw, ligne) { return aleatoire(entierDe(args[0], ligne), entierDe(args[1], ligne)); }),
    };
    var rnd = new PyModule("random", {
      randint: N.randint,
      random: natif("random", function () { return new PyFloat(hasard()); }),
      choice: natif("choice", function (args, kw, ligne) { var l = M.iterableListe(args[0], ligne); if (!l.length) throw erreur("IndexError", "choice() sur une liste vide.", ligne); return l[Math.floor(hasard() * l.length)]; }),
      shuffle: natif("shuffle", function (args) { var l = args[0]; for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(hasard() * (i + 1)); var t = l[i]; l[i] = l[j]; l[j] = t; } return null; }),
      randrange: natif("randrange", function (args, kw, ligne) { var a = args.length > 1 ? entierDe(args[0], ligne) : 0, b = entierDe(args[args.length > 1 ? 1 : 0], ligne); return aleatoire(a, b - 1); }),
    });
    var math = new PyModule("math", {
      sqrt: natif("sqrt", function (args, kw, ligne) { var x = nombreDe(args[0], ligne); if (x < 0) throw erreur("ValueError", "racine carrée d'un nombre négatif.", ligne); return new PyFloat(Math.sqrt(x)); }),
      floor: natif("floor", function (args, kw, ligne) { return Math.floor(nombreDe(args[0], ligne)); }),
      ceil: natif("ceil", function (args, kw, ligne) { return Math.ceil(nombreDe(args[0], ligne)); }),
      pi: new PyFloat(Math.PI),
    });
    var temps = new PyModule("time", {
      sleep: natifGen("sleep", function* (args, kw, ligne) { yield new Signal("attente", Math.max(0, nombreDe(args[0], ligne) * 1000)); return null; }),
    });

    // --- API de la carte (mêmes noms que l'éditeur de la classe) ---------------------------------------
    var Button = enums("Button", ["A", "B", "AB"]);
    var Gesture = enums("Gesture", ["SHAKE", "LOGO_UP", "LOGO_DOWN", "SCREEN_UP", "SCREEN_DOWN", "TILT_LEFT", "TILT_RIGHT", "FREE_FALL"]);
    var IconNames = enums("IconNames", Object.keys(ICONES));
    var ArrowNames = enums("ArrowNames", Object.keys(FLECHES));
    var Dimension = enums("Dimension", ["X", "Y", "Z", "STRENGTH"]);
    var TouchButtonEvent = enums("TouchButtonEvent", ["PRESSED", "TOUCHED", "RELEASED", "LONG_PRESSED"]);
    var BeatFraction = enums("BeatFraction", ["WHOLE", "HALF", "QUARTER", "EIGHTH", "SIXTEENTH", "DOUBLE", "BREVE"]);
    var MelodyOptions = enums("MelodyOptions", ["ONCE", "FOREVER", "ONCE_IN_BACKGROUND", "FOREVER_IN_BACKGROUND"]);
    var Melodies = enums("Melodies", Object.keys(MELODIES));
    var Note = new PyModule("Note", {}); Object.keys(NOTES).forEach(function (k) { Note.attrs[k] = NOTES[k]; });
    var tempo = 120;
    function enumDe(v, type, ligne, quoi) { if (!(v instanceof Enum) || v.nom.indexOf(type + ".") !== 0) throw erreur("TypeError", quoi + " attend une valeur " + type + ".… (par exemple " + type + "." + (type === "Button" ? "A" : type === "IconNames" ? "HEART" : "SHAKE") + "), pas " + enTexte(v, M.mode, true) + ".", ligne); return v.valeur; }
    function fonctionDe(v, ligne, quoi) { if (!(v instanceof PyFonction)) throw erreur("TypeError", quoi + " attend le NOM d'une fonction définie avec def (sans parenthèses).", ligne); return v; }
    function afficherMotif(m) { var g = motif(m); for (var y = 0; y < 5; y++) for (var x = 0; x < 5; x++) monde.grille[y][x] = g[y][x]; monde.noter(M.t); }
    function* defiler(texte, intervalle) {
      texte = String(texte);
      if (texte.length <= 1) { afficherMotif(POLICE[texte.toUpperCase()] || POLICE["?"]); yield new Signal("attente", intervalle * 5); return; }
      var cols = [];
      var vide = [0, 0, 0, 0, 0];
      for (var i = 0; i < 5; i++) cols.push(vide);
      for (var c = 0; c < texte.length; c++) {
        var g = motif(POLICE[texte.charAt(c).toUpperCase()] || POLICE["?"]);
        for (var x = 0; x < 5; x++) cols.push([g[0][x], g[1][x], g[2][x], g[3][x], g[4][x]]);
        cols.push(vide);
      }
      for (var d = 0; d + 5 <= cols.length; d++) {
        for (var y = 0; y < 5; y++) for (var xx = 0; xx < 5; xx++) monde.grille[y][xx] = cols[d + xx][y];
        monde.noter(M.t);
        yield new Signal("attente", intervalle);
      }
      for (var y2 = 0; y2 < 5; y2++) for (var x2 = 0; x2 < 5; x2++) monde.grille[y2][x2] = 0;
      monde.noter(M.t);
    }
    function coord(v, ligne) { return entierDe(v, ligne, "la coordonnée"); }
    function horsGrille(x, y) { return x < 0 || x > 4 || y < 0 || y > 4; }
    var basic = new PyModule("basic", {
      show_number: natifGen("show_number", function* (args, kw, ligne) {
        var v = args[0];
        if (!estNombre(v) && typeof v !== "boolean") throw erreur("TypeError", "basic.show_number affiche un nombre ; pour un texte, utilise basic.show_string.", ligne);
        var t = typeof v === "boolean" ? (v ? "1" : "0") : enTexte(v instanceof PyFloat ? new PyFloat(Math.round(v.v * 100) / 100) : v, "makecode");
        monde.affichages.push({ t: M.t, quoi: "nombre", valeur: t });
        yield* defiler(t, args.length > 1 ? nombreDe(args[1], ligne) : 150);
        return null;
      }),
      show_string: natifGen("show_string", function* (args, kw, ligne) {
        var v = args[0];
        if (typeof v !== "string") {
          if (M.mode === "makecode" && estNombre(v)) throw erreur("TypeError", "basic.show_string affiche un texte ; pour un nombre, utilise basic.show_number (ou str(…)).", ligne);
          v = enTexte(v, M.mode);
        }
        monde.affichages.push({ t: M.t, quoi: "texte", valeur: v });
        yield* defiler(v, args.length > 1 ? nombreDe(args[1], ligne) : 150);
        return null;
      }),
      show_icon: natifGen("show_icon", function* (args, kw, ligne) {
        var nom = enumDe(args[0], "IconNames", ligne, "basic.show_icon");
        monde.affichages.push({ t: M.t, quoi: "icone", valeur: nom });
        afficherMotif(ICONES[nom]);
        yield new Signal("attente", args.length > 1 ? nombreDe(args[1], ligne) : 600);
        return null;
      }),
      show_arrow: natifGen("show_arrow", function* (args, kw, ligne) {
        var nom = enumDe(args[0], "ArrowNames", ligne, "basic.show_arrow");
        monde.affichages.push({ t: M.t, quoi: "fleche", valeur: nom });
        afficherMotif(FLECHES[nom]);
        yield new Signal("attente", 600);
        return null;
      }),
      show_leds: natifGen("show_leds", function* (args, kw, ligne) {
        var lignes = String(args[0] || "").split("\n").map(function (l) { return l.replace(/\s+/g, ""); }).filter(function (l) { return l; });
        if (lignes.length !== 5 || lignes.some(function (l) { return !/^[#.]{5}$/.test(l); })) throw erreur("ValueError", "basic.show_leds attend un dessin de 5 lignes de 5 caractères # (allumée) ou . (éteinte).", ligne);
        var m = lignes.map(function (l) { return l.replace(/#/g, "1").replace(/\./g, "0"); }).join(":");
        monde.affichages.push({ t: M.t, quoi: "leds", valeur: m.replace(/:/g, "") });
        afficherMotif(m);
        yield new Signal("attente", args.length > 1 ? nombreDe(args[1], ligne) : 400);
        return null;
      }),
      clear_screen: natif("clear_screen", function () { afficherMotif("00000:00000:00000:00000:00000"); monde.affichages.push({ t: M.t, quoi: "efface", valeur: "" }); return null; }),
      pause: natifGen("pause", function* (args, kw, ligne) { var ms = nombreDe(args[0], ligne, "la durée de la pause"); yield new Signal("attente", Math.max(0, ms)); return null; }),
      forever: natif("forever", function (args, kw, ligne) {
        var f = fonctionDe(args[0], ligne, "basic.forever");
        M.lancerFibre("toujours:" + f.nom, (function* () { for (;;) { yield* M.appeler(f, [], {}, ligne, f.nom); yield new Signal("attente", 20); } })());
        return null;
      }),
    });
    var input = new PyModule("input", {
      on_button_pressed: natif("on_button_pressed", function (args, kw, ligne) { var b = enumDe(args[0], "Button", ligne, "input.on_button_pressed"); M.gestionnaires.bouton[b] = fonctionDe(args[1], ligne, "input.on_button_pressed"); return null; }),
      on_gesture: natif("on_gesture", function (args, kw, ligne) { var g = enumDe(args[0], "Gesture", ligne, "input.on_gesture"); M.gestionnaires.geste[g] = fonctionDe(args[1], ligne, "input.on_gesture"); return null; }),
      on_logo_event: natif("on_logo_event", function (args, kw, ligne) { M.gestionnaires.logo.push(fonctionDe(args[1], ligne, "input.on_logo_event")); return null; }),
      button_is_pressed: natif("button_is_pressed", function (args, kw, ligne) { var b = enumDe(args[0], "Button", ligne, "input.button_is_pressed"); return b === "AB" ? monde.boutons.A && monde.boutons.B : !!monde.boutons[b]; }),
      logo_is_pressed: natif("logo_is_pressed", function () { return !!monde.boutons.logo; }),
      temperature: natif("temperature", function () { return Math.round(monde.capteurs.temperature); }),
      light_level: natif("light_level", function () { return Math.round(monde.capteurs.lumiere); }),
      sound_level: natif("sound_level", function () { return Math.round(monde.capteurs.son); }),
      compass_heading: natif("compass_heading", function () { return Math.round(monde.capteurs.boussole); }),
      acceleration: natif("acceleration", function (args, kw, ligne) { var d = enumDe(args[0], "Dimension", ligne, "input.acceleration"); var c = monde.capteurs; return d === "X" ? c.accX : d === "Y" ? c.accY : d === "Z" ? c.accZ : Math.round(Math.sqrt(c.accX * c.accX + c.accY * c.accY + c.accZ * c.accZ)); }),
      running_time: natif("running_time", function () { return Math.floor(M.t); }),
    });
    var led = new PyModule("led", {
      plot: natif("plot", function (args, kw, ligne) { var x = coord(args[0], ligne), y = coord(args[1], ligne); if (!horsGrille(x, y)) { monde.grille[y][x] = 255; monde.noter(M.t); } return null; }),
      unplot: natif("unplot", function (args, kw, ligne) { var x = coord(args[0], ligne), y = coord(args[1], ligne); if (!horsGrille(x, y)) { monde.grille[y][x] = 0; monde.noter(M.t); } return null; }),
      toggle: natif("toggle", function (args, kw, ligne) { var x = coord(args[0], ligne), y = coord(args[1], ligne); if (!horsGrille(x, y)) { monde.grille[y][x] = monde.grille[y][x] ? 0 : 255; monde.noter(M.t); } return null; }),
      point: natif("point", function (args, kw, ligne) { var x = coord(args[0], ligne), y = coord(args[1], ligne); return !horsGrille(x, y) && monde.grille[y][x] > 0; }),
      plot_brightness: natif("plot_brightness", function (args, kw, ligne) { var x = coord(args[0], ligne), y = coord(args[1], ligne); if (!horsGrille(x, y)) { monde.grille[y][x] = Math.max(0, Math.min(255, entierDe(args[2], ligne))); monde.noter(M.t); } return null; }),
    });
    function* jouer(f, d) { monde.sons.push({ t: M.t, f: Math.round(f), d: Math.round(d) }); if (M.ecouteur && M.ecouteur.son) M.ecouteur.son(f, d); yield new Signal("attente", d); }
    var music = new PyModule("music", {
      play_tone: natifGen("play_tone", function* (args, kw, ligne) { yield* jouer(nombreDe(args[0], ligne, "la note"), nombreDe(args[1], ligne, "la durée")); return null; }),
      ring_tone: natif("ring_tone", function (args, kw, ligne) { monde.sons.push({ t: M.t, f: Math.round(nombreDe(args[0], ligne)), d: 0 }); if (M.ecouteur && M.ecouteur.son) M.ecouteur.son(nombreDe(args[0], ligne), 0); return null; }),
      rest: natifGen("rest", function* (args, kw, ligne) { yield new Signal("attente", nombreDe(args[0], ligne)); return null; }),
      stop_all_sounds: natif("stop_all_sounds", function () { if (M.ecouteur && M.ecouteur.son) M.ecouteur.son(0, 0); return null; }),
      beat: natif("beat", function (args, kw, ligne) {
        var f = args.length ? enumDe(args[0], "BeatFraction", ligne, "music.beat") : "WHOLE", b = 60000 / tempo;
        return Math.round({ WHOLE: b, HALF: b / 2, QUARTER: b / 4, EIGHTH: b / 8, SIXTEENTH: b / 16, DOUBLE: b * 2, BREVE: b * 4 }[f]);
      }),
      set_tempo: natif("set_tempo", function (args, kw, ligne) { tempo = Math.max(4, nombreDe(args[0], ligne)); return null; }),
      tempo: natif("tempo", function () { return tempo; }),
      start_melody: natifGen("start_melody", function* (args, kw, ligne) {
        var nom = args[0] instanceof Enum ? args[0].valeur : null, notes = MELODIES[nom];
        if (!notes) throw erreur("ValueError", "mélodie inconnue.", ligne);
        var b = 60000 / tempo / 4;
        for (var i = 0; i < notes.length; i++) yield* jouer(notes[i][0], notes[i][1] * b);
        return null;
      }),
      built_in_melody: natif("built_in_melody", function (args) { return args[0]; }),
    });
    var radio = new PyModule("radio", {
      set_group: natif("set_group", function (args, kw, ligne) { monde.radioGroupe = entierDe(args[0], ligne); return null; }),
      send_number: natif("send_number", function (args, kw, ligne) { monde.radioEnvois.push({ t: M.t, valeur: nombreDe(args[0], ligne), groupe: monde.radioGroupe }); return null; }),
      send_string: natif("send_string", function (args) { monde.radioEnvois.push({ t: M.t, valeur: enTexte(args[0], M.mode), groupe: monde.radioGroupe }); return null; }),
      send_value: natif("send_value", function (args, kw, ligne) { monde.radioEnvois.push({ t: M.t, valeur: enTexte(args[0], M.mode) + "=" + nombreDe(args[1], ligne), groupe: monde.radioGroupe }); return null; }),
      on_received_number: natif("on_received_number", function (args, kw, ligne) { M.gestionnaires.radioNombre.push(fonctionDe(args[0], ligne, "radio.on_received_number")); return null; }),
      on_received_string: natif("on_received_string", function (args, kw, ligne) { M.gestionnaires.radioTexte.push(fonctionDe(args[0], ligne, "radio.on_received_string")); return null; }),
    });
    var game = new PyModule("game", {}); // réservé

    // --- Rover (noms inventés ; la fiche du cours fait le lien avec l'extension du vrai robot) -------------
    function exigerRover(ligne) { if (!monde.rover) throw erreur("RuntimeError", "pas de rover dans cette mission : les commandes rover.… ne servent à rien ici.", ligne); return monde.rover; }
    function pct(v, ligne) { var p = nombreDe(v, ligne, "la vitesse"); return Math.max(-100, Math.min(100, p)); }
    var rover = new PyModule("rover", {
      moteurs: natif("moteurs", function (args, kw, ligne) { var r = exigerRover(ligne); r.vg = pct(args[0], ligne); r.vd = pct(args[1], ligne); return null; }),
      avancer: natif("avancer", function (args, kw, ligne) { var r = exigerRover(ligne), v = args.length ? pct(args[0], ligne) : 50; r.vg = v; r.vd = v; return null; }),
      reculer: natif("reculer", function (args, kw, ligne) { var r = exigerRover(ligne), v = args.length ? pct(args[0], ligne) : 50; r.vg = -v; r.vd = -v; return null; }),
      tourner_gauche: natif("tourner_gauche", function (args, kw, ligne) { var r = exigerRover(ligne), v = args.length ? pct(args[0], ligne) : 50; r.vg = -v; r.vd = v; return null; }),
      tourner_droite: natif("tourner_droite", function (args, kw, ligne) { var r = exigerRover(ligne), v = args.length ? pct(args[0], ligne) : 50; r.vg = v; r.vd = -v; return null; }),
      arreter: natif("arreter", function (args, kw, ligne) { var r = exigerRover(ligne); r.vg = 0; r.vd = 0; return null; }),
      distance: natif("distance", function (args, kw, ligne) { return exigerRover(ligne).distance(); }),
      ligne_gauche: natif("ligne_gauche", function (args, kw, ligne) { return exigerRover(ligne).capteurLigne(-1); }),
      ligne_droite: natif("ligne_droite", function (args, kw, ligne) { return exigerRover(ligne).capteurLigne(1); }),
      phares: natif("phares", function (args, kw, ligne) { exigerRover(ligne).phares = args.length ? enTexte(args[0], M.mode) : null; return null; }),
    });
    // --- Drone : commandes de haut niveau (le vrai drone se pilote par gaz, tangage, roulis et lacet) --------
    function exigerDrone(ligne) { if (!monde.drone) throw erreur("RuntimeError", "pas de drone dans cette mission : les commandes drone.… ne servent à rien ici.", ligne); return monde.drone; }
    function* volerVers(ligne, dx, dy, dz, dcap) {
      var d = exigerDrone(ligne);
      if (!d.enVol) { if (d.crash) throw erreur("RuntimeError", "le drone s'est écrasé (" + d.crash + ") : il ne répond plus.", ligne); throw erreur("RuntimeError", "le drone est au sol : il faut d'abord drone.decoller().", ligne); }
      var cap = d.cap * Math.PI / 180;
      d.cible = { x: d.x + Math.cos(cap) * dx - Math.sin(cap) * dy, y: d.y + Math.sin(cap) * dx + Math.cos(cap) * dy, z: Math.max(0, d.z + dz), cap: dcap ? d.cap + dcap : undefined };
      while (d.cible && d.enVol) yield new Signal("attente", PAS_MONDE);
      if (d.crash) throw erreur("RuntimeError", "le drone s'est écrasé (" + d.crash + ").", ligne);
    }
    var drone = new PyModule("drone", {
      armer: natif("armer", function (args, kw, ligne) { exigerDrone(ligne).arme = true; return null; }),
      decoller: natifGen("decoller", function* (args, kw, ligne) {
        var d = exigerDrone(ligne);
        if (d.crash) throw erreur("RuntimeError", "le drone s'est écrasé : il ne peut plus décoller.", ligne);
        if (!d.arme) throw erreur("RuntimeError", "sécurité : le drone doit être armé (drone.armer()) avant de décoller.", ligne);
        if (d.enVol) return null;
        d.enVol = true; d.cible = { x: d.x, y: d.y, z: 80 };
        while (d.cible && d.enVol) yield new Signal("attente", PAS_MONDE);
        return null;
      }),
      atterrir: natifGen("atterrir", function* (args, kw, ligne) {
        var d = exigerDrone(ligne);
        if (!d.enVol) return null;
        d.cible = { x: d.x, y: d.y, z: 0 };
        while (d.cible && d.enVol) yield new Signal("attente", PAS_MONDE);
        d.enVol = false; d.arme = false; d.atterrissages++; d.tAtterri = M.t;
        return null;
      }),
      monter: natifGen("monter", function* (args, kw, ligne) { yield* volerVers(ligne, 0, 0, nombreDe(args[0], ligne), 0); return null; }),
      descendre: natifGen("descendre", function* (args, kw, ligne) { yield* volerVers(ligne, 0, 0, -nombreDe(args[0], ligne), 0); return null; }),
      avancer: natifGen("avancer", function* (args, kw, ligne) { yield* volerVers(ligne, nombreDe(args[0], ligne), 0, 0, 0); return null; }),
      reculer: natifGen("reculer", function* (args, kw, ligne) { yield* volerVers(ligne, -nombreDe(args[0], ligne), 0, 0, 0); return null; }),
      gauche: natifGen("gauche", function* (args, kw, ligne) { yield* volerVers(ligne, 0, -nombreDe(args[0], ligne), 0, 0); return null; }),
      droite: natifGen("droite", function* (args, kw, ligne) { yield* volerVers(ligne, 0, nombreDe(args[0], ligne), 0, 0); return null; }),
      pivoter: natifGen("pivoter", function* (args, kw, ligne) { yield* volerVers(ligne, 0, 0, 0, nombreDe(args[0], ligne)); return null; }),
      altitude: natif("altitude", function (args, kw, ligne) { return Math.round(exigerDrone(ligne).z); }),
      batterie: natif("batterie", function (args, kw, ligne) { return Math.round(exigerDrone(ligne).batterie); }),
      en_vol: natif("en_vol", function (args, kw, ligne) { return exigerDrone(ligne).enVol; }),
    });

    N.__modules = { random: rnd, math: math, time: temps, basic: basic, input: input, led: led, music: music, radio: radio, rover: rover, drone: drone, microbit: new PyModule("microbit", {}) };
    if (this.mode === "makecode") {
      // Dans l'éditeur de la carte, tout est déjà disponible sans import
      [["basic", basic], ["input", input], ["led", led], ["music", music], ["radio", radio], ["rover", rover], ["drone", drone], ["Button", Button], ["Gesture", Gesture], ["IconNames", IconNames], ["ArrowNames", ArrowNames], ["Dimension", Dimension], ["TouchButtonEvent", TouchButtonEvent], ["BeatFraction", BeatFraction], ["MelodyOptions", MelodyOptions], ["Melodies", Melodies], ["Note", Note], ["game", game]].forEach(function (p) { N[p[0]] = p[1]; });
      N.Math = new PyModule("Math", { random_range: N.randint, floor: math.attrs.floor, sqrt: math.attrs.sqrt, round: N.round, abs: N.abs, max: N.max, min: N.min });
    }
    return N;
  };
  function graine(s) { var h = s >>> 0 || 1; return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1000000) / 1000000; }; }

  Machine.prototype.ecrireSortie = function (texte, estSaisie) {
    // Les sorties sont gardées en lignes ; la dernière ligne peut être « ouverte » (print(…, end=""), invite d'input)
    var s = this.monde.sorties;
    if (!s.length) s.push("");
    var morceaux = String(texte).split("\n");
    s[s.length - 1] += morceaux[0];
    if (estSaisie) { this.monde.lignesSaisies = this.monde.lignesSaisies || {}; this.monde.lignesSaisies[s.length - 1] = true; }
    for (var i = 1; i < morceaux.length; i++) s.push(morceaux[i]);
    if (s.length > 5000) throw erreur("Limite", "le programme affiche trop de lignes (boucle infinie ?).", this.ligneCourante);
    if (this.ecouteur && this.ecouteur.sortie) this.ecouteur.sortie(texte, !!estSaisie);
  };
  Machine.prototype.lignesSortie = function () {
    var s = this.monde.sorties.slice();
    if (s.length && s[s.length - 1] === "") s.pop();
    return s;
  };

  // =====================================================================================================
  // Ordonnanceur
  // =====================================================================================================
  Machine.prototype.declencher = function (ev) {
    var self = this, g = this.gestionnaires, monde = this.monde;
    function lancer(f, args) { if (f) self.lancerFibre("évènement:" + f.nom, (function* () { yield* self.appeler(f, args || [], {}, f.def.ligne, f.nom); })()); }
    if (ev.bouton) {
      var b = ev.bouton === "A+B" ? "AB" : ev.bouton;
      if (b === "AB") { monde.boutons.A = true; monde.boutons.B = true; } else monde.boutons[b] = true;
      this.boutonsTenus.push({ fin: ev.t + (ev.duree || 100), b: b });
      lancer(g.bouton[b]);
    }
    if (ev.geste) { var nomG = { secouer: "SHAKE" }[ev.geste] || ev.geste; if (nomG === "SHAKE") { monde.capteurs.accX = 1800; } lancer(g.geste[nomG]); }
    if (ev.logo) { monde.boutons.logo = true; this.boutonsTenus.push({ fin: ev.t + (ev.duree || 100), b: "logo" }); g.logo.forEach(function (f) { lancer(f); }); }
    if (ev.capteurs) for (var k in ev.capteurs) monde.capteurs[k] = ev.capteurs[k];
    if (ev.radio !== undefined && (ev.groupe === undefined || ev.groupe === monde.radioGroupe)) {
      if (typeof ev.radio === "number") g.radioNombre.forEach(function (f) { lancer(f, [ev.radio]); });
      else g.radioTexte.forEach(function (f) { lancer(f, [String(ev.radio)]); });
    }
  };
  /** Fait avancer le programme et le monde jusqu'au temps virtuel « fin » (ms). */
  Machine.prototype.avancer = function (fin) {
    if (this.erreur || this.termine) return;
    var monde = this.monde;
    try {
      for (var garde = 0; garde < 2000000; garde++) {
        // évènements arrivés
        while (this.prochainEv < this.evenements.length && this.evenements[this.prochainEv].t <= this.t) this.declencher(this.evenements[this.prochainEv++]);
        for (var bt = this.boutonsTenus.length - 1; bt >= 0; bt--) if (this.boutonsTenus[bt].fin <= this.t) {
          var tb = this.boutonsTenus[bt].b;
          if (tb === "AB") { monde.boutons.A = false; monde.boutons.B = false; } else monde.boutons[tb] = false;
          this.boutonsTenus.splice(bt, 1);
          if (monde.capteurs.accX === 1800) monde.capteurs.accX = 0;
        }
        // une fibre prête ?
        var f = null;
        for (var i = 0; i < this.fibres.length; i++) { var c = this.fibres[i]; if (!c.fini && !c.saisie && c.reveil <= this.t && (!f || c.reveil < f.reveil)) f = c; }
        if (f) {
          var avant = this.pas;
          var r = f.gen.next(f.envoi);
          f.envoi = undefined;
          var cout = (this.pas - avant) * COUT_PAS;
          if (r.done) { f.fini = true; this.t += cout; continue; }
          var sig = r.value;
          if (sig && sig.type === "attente") f.reveil = this.t + cout + sig.valeur;
          else if (sig && sig.type === "saisie") { f.saisie = true; this.attenteSaisie = f; return; }
          else f.reveil = this.t + Math.max(cout, 0.05);
          // la fibre a rendu la main : le temps de calcul s'écoule
          continue;
        }
        // personne de prêt : on avance le temps (par pas de 10 ms pour le monde)
        var prochain = Infinity;
        for (var j = 0; j < this.fibres.length; j++) if (!this.fibres[j].fini && !this.fibres[j].saisie) prochain = Math.min(prochain, this.fibres[j].reveil);
        if (this.prochainEv < this.evenements.length) prochain = Math.min(prochain, this.evenements[this.prochainEv].t);
        for (var k = 0; k < this.boutonsTenus.length; k++) prochain = Math.min(prochain, this.boutonsTenus[k].fin);
        var rv = monde.rover; // le rover compte comme « actif » tant qu'il freine encore
        var actif = (rv && (rv.vg || rv.vd || Math.abs(rv.rg) > 0.01 || Math.abs(rv.rd) > 0.01)) || (monde.drone && monde.drone.cible);
        if (prochain === Infinity && !actif) { if (this.fibres.every(function (x) { return x.fini; }) && this.prochainEv >= this.evenements.length) this.termine = true; this.t = Math.max(this.t, Math.min(fin, this.t)); return; }
        var cible = Math.min(prochain, fin);
        if (cible <= this.t) { if (cible >= fin) return; cible = this.t; }
        // le monde avance par pas fixes
        var pasSuivant = (Math.floor(this.t / PAS_MONDE) + 1) * PAS_MONDE;
        if (actif || monde.rover || monde.drone) {
          while (pasSuivant <= cible) {
            if (monde.rover) monde.rover.avancer(pasSuivant - Math.max(this.t, pasSuivant - PAS_MONDE), pasSuivant);
            if (monde.drone) monde.drone.avancer(PAS_MONDE, pasSuivant);
            this.t = pasSuivant; pasSuivant += PAS_MONDE;
            if (monde.drone && monde.drone.cible === null && prochain > this.t) { /* rien */ }
            // un mouvement terminé réveille la fibre qui l'attend au pas suivant
            if (this.prochainEv < this.evenements.length && this.evenements[this.prochainEv].t <= this.t) break;
          }
        }
        this.t = Math.max(this.t, cible);
        if (this.t >= fin) return;
      }
    } catch (e) {
      if (e instanceof ErreurPy) { this.erreur = e; if (!e.ligne) e.ligne = this.ligneCourante || 0; return; }
      throw e;
    }
  };
  /** Évènement en direct (bouton cliqué dans le simulateur, secousse, message radio…) : arrive « maintenant ». */
  Machine.prototype.injecter = function (ev) {
    ev.t = this.t;
    this.evenements.splice(this.prochainEv, 0, ev);
    this.termine = false;
  };
  Machine.prototype.donnerSaisie = function (texte) {
    var f = this.attenteSaisie;
    if (!f) return;
    this.attenteSaisie = null; f.saisie = false; f.envoi = String(texte); f.reveil = this.t;
    this.ecrireSortie(String(texte) + "\n", true);
  };

  // =====================================================================================================
  // Exécution complète (correction) et vérifications
  // =====================================================================================================
  function executer(code, options) {
    options = options || {};
    var sc = options.scenario || {};
    var m = new Machine(code, { mode: options.mode, scenario: sc, maxPas: options.maxPas });
    m.avancer(sc.duree || (options.mode === "python" ? 60000 : 10000));
    return m;
  }

  function structure(ast) {
    var compte = {};
    function n(k) { compte[k] = (compte[k] || 0) + 1; }
    function expr(e) {
      if (!e || typeof e !== "object") return;
      if (e.k) n("e:" + e.k);
      if (e.k === "bool") n(e.op);
      if (e.k === "compare") e.ops.forEach(function (o) { n("cmp:" + o); });
      if (e.k === "bin") n("op:" + e.op);
      if (e.k === "appel") { var nm = e.f.k === "attr" ? (e.f.obj.k === "nom" ? e.f.obj.nom + "." : "") + e.f.nom : e.f.k === "nom" ? e.f.nom : ""; if (nm) n("appel:" + nm); }
      if (e.k === "fstr") n("fstring");
      Object.keys(e).forEach(function (k) { var v = e[k]; if (k === "ligne") return; if (estTableau(v)) v.forEach(function (x) { if (x && typeof x === "object") (x.k && !/^(if|while|for|def|assign|augassign|expr|return)$/.test(x.k) ? expr(x) : x.k ? bloc([x]) : expr(x)); }); else if (v && typeof v === "object" && v.k) expr(v); });
    }
    function bloc(l) {
      l.forEach(function (s) {
        n(s.k);
        if (s.k === "if" && s.sinon.length) n(s.sinon.length === 1 && s.sinon[0].k === "if" ? "elif" : "else");
        if (s.k === "for" && s.iter.k === "appel" && s.iter.f.k === "nom" && s.iter.f.nom === "range") n("for-range");
        ["test", "val", "iter", "cible"].forEach(function (k) { if (s[k]) expr(s[k]); });
        if (s.cibles) s.cibles.forEach(expr);
        if (s.corps) bloc(s.corps);
        if (s.sinon) bloc(s.sinon);
        if (s.k === "def") { n("def:" + s.nom); if (s.params.length) n("def-params"); }
        if (s.k === "return" && s.val) n("return-valeur");
      });
    }
    bloc(ast.corps);
    return compte;
  }

  var ETIQUETTES_STRUCTURE = { "for": "une boucle for", "while": "une boucle while", "if": "une condition if", "elif": "un elif", "else": "un else", def: "une fonction (def)", "return-valeur": "un return qui renvoie une valeur", "for-range": "une boucle for … in range(…)", "def-params": "une fonction avec paramètre(s)", fstring: "une f-string", "e:liste": "une liste", and: "« and »", or: "« or »", "e:not": "« not »", global: "« global »", "e:comprehension": "une liste en compréhension" };

  function normLigne(s, opts) {
    var t = String(s).replace(/\s+$/, "");
    if (opts && opts.espaces) t = t.replace(/\s+/g, " ").trim();
    if (opts && opts.casse) t = t.toLowerCase();
    return t;
  }

  /**
   * Vérifie une réponse { code } contre une liste de vérifications.
   * tache = { langage: "blocs"|"makecode"|"python", verifs: [...] }. Chaque vérif :
   *   { type: "sortie", scenario?: { entrees: [...] }, attendu: ["ligne", …], contient?: true, ignorerCasse?, espaces? }
   *   { type: "affichages", scenario?, attendu: ["3","2","1","HEART"…], debut?: true }   (ce que montre la matrice, dans l'ordre)
   *   { type: "leds", scenario?, t?: ms (sinon fin), allumees: ["x,y", …] , exactes?: true }
   *   { type: "sons", scenario?, notes: [262, …], min?: n }
   *   { type: "radio", scenario?, envoye: [valeurs] }
   *   { type: "rover", scenario: { arene… }, zone?: id, avant?: ms, sansCollision?: true, ligneMin?: %, arret?: true, distanceMin? }
   *   { type: "drone", scenario: { espace… }, balises?: [ids], pose?: true, sansCrash?: true, altitudeMin?: cm }
   *   { type: "structure", contient: "for"|"while"|"if"|"def"|"appel:basic.show_number"…, min?: 1, max? }
   *   { type: "fonction", nom: "carre", appels: [{ args: [3], retour: 9 }, …] }
   *   { type: "globale", nom, valeur, scenario? }
   *   { type: "sansErreur", scenario? }
   * Toujours : message (dit à l'élève si la vérification échoue).
   */
  function verifier(tache, reponse, opts) {
    opts = opts || {};
    var code = String(reponse && typeof reponse === "object" ? reponse.code || "" : reponse || "").slice(0, 20000);
    var mode = tache.langage === "python" ? "python" : "makecode";
    var resultats = [], cache = {};
    var ast = null, erreurSyntaxe = null;
    try { ast = analyser(code); } catch (e) { if (e instanceof ErreurPy) erreurSyntaxe = e; else throw e; }
    if (!code.trim()) return { ok: false, vide: true, resultats: [], message: "Le programme est vide." };
    if (erreurSyntaxe) return { ok: false, resultats: [], erreur: erreurSyntaxe.texte(), message: "Le programme ne démarre pas. " + erreurSyntaxe.texte() };
    var struct = structure(ast);
    function lancer(sc) {
      var k = JSON.stringify(sc || {});
      if (!cache[k]) cache[k] = executer(code, { mode: mode, scenario: sc || {}, maxPas: opts.maxPas || 1500000 });
      return cache[k];
    }
    (tache.verifs || []).forEach(function (v) {
      var ok = false, detail = "";
      try {
        if (v.type === "structure") {
          var n = struct[v.contient] || 0;
          ok = n >= (v.min === undefined ? 1 : v.min) && (v.max === undefined || n <= v.max);
        } else if (v.type === "fonction") {
          var m0 = lancer(v.scenario);
          var f = m0.globales[v.nom];
          if (!(f instanceof PyFonction)) { detail = "la fonction « " + v.nom + " » n'existe pas (as-tu bien écrit def " + v.nom + "(…): ?)"; ok = false; }
          else {
            ok = (v.appels || []).every(function (a) {
              var mm = new Machine("", { mode: mode, scenario: v.scenario || {}, maxPas: 300000 });
              mm.globales = m0.globales;
              mm.natifs = m0.natifs;
              var it = mm.appeler(f, (a.args || []).map(depuisJson), {}, f.def.ligne, f.nom), r, val;
              try {
                for (var g = 0; g < 100000; g++) { r = it.next(); if (r.done) { val = r.value; break; } }
              } catch (e) { if (e instanceof ErreurPy) { detail = "appel " + v.nom + "(" + (a.args || []).map(function (x) { return enTexte(depuisJson(x), mode, true); }).join(", ") + ") : " + e.message; return false; } throw e; }
              var bon = a.retour === undefined ? true : egalJson(val, a.retour);
              if (!bon && !detail) detail = v.nom + "(" + (a.args || []).map(function (x) { return enTexte(depuisJson(x), mode, true); }).join(", ") + ") renvoie " + enTexte(val, mode, true) + (opts.detail ? " au lieu de " + enTexte(depuisJson(a.retour), mode, true) : "");
              return bon;
            });
          }
        } else {
          var m = lancer(v.scenario);
          if (m.erreur && v.type !== "erreurAttendue") { detail = m.erreur.texte(); ok = false; }
          else switch (v.type) {
            case "sansErreur": ok = !m.erreur; break;
            case "sortie": {
              var lignes = m.lignesSortie().map(function (l) { return normLigne(l, { espaces: v.espaces !== false, casse: v.ignorerCasse }); });
              var att = (v.attendu || []).map(function (l) { return normLigne(l, { espaces: v.espaces !== false, casse: v.ignorerCasse }); });
              // les lignes de saisie (invite + valeur) sont dans la sortie : on compare en ignorant les invites
              if (v.contient) ok = att.every(function (a) { return lignes.some(function (l) { return l.indexOf(a) >= 0; }); });
              else {
                // les lignes où l'élève a répondu à un input() (invite + réponse) sont ignorées
                var saisies = m.monde.lignesSaisies || {};
                var utiles = lignes.filter(function (l, i) { return !saisies[i]; });
                ok = finCorrespond(utiles, att, m);
              }
              if (!ok && opts.detail) detail = "le programme affiche : " + (m.lignesSortie().slice(-6).join(" / ") || "(rien)");
              break;
            }
            case "affichages": {
              var vus = m.monde.affichages.filter(function (a) { return a.quoi !== "efface"; }).map(function (a) { return String(a.valeur).toUpperCase(); });
              var at = (v.attendu || []).map(function (x) { return String(x).toUpperCase(); });
              ok = v.exact ? vus.length === at.length && at.every(function (x, i) { return vus[i] === x; }) : sousSuite(vus, at);
              if (!ok && opts.detail) detail = "la carte affiche : " + (vus.slice(0, 12).join(", ") || "rien");
              break;
            }
            case "leds": {
              var g = m.monde.grilleA(v.t === undefined ? Infinity : v.t);
              var allumees = []; for (var i = 0; i < 25; i++) if (g[i] !== "0") allumees.push((i % 5) + "," + Math.floor(i / 5));
              var voulues = (v.allumees || []).map(String);
              ok = voulues.every(function (p) { return allumees.indexOf(p) >= 0; }) && (!v.exactes || allumees.length === voulues.length);
              break;
            }
            case "sons": {
              var fr = m.monde.sons.map(function (s) { return s.f; });
              ok = v.notes ? sousSuite(fr.map(String), v.notes.map(String)) : fr.length >= (v.min || 1);
              break;
            }
            case "radio": {
              var env = m.monde.radioEnvois.map(function (e) { return String(e.valeur); });
              ok = sousSuite(env, (v.envoye || []).map(String)) && (v.groupe === undefined || m.monde.radioEnvois.every(function (e) { return e.groupe === v.groupe; }));
              break;
            }
            case "globale": ok = egalJson(m.globales[v.nom], v.valeur); break;
            case "rover": {
              var r = m.monde.rover;
              ok = !!r;
              if (ok && v.zone) ok = r.zones[v.zone] !== undefined && (v.avant === undefined || r.zones[v.zone] <= v.avant);
              if (ok && v.zones) ok = v.zones.every(function (z) { return r.zones[z] !== undefined; }) && v.zones.every(function (z, i) { return i === 0 || r.zones[v.zones[i - 1]] <= r.zones[z]; });
              if (ok && v.sansCollision) ok = r.collisions === 0;
              if (ok && v.ligneMin) ok = r.pasTotal > 0 && r.surLigne / r.pasTotal * 100 >= v.ligneMin;
              if (ok && v.arret) ok = r.vg === 0 && r.vd === 0 && Math.abs(r.rg) < 0.5 && Math.abs(r.rd) < 0.5;
              if (ok && v.arretDans) { // arrêté, et à l'arrêt DANS la zone (distance de freinage comprise)
                var za = (r.arene.zones || []).filter(function (z) { return z.id === v.arretDans; })[0];
                ok = !!za && r.vg === 0 && r.vd === 0 && Math.abs(r.rg) < 0.5 && Math.abs(r.rd) < 0.5 && Math.hypot(r.x - za.x, r.y - za.y) <= (za.r || 10);
                if (!ok && za && opts.detail && r.vg === 0 && r.vd === 0) detail = "le rover s'arrête à " + Math.round(Math.hypot(r.x - za.x, r.y - za.y)) + " cm du centre de la zone";
              }
              if (ok && v.parcouruMin) ok = r.parcouru >= v.parcouruMin;
              if (ok && v.phares) ok = r.phares !== null;
              break;
            }
            case "drone": {
              var d = m.monde.drone;
              ok = !!d;
              if (ok && v.sansCrash) ok = !d.crash;
              if (ok && v.balises) ok = v.balises.every(function (b) { return d.balises[b] !== undefined; }) && v.balises.every(function (b, i) { return i === 0 || d.balises[v.balises[i - 1]] <= d.balises[b]; });
              if (ok && v.pose) ok = !d.enVol && !d.crash && d.atterrissages > 0 && (!v.surPiste || Math.hypot(d.x - v.surPiste.x, d.y - v.surPiste.y) <= (v.surPiste.r || 25));
              if (ok && v.altitudeMin) ok = d.zMax >= v.altitudeMin;
              break;
            }
          }
        }
      } catch (e) { if (e instanceof ErreurPy) { ok = false; detail = e.texte(); } else throw e; }
      resultats.push({ ok: ok, message: v.message || "Une vérification n'est pas réussie.", detail: detail, garde: !!v.garde });
    });
    var rates = resultats.filter(function (r) { return !r.ok; });
    var premiere = Object.keys(cache).map(function (k) { return cache[k].erreur; }).filter(function (e) { return e; })[0];
    var bilan = { ok: !rates.length && resultats.length > 0, resultats: resultats, erreur: premiere ? premiere.texte() : "", message: rates.length ? rates[0].message + (rates[0].detail && opts.detail ? " (" + rates[0].detail + ")" : "") : "" };
    // Mission chronométrée (tache.medailles = { or: ms, argent: ms }) : temps de la mission dans le monde visible de la tâche
    if (bilan.ok && tache.medailles && tache.monde) {
      var tps = tempsMission(lancer(tache.monde));
      if (tps !== null) bilan.mesure = { temps: Math.round(tps), medaille: medailleDe(tache.medailles, tps) };
    }
    return bilan;
  }
  /** Temps (ms virtuelles) auquel la mission du monde est accomplie : dernière zone atteinte (rover) ou atterrissage (drone). null sinon. */
  function tempsMission(m) {
    var monde = m && m.monde;
    if (!monde || m.erreur) return null;
    var d = monde.drone, r = monde.rover;
    if (d) {
      if (d.crash || d.enVol || d.tAtterri === undefined) return null;
      var bs = d.espace.balises || [];
      for (var j = 0; j < bs.length; j++) if (d.balises[bs[j].id] === undefined) return null;
      return d.tAtterri;
    }
    if (r) {
      var zs = r.arene.zones || [], t = 0;
      if (!zs.length) return null;
      for (var i = 0; i < zs.length; i++) { if (r.zones[zs[i].id] === undefined) return null; t = Math.max(t, r.zones[zs[i].id]); }
      return t;
    }
    return null;
  }
  function medailleDe(seuils, temps) { return temps <= seuils.or ? "or" : temps <= seuils.argent ? "argent" : "bronze"; }
  function sousSuite(vus, attendus) { var i = 0; for (var k = 0; k < vus.length && i < attendus.length; k++) if (vus[k] === attendus[i]) i++; return i === attendus.length; }
  function finCorrespond(lignes, att) {
    // Les lignes attendues doivent être les DERNIÈRES lignes affichées (hors lignes de saisie), dans l'ordre.
    if (!att.length) return lignes.length === 0;
    if (lignes.length < att.length) return false;
    var fin = lignes.slice(lignes.length - att.length);
    return fin.every(function (l, i) { return l === att[i]; });
  }
  function depuisJson(v) {
    if (v && typeof v === "object" && !estTableau(v)) { if (v.float !== undefined) return new PyFloat(v.float); if (v.tuple) return new PyTuple(v.tuple.map(depuisJson)); }
    if (estTableau(v)) return v.map(depuisJson);
    return v;
  }
  function egalJson(val, att) {
    if (att && typeof att === "object" && !estTableau(att)) {
      if (att.float !== undefined) return estNombre(val) && Math.abs(num(val) - att.float) < (att.tolerance || 1e-6);
      if (att.tuple) return val instanceof PyTuple && egal(val, depuisJson(att));
    }
    return egal(val, depuisJson(att));
  }

  var AstroPython = {
    analyser: function (code) { try { return { ok: true, ast: analyser(code) }; } catch (e) { if (e instanceof ErreurPy) return { ok: false, erreur: e.texte(), ligne: e.ligne }; throw e; } },
    Machine: Machine,
    executer: executer,
    verifier: verifier,
    tempsMission: tempsMission,
    medailleDe: medailleDe,
    structure: function (code) { return structure(analyser(code)); },
    enTexte: enTexte,
    ICONES: ICONES, FLECHES: FLECHES, POLICE: POLICE, NOTES: NOTES,
    ETIQUETTES_STRUCTURE: ETIQUETTES_STRUCTURE,
    PyFloat: PyFloat,
  };
  root.AstroPython = AstroPython;
  if (typeof module !== "undefined" && module.exports) module.exports = AstroPython;
})(typeof globalThis !== "undefined" ? globalThis : this);
