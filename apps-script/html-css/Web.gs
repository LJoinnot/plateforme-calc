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
