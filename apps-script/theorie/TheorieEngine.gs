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
 *
 * Les champs de solution (bonnes, paires, solution, ordre, attendu, tolerance, acceptes, verifs) ne sont publics que pour
 * les entraînements (sans enjeu). Pour les formatifs et les sommatifs, ils ne vivent que dans les onglets cachés
 * « Matériel - Corrigés » et « Logiciels - Corrigés » du classeur ; le navigateur reçoit l'énoncé sans eux (publique()).
 */
(function (root) {
  "use strict";

  var CHAMPS_SOLUTION = ["bonnes", "paires", "solution", "ordre", "attendu", "tolerance", "acceptes", "verifs", "astuce"];
  var MULTI = { associer: 1, classer: 1, etiqueter: 1, configurateur: 1, explorateur: 1, processus: 1 };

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
      } else if (t.type === "nombre" || t.type === "texte") propres[t.id] = String(v).slice(0, 200);
      else propres[t.id] = tableau(v).slice(0, 60).map(entier);
    });
    return propres;
  }

  var COMPETENCES = { qcm: "Connaissances", associer: "Associer les notions", classer: "Classer", ordonner: "Étapes dans l'ordre", etiqueter: "Reconnaître sur un schéma", nombre: "Calculer et convertir", texte: "Vocabulaire", configurateur: "Choisir du matériel", explorateur: "Gérer fichiers et dossiers", processus: "Entretenir son ordinateur" };
  function competence(t) { return t.competence || COMPETENCES[t.type] || "Autre"; }

  var TheorieEngine = {
    gradeTask: gradeTask,
    gradeAll: gradeAll,
    publique: publique,
    nettoyerReponses: nettoyerReponses,
    nettoyerFichiers: nettoyerFichiers,
    normaliser: normaliser,
    lireNombre: lireNombre,
    competence: competence,
    champsSolution: function () { return CHAMPS_SOLUTION.slice(); },
  };

  root.TheorieEngine = TheorieEngine;
  if (typeof module !== "undefined" && module.exports) module.exports = TheorieEngine;
})(typeof globalThis !== "undefined" ? globalThis : this);
