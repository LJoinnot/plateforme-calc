// Theorie.gs — Modules « Le matériel » (mat-…), « Logiciels et systèmes d'exploitation » (log-…), « Utiliser le clavier » (cla-…)
// « Traitement de texte » (txt-…), « Présentations » (dia-…) et, pour la galaxie des 4e, « Blocs » (blo-…),
// « Python de l'éditeur » (mpy-…), « Python » (pyt-…) et « Sécurité » (sec-…) et, pour la galaxie des 6e, « Réseau » (res-…) : correction côté serveur.
// Les activités « programme » sont exécutées par AstroPython.gs, les activités « reseau » simulées par AstroReseau.gs.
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

var APPS_THEORIE = ["mat", "log", "cla", "txt", "dia", "blo", "mpy", "pyt", "sec", "res"];
function estExerciceTheorie(exId) { return /^(mat|log|cla|txt|dia|blo|mpy|pyt|sec|res)-/.test(String(exId || "")); }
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
      if (!estExerciceTheorie(id)) throw new Error("Identifiant inattendu (mat-…, log-…, cla-…, txt-…, dia-…, blo-…, mpy-…, pyt-…, sec-… ou res-… attendu) : " + id);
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

// Missions chronométrées (entraînements du rover et du drone, tâches « programme » avec medailles = { or, argent } en ms) :
// le serveur REJOUE le programme (temps virtuel : le résultat ne dépend pas du PC) avant d'inscrire la médaille au profil
// de l'Académie. Chaque niveau (bronze, argent, or) rapporte une seule fois ; aucun effet sur les notes.
function actionMissionMedaille(req) {
  var u = exigerEleve(req);
  var exId = String(req.exId || ""), tacheId = String(req.tache || "");
  var ex = typeof THEORIE_ENTRAINEMENTS !== "undefined" ? THEORIE_ENTRAINEMENTS[exId] : null;
  var t = ex ? ex.taches.filter(function (x) { return x.id === tacheId && x.type === "programme" && x.medailles; })[0] : null;
  if (!t) throw new ErreurUtilisateur("Mission inconnue.");
  var rep = {}; rep[t.id] = req.reponse;
  var d = TheorieEngine.gradeTask(t, TheorieEngine.nettoyerReponses([t], rep)[t.id], {});
  var rendu = { ok: true, reussi: !!d.ok, medaille: d.ok && d.medaille ? d.medaille : null, temps: d.ok && d.temps !== undefined ? d.temps : null, enregistre: false };
  if (!rendu.medaille || u.role !== "eleve") return rendu;
  return avecEleve(u, function () {
    var gains = NIVEAUX_MEDAILLES.slice(0, NIVEAUX_MEDAILLES.indexOf(rendu.medaille) + 1).map(function (n) {
      return { source: "medaille:" + exId + "/" + t.id + ":" + n, bareme: "medaille" + n.charAt(0).toUpperCase() + n.slice(1) };
    });
    rendu.gains = academieGagner(u, gains);
    rendu.enregistre = true;
    rendu.medailles = medaillesDuProfil(profilAcademie(u));
    return rendu;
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
