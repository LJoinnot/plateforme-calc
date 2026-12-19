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
  // Missions chronométrées du rover et du drone (galaxie des 4e) : chaque niveau atteint rapporte une fois
  medailleBronze: { cristaux: 0, credits: 5 },
  medailleArgent: { cristaux: 0, credits: 10 },
  medailleOr: { cristaux: 1, credits: 15 },
};
var NIVEAUX_MEDAILLES = ["bronze", "argent", "or"];
/** Meilleure médaille par mission, lue dans les sources de gains du profil : { "blo-07-e1/p1": "argent", … }. */
function medaillesDuProfil(p) {
  var m = {};
  Object.keys((p && p.sources) || {}).forEach(function (s) {
    var x = /^medaille:([a-z0-9-]+\/[A-Za-z0-9_-]+):(bronze|argent|or)$/.exec(s);
    if (x && (!m[x[1]] || NIVEAUX_MEDAILLES.indexOf(x[2]) > NIVEAUX_MEDAILLES.indexOf(m[x[1]]))) m[x[1]] = x[2];
  });
  return m;
}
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
    medailles: prof ? {} : medaillesDuProfil(p), // missions chronométrées (Theorie.gs : mission.medaille)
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
