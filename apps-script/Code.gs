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
ENTETES[ONGLETS.SOMMATIF] = ["Horodatage", "Code", "Nom", "Prénom", "Classe", "Épreuve", "Score", "Max", "Note /20", "Note /10", "Début", "Fin", "Durée (min)", "Sorties d'onglet", "Collages", "Détail", "Id envoi"];
ENTETES[ONGLETS.JOURNAL] = ["Horodatage", "Action", "Code", "Message"];
ENTETES[ONGLETS.PROGRESSION] = ["Horodatage", "Code", "Nom", "Prénom", "Classe", "Activité", "Type", "État", "Score", "Max", "Id envoi"];
ENTETES[ONGLETS.BROUILLONS] = ["Code", "Épreuve", "Réponses (JSON)", "Mise en forme (JSON)", "Mis à jour"];
ENTETES[ONGLETS.PERIODES] = ["Période", "Début", "Fin"];

// Colonnes (index à partir de 0) relues par le code : ne pas déplacer les colonnes existantes, seulement en ajouter à droite.
var COL = { FORMATIF_ID: 12, SOMMATIF_ID: 16, PROGRESSION_ID: 10 };

var CONFIG_DEFAUT = [
  ["CodeProfesseur", "", "Code d'accès enseignant (généré automatiquement, à garder secret)"],
  ["UrlSite", "https://ljoinnot.github.io/plateforme-calc/", "Adresse du site (utilisée dans les messages aux élèves)"],
  ["SommatifActif", "S1", "Identifiant de l'épreuve sommative en cours (voir Exercices.gs)"],
  ["EtatSommatif", "FERME", "FERME ou OUVERT (modifiable depuis le panneau enseignant)"],
  ["FinSommatif", "", "Fermeture automatique (date et heure), vide = pas de limite"],
  ["MotDePasseSommatif", "", "Mot de passe supplémentaire (facultatif, vide = aucun)"],
  ["PublierResultats", "NON", "OUI = les élèves peuvent consulter leur note et le corrigé du sommatif"],
  ["PenaliteIndice", "0.5", "Points retirés quand un élève débloque un indice au formatif"],
];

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

function lignes(nom) {
  var sh = onglet(nom);
  var n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues();
}

function ajouterLigne(nom, valeurs) {
  onglet(nom).appendRow(valeurs);
}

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
  lignes(ONGLETS.CONFIG).forEach(function (l) { if (l[0]) cfg[String(l[0])] = l[1]; });
  return cfg;
}

function ecrireConfig(cle, valeur) {
  var sh = onglet(ONGLETS.CONFIG);
  var data = lignes(ONGLETS.CONFIG);
  for (var i = 0; i < data.length; i++) {
    if (String(data[i][0]) === cle) { sh.getRange(i + 2, 2).setValue(valeur); return; }
  }
  sh.appendRow([cle, valeur, ""]);
}

function sommatifEstOuvert(cfg) {
  if (String(cfg.EtatSommatif).toUpperCase() !== "OUVERT") return false;
  if (cfg.FinSommatif) {
    var fin = cfg.FinSommatif instanceof Date ? cfg.FinSommatif : new Date(cfg.FinSommatif);
    if (!isNaN(fin.getTime()) && new Date() > fin) return false;
  }
  return true;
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
  var data = lignes(ONGLETS.ELEVES);
  for (var i = 0; i < data.length; i++) {
    if (normaliserCode(data[i][0]) === c && String(data[i][4]).toUpperCase() !== "NON") {
      return { role: "eleve", code: c, nom: String(data[i][1]), prenom: String(data[i][2]), classe: String(data[i][3]) };
    }
  }
  return null;
}

function exigerEleve(req) {
  var u = trouverUtilisateur(req.code);
  if (!u) throw new ErreurUtilisateur("Code inconnu. Vérifie ton code personnel.");
  return u;
}

function exigerProf(req) {
  var u = trouverUtilisateur(req.code);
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
  if (u.role === "eleve") { reponse.progression = progressionFormatif(u.code); reponse.activites = progressionActivites(u.code); }
  return reponse;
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
    return reponseFormatif(correction, score, valide, essai, valide ? penalite : 0);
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
    grille: s.grille,
    origine: s.origine || "A1",
    mise_en_forme: s.mise_en_forme || {},
    largeurs: s.largeurs || {},
    taches: s.taches.map(function (t) { return { id: t.id, cell: t.cell, type: t.type || "formule", plage: t.plage, consigne: t.consigne, points: t.points || 2 }; }),
    brouillon: u.role === "eleve" ? lireBrouillon(u.code, exId) : null,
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

function actionSommatifRendre(req) {
  var u = exigerEleve(req);
  var cfg = lireConfig();
  var exId = String(req.exId || "");
  var s = SOMMATIFS[exId];
  if (!s) throw new ErreurUtilisateur("Épreuve inconnue.");
  if (u.role !== "eleve") return { ok: true, message: "Mode test enseignant : copie non enregistrée." };
  var props = PropertiesService.getScriptProperties();
  var debutIso = props.getProperty("debut_" + exId + "_" + u.code);
  // Tolérance de 10 minutes après la fermeture pour les envois en cours / réessais réseau.
  if (!debutIso) throw new ErreurUtilisateur("Épreuve non commencée.");
  var reponses = nettoyerReponses(req.reponses, s.taches);
  var grille = CalcEngine.gridFromRows(s.grille, s.origine || "A1");
  var correction = CalcEngine.gradeAll(s.taches, reponses, grille, { variants: 3, seed: graine(exId), format: nettoyerMiseEnForme(req.miseEnForme) });
  var journal = req.journal || {};
  var idEnvoi = idEnvoiPropre(req.idEnvoi);
  return avecVerrou(function () {
    if (copieRendue(u.code, exId)) return { ok: true, enregistre: true, message: "Ta copie a bien été reçue par ton professeur." };
    var fin = new Date();
    var debut = new Date(debutIso);
    var note20 = Math.round(correction.total / correction.max * 200) / 10;
    var note10 = Math.round(correction.total / correction.max * 100) / 10;
    ajouterLigne(ONGLETS.SOMMATIF, [
      fin, formaterCode(u.code), u.nom, u.prenom, u.classe, exId, correction.total, correction.max, note20, note10,
      debut, fin, Math.round((fin - debut) / 600) / 100, Number(journal.sortiesOnglet) || 0, Number(journal.collages) || 0,
      detailCorrection(correction), idEnvoi,
    ]);
    // Aucun score n'est renvoyé à l'élève.
    return { ok: true, enregistre: true, message: "Ta copie a bien été reçue par ton professeur." };
  });
}

function actionResultats(req) {
  var u = exigerEleve(req);
  var cfg = lireConfig();
  var publies = String(cfg.PublierResultats).toUpperCase() === "OUI";
  var rep = { ok: true, publies: publies, formatif: progressionFormatif(u.code), activites: progressionActivites(u.code), sommatif: [] };
  if (!publies) return rep;
  lignes(ONGLETS.SOMMATIF).forEach(function (l) {
    if (normaliserCode(l[1]) !== u.code) return;
    var s = SOMMATIFS[String(l[5])];
    var detail = [];
    try { detail = JSON.parse(l[15]); } catch (e) { detail = []; }
    rep.sommatif.push({
      exId: String(l[5]), titre: s ? s.titre : String(l[5]), score: l[6], max: l[7], note20: l[8], note10: l[9],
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
      FinSommatif: cfg.FinSommatif ? new Date(cfg.FinSommatif).toISOString() : "",
      MotDePasseSommatif: String(cfg.MotDePasseSommatif || ""),
      PublierResultats: String(cfg.PublierResultats || "NON"),
      UrlSite: String(cfg.UrlSite || ""),
    },
    ouvert: sommatifEstOuvert(cfg),
    sommatifs: Object.keys(SOMMATIFS).map(function (k) { return { id: k, titre: SOMMATIFS[k].titre }; }),
    nbEleves: eleves.length,
    classes: classes,
    copiesRendues: copies.length,
    preparation: preparationClasse(String(cfg.SommatifActif || ""), eleves),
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

function actionAdminConfig(req) {
  exigerProf(req);
  var permis = { SommatifActif: 1, EtatSommatif: 1, FinSommatif: 1, MotDePasseSommatif: 1, PublierResultats: 1, UrlSite: 1 };
  var changements = req.changements || {};
  avecVerrou(function () {
    Object.keys(changements).forEach(function (k) {
      if (!permis[k]) return;
      var v = changements[k];
      if (k === "EtatSommatif") v = String(v).toUpperCase() === "OUVERT" ? "OUVERT" : "FERME";
      if (k === "PublierResultats") v = String(v).toUpperCase() === "OUI" ? "OUI" : "NON";
      if (k === "SommatifActif" && !SOMMATIFS[v]) throw new ErreurUtilisateur("Épreuve inconnue : " + v);
      if (k === "FinSommatif") v = v ? new Date(v) : "";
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
    return { c: r.cell, ok: r.ok, f: r.formula !== undefined ? r.formula : (r.resume || ""), v: r.value !== undefined ? r.value : "" };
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
  cfg = lireConfig();
  if (!cfg.CodeProfesseur) {
    var code = genererCode(12, {});
    ecrireConfig("CodeProfesseur", code.slice(0, 4) + "-" + code.slice(4, 8) + "-" + code.slice(8));
  }
  creerSynthese();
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
