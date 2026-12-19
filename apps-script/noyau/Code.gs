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
var VERSION_API = "2026-12-19.2";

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
  // Galaxie des 4e : « Programmation par blocs » (blo-…), « Python de l'éditeur » (mpy-…), « Python » (pyt-…) et « Sécurité » (sec-…).
  // Simulateurs AstroBit, rover et drone ; programmes corrigés par AstroPython.gs. Même serveur (Theorie.gs), mêmes colonnes.
  BLO_FORMATIF: "Blocs - Formatif",
  BLO_PROGRESSION: "Blocs - Progression",
  BLO_CORRIGES: "Blocs - Corrigés",
  BLO_SOMMATIF: "Blocs - Sommatif",
  BLO_BROUILLONS: "Blocs - Brouillons",
  BLO_CONNEXIONS: "Blocs - Connexions sommatif",
  MPY_FORMATIF: "Python éditeur - Formatif",
  MPY_PROGRESSION: "Python éditeur - Progression",
  MPY_CORRIGES: "Python éditeur - Corrigés",
  MPY_SOMMATIF: "Python éditeur - Sommatif",
  MPY_BROUILLONS: "Python éditeur - Brouillons",
  MPY_CONNEXIONS: "Python éditeur - Connexions sommatif",
  PYT_FORMATIF: "Python - Formatif",
  PYT_PROGRESSION: "Python - Progression",
  PYT_CORRIGES: "Python - Corrigés",
  PYT_SOMMATIF: "Python - Sommatif",
  PYT_BROUILLONS: "Python - Brouillons",
  PYT_CONNEXIONS: "Python - Connexions sommatif",
  SEC_FORMATIF: "Sécurité - Formatif",
  SEC_PROGRESSION: "Sécurité - Progression",
  SEC_CORRIGES: "Sécurité - Corrigés",
  SEC_SOMMATIF: "Sécurité - Sommatif",
  SEC_BROUILLONS: "Sécurité - Brouillons",
  SEC_CONNEXIONS: "Sécurité - Connexions sommatif",
  // Galaxie des 6e : « Réseau » (res-…). Simulateur AstroRéseau ; réseaux corrigés par AstroReseau.gs. Même serveur (Theorie.gs), mêmes colonnes.
  RES_FORMATIF: "Réseau - Formatif",
  RES_PROGRESSION: "Réseau - Progression",
  RES_CORRIGES: "Réseau - Corrigés",
  RES_SOMMATIF: "Réseau - Sommatif",
  RES_BROUILLONS: "Réseau - Brouillons",
  RES_CONNEXIONS: "Réseau - Connexions sommatif",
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
["MAT", "LOG", "CLA", "TXT", "DIA", "BLO", "MPY", "PYT", "SEC", "RES"].forEach(function (p) {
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
  blo: { formatif: ONGLETS.BLO_FORMATIF, progression: ONGLETS.BLO_PROGRESSION, corriges: ONGLETS.BLO_CORRIGES, sommatif: ONGLETS.BLO_SOMMATIF, brouillons: ONGLETS.BLO_BROUILLONS, connexions: ONGLETS.BLO_CONNEXIONS },
  mpy: { formatif: ONGLETS.MPY_FORMATIF, progression: ONGLETS.MPY_PROGRESSION, corriges: ONGLETS.MPY_CORRIGES, sommatif: ONGLETS.MPY_SOMMATIF, brouillons: ONGLETS.MPY_BROUILLONS, connexions: ONGLETS.MPY_CONNEXIONS },
  pyt: { formatif: ONGLETS.PYT_FORMATIF, progression: ONGLETS.PYT_PROGRESSION, corriges: ONGLETS.PYT_CORRIGES, sommatif: ONGLETS.PYT_SOMMATIF, brouillons: ONGLETS.PYT_BROUILLONS, connexions: ONGLETS.PYT_CONNEXIONS },
  sec: { formatif: ONGLETS.SEC_FORMATIF, progression: ONGLETS.SEC_PROGRESSION, corriges: ONGLETS.SEC_CORRIGES, sommatif: ONGLETS.SEC_SOMMATIF, brouillons: ONGLETS.SEC_BROUILLONS, connexions: ONGLETS.SEC_CONNEXIONS },
  res: { formatif: ONGLETS.RES_FORMATIF, progression: ONGLETS.RES_PROGRESSION, corriges: ONGLETS.RES_CORRIGES, sommatif: ONGLETS.RES_SOMMATIF, brouillons: ONGLETS.RES_BROUILLONS, connexions: ONGLETS.RES_CONNEXIONS },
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
  "mission.medaille": function (r) { return actionMissionMedaille(r); }, // Theorie.gs : missions chronométrées (rover, drone)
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
ONGLETS_INDEXES[ONGLETS.BLO_FORMATIF] = "bf";
ONGLETS_INDEXES[ONGLETS.BLO_PROGRESSION] = "bp";
ONGLETS_INDEXES[ONGLETS.MPY_FORMATIF] = "yf";
ONGLETS_INDEXES[ONGLETS.MPY_PROGRESSION] = "yp";
ONGLETS_INDEXES[ONGLETS.PYT_FORMATIF] = "qf";
ONGLETS_INDEXES[ONGLETS.PYT_PROGRESSION] = "qp";
ONGLETS_INDEXES[ONGLETS.SEC_FORMATIF] = "sf";
ONGLETS_INDEXES[ONGLETS.SEC_PROGRESSION] = "sp";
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
  var noms = { calc: "Tableur", web: "HTML/CSS", mat: "Matériel", log: "Logiciels", cla: "Clavier", txt: "Traitement de texte", dia: "Présentations", blo: "Blocs", mpy: "Python de l'éditeur", pyt: "Python", sec: "Sécurité", res: "Réseau" };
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
