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
