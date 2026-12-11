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
};

var ENTETES = {};
ENTETES[ONGLETS.CONFIG] = ["Clé", "Valeur", "Description"];
ENTETES[ONGLETS.ELEVES] = ["Code", "Nom", "Prénom", "Classe", "Actif", "Créé le"];
ENTETES[ONGLETS.FORMATIF] = ["Horodatage", "Code", "Nom", "Prénom", "Classe", "Exercice", "Essai", "Score", "Max", "Indice", "Validé", "Détail"];
ENTETES[ONGLETS.SOMMATIF] = ["Horodatage", "Code", "Nom", "Prénom", "Classe", "Épreuve", "Score", "Max", "Note /20", "Note /10", "Début", "Fin", "Durée (min)", "Sorties d'onglet", "Collages", "Détail"];
ENTETES[ONGLETS.JOURNAL] = ["Horodatage", "Action", "Code", "Message"];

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
  "sommatif.etat": actionSommatifEtat,
  "sommatif.ouvrir": actionSommatifOuvrir,
  "sommatif.rendre": actionSommatifRendre,
  "resultats": actionResultats,
  "admin.etat": actionAdminEtat,
  "admin.config": actionAdminConfig,
  "admin.eleves.importer": actionAdminElevesImporter,
  "admin.eleves.messages": actionAdminElevesMessages,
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
  if (u.role === "eleve") reponse.progression = progressionFormatif(u.code);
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

function nettoyerReponses(reponses, taches) {
  var propres = {};
  taches.forEach(function (t) {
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
  var correction = CalcEngine.gradeTasks(ex.taches, reponses, grille, { variants: 3, seed: graine(req.exId) });

  return avecVerrou(function () {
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
        prog.indice ? "OUI" : "NON", valide ? "OUI" : "NON", detailCorrection(correction),
      ]);
    }
    return {
      ok: true,
      score: score,
      max: correction.max,
      valide: valide,
      essai: essai,
      penalite: valide ? penalite : 0,
      resultats: correction.results.map(function (r) {
        return { cell: r.cell, ok: r.ok, points: r.points, max: r.max, valeur: r.value, conseils: r.conseils };
      }),
    };
  });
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
    taches: s.taches.map(function (t) { return { id: t.id, cell: t.cell, consigne: t.consigne, points: t.points || 2 }; }),
  };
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
  var correction = CalcEngine.gradeTasks(s.taches, reponses, grille, { variants: 3, seed: graine(exId) });
  var journal = req.journal || {};
  return avecVerrou(function () {
    if (copieRendue(u.code, exId)) return { ok: true, message: "Ta copie avait déjà été reçue." };
    var fin = new Date();
    var debut = new Date(debutIso);
    var note20 = Math.round(correction.total / correction.max * 200) / 10;
    var note10 = Math.round(correction.total / correction.max * 100) / 10;
    ajouterLigne(ONGLETS.SOMMATIF, [
      fin, formaterCode(u.code), u.nom, u.prenom, u.classe, exId, correction.total, correction.max, note20, note10,
      debut, fin, Math.round((fin - debut) / 600) / 100, Number(journal.sortiesOnglet) || 0, Number(journal.collages) || 0,
      detailCorrection(correction),
    ]);
    // Aucun score n'est renvoyé à l'élève.
    return { ok: true, message: "Ta copie a bien été reçue par ton professeur." };
  });
}

function actionResultats(req) {
  var u = exigerEleve(req);
  var cfg = lireConfig();
  var publies = String(cfg.PublierResultats).toUpperCase() === "OUI";
  var rep = { ok: true, publies: publies, formatif: progressionFormatif(u.code), sommatif: [] };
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
        return { cell: d.c, ok: d.ok, formule: d.f, valeur: d.v, corrige: t ? t.ref : "" };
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
// Utilitaires
// ============================================================================
function graine(texte) {
  var h = 2166136261;
  String(texte).split("").forEach(function (c) { h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; });
  return h;
}

function detailCorrection(correction) {
  return JSON.stringify(correction.results.map(function (r) {
    return { c: r.cell, ok: r.ok, f: r.formula, v: r.value };
  }));
}

// ============================================================================
// Installation (à lancer une fois depuis l'éditeur Apps Script : menu Exécuter)
// ============================================================================
function initialiserClasseur() {
  var ss = classeur();
  [ONGLETS.CONFIG, ONGLETS.ELEVES, ONGLETS.FORMATIF, ONGLETS.SOMMATIF, ONGLETS.JOURNAL].forEach(onglet);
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

function creerSynthese() {
  var sh = onglet(ONGLETS.SYNTHESE);
  sh.clear();
  sh.getRange("A1").setValue("Synthèse formatif (meilleur score par élève et par exercice)").setFontWeight("bold");
  sh.getRange("A2").setFormula(
    "=IFERROR(QUERY(Formatif!B:L;\"select B, C, D, E, F, max(H), max(I), max(G) where B is not null group by B, C, D, E, F label max(H) 'Score', max(I) 'Max', max(G) 'Essais'\";1);\"Pas encore de données\")"
  );
  sh.getRange("K1").setValue("Synthèse sommatif").setFontWeight("bold");
  sh.getRange("K2").setFormula(
    "=IFERROR(QUERY(Sommatif!B:J;\"select B, C, D, E, F, G, H, I, J where B is not null\";1);\"Pas encore de copies\")"
  );
}
