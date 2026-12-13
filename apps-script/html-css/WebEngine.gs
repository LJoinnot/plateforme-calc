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
