/**
 * Boosters.gs — Cartes à collectionner : gains, tirage, ouverture, défis, échanges (voir Cartes.gs).
 *
 * Règles (toutes décidées ici, jamais dans le navigateur) :
 *   - un booster par exercice non sommatif, à la première réussite confirmée par le serveur
 *     (entraînement recorrigé ici avec ENTRAINEMENTS, formatif corrigé ici avec FORMATIFS) ;
 *   - le contenu est tiré au moment du gain et écrit dans l'onglet Boosters : recharger la page ne change rien ;
 *   - au-delà de BoostersParJour, les boosters gagnés attendent en réserve et arrivent les jours suivants ;
 *   - shiny : défi de la carte réussi, exercice parfait du premier coup, ou chance (TauxShiny) ;
 *   - pitié : après PitieBoosters boosters sans carte épique ou mieux, le suivant en contient une ;
 *   - doubles → éclats ; EclatsParCarte éclats = une carte manquante au choix (hors légendaire) ;
 *   - série complète → booster « Récompense » avec sa légendaire shiny ;
 *   - remédiation terminée (Remediation.gs) → booster de révision, avec des cartes de la compétence travaillée ;
 *   - aucun effet sur les notes ; pendant un sommatif ouvert, l'album est en pause pour l'élève qui compose ;
 *   - un album par module : un booster gagné sur un exercice web-… ne contient que des cartes « web » (appDuBooster).
 *
 * Onglets : Boosters (un booster par ligne) et Cartes (événements : shiny gagnée au défi, échange d'éclats).
 */

var RARETES = ["commune", "peu-commune", "rare", "epique", "legendaire"];
var TAILLE_BOOSTER = 5;
var TYPES_BOOSTER = {
  entrainement: { nom: "Booster", rarePlus: 1, bonus: 0 },
  parfait: { nom: "Booster parfait", rarePlus: 1, bonus: 0, shinyGaranti: true },
  formatif: { nom: "Booster formatif", rarePlus: 1, bonus: 1 },
  premium: { nom: "Booster premium", rarePlus: 2, bonus: 1, shinyGaranti: true },
  serie: { nom: "Booster de série (3 jours)", rarePlus: 1, bonus: 0 },
  cadeau: { nom: "Cadeau du professeur", rarePlus: 1, bonus: 0 },
  recompense: { nom: "Récompense de série", rarePlus: 0, bonus: 0 },
  revision: { nom: "Booster de révision", rarePlus: 1, bonus: 0 },
};
var COL_BOOSTERS = { CODE: 1, ID: 5, SOURCE: 6, TYPE: 7, CONTENU: 8, ETAT: 9, DELIVRE: 10, OUVERT: 11, ID_ENVOI: 12 };

function carteParId(id) {
  if (!carteParId.index) { carteParId.index = {}; CARTES.forEach(function (c) { carteParId.index[c.id] = c; }); }
  return carteParId.index[id] || null;
}

function cfgBoosters(cfg) {
  cfg = cfg || lireConfig();
  var nb = function (v, d) { var x = Number(String(v === undefined || v === "" ? d : v).replace(",", ".")); return isNaN(x) ? d : x; };
  return {
    actif: String(cfg.BoostersActifs === undefined ? "OUI" : cfg.BoostersActifs).toUpperCase() !== "NON",
    parJour: Math.max(1, Math.round(nb(cfg.BoostersParJour, 4))),
    tauxShiny: Math.max(0, Math.min(1, nb(cfg.TauxShiny, 0.025))),
    pitie: Math.max(2, Math.round(nb(cfg.PitieBoosters, 8))),
    eclatsParCarte: Math.max(1, Math.round(nb(cfg.EclatsParCarte, 10))),
  };
}

function jourDe(d) { d = d instanceof Date ? d : new Date(d); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
function jourDecale(n) { var d = new Date(); d.setDate(d.getDate() - n); return jourDe(d); }
function hasard(n) { return Math.floor(Math.random() * n); }
function contenuDe(l) { try { return JSON.parse(String(l[COL_BOOSTERS.CONTENU] || "[]")); } catch (e) { return []; } }
function boostersDe(code) { return lignesEleve(ONGLETS.BOOSTERS, code); } // COL_BOOSTERS.CODE = 1 (index par élève, Code.gs)

// Album (module) d'un booster, d'après sa source : exercice web-…, bonus « bonus3j:web:… », série « serie:<id> », sinon tableur.
function appDuBooster(source) {
  source = String(source || "");
  var a = /^(web|mat|log|cla|txt|dia|blo|mpy|pyt|sec|res)-/.exec(source) || /^(?:bonus3j|cadeau):(web|mat|log|cla|txt|dia|blo|mpy|pyt|sec|res):/.exec(source);
  if (a) return a[1]; // HTML et CSS (web), Le matériel (mat), Logiciels et systèmes (log)
  var m = /^serie:(.+)$/.exec(source);
  if (m) { var s = SERIES_CARTES.filter(function (x) { return x.id === m[1]; })[0]; if (s) return s.app; }
  return "calc";
}

// Modules où l'élève a déjà une activité (leçon vue, entraînement, formatif) : leurs séries de cartes sont ouvertes.
function modulesOuverts(code) {
  var m = {};
  MODULES_TOUJOURS_OUVERTS.forEach(function (x) { m[x] = true; });
  var noter = function (id) { var r = /^([a-z]+-\d+)-/.exec(String(id)); if (r) m[r[1]] = true; };
  ongletsTous("progression").concat(ongletsTous("formatif")).forEach(function (o) {
    lignesEleve(o, code).forEach(function (l) { noter(l[5]); });
  });
  return m;
}
function seriesOuvertes(code) { var m = modulesOuverts(code); return SERIES_CARTES.filter(function (s) { return m[s.module]; }); }

/** Collection d'un élève : { cartes: { id: { n, shiny, le } }, eclats, depenses } (boosters ouverts + événements). */
function collectionDe(code) {
  var cartes = {};
  var ajouter = function (id, shiny, le) {
    if (!carteParId(id)) return;
    var c = cartes[id] || (cartes[id] = { n: 0, shiny: false, le: le });
    c.n++; if (shiny) c.shiny = true;
  };
  boostersDe(code).forEach(function (l) {
    if (String(l[COL_BOOSTERS.ETAT]) !== "OUVERT") return;
    contenuDe(l).forEach(function (c) { ajouter(c.id, c.shiny, l[COL_BOOSTERS.OUVERT]); });
  });
  var depenses = 0;
  lignesEleve(ONGLETS.CARTES, code).forEach(function (l) {
    var id = String(l[2]), ev = String(l[3]);
    if (ev === "ECHANGE") { ajouter(id, false, l[0]); depenses += Number(l[4]) || 0; }
    if (ev === "SHINY" && cartes[id]) cartes[id].shiny = true;
  });
  var doubles = 0;
  Object.keys(cartes).forEach(function (id) { doubles += Math.max(0, cartes[id].n - 1); });
  return { cartes: cartes, eclats: Math.max(0, doubles - depenses) };
}

// ---------------------------------------------------------------------------- Tirage
function tirerRarete(poids) {
  var total = 0, k;
  for (k in poids) total += poids[k];
  var x = Math.random() * total;
  for (k in poids) { x -= poids[k]; if (x < 0) return k; }
  return "commune";
}

function piocher(pool, rarete, deja) {
  var i = RARETES.indexOf(rarete);
  // Rareté vide dans les séries ouvertes : on descend d'un cran (puis on remonte si besoin).
  var ordre = [];
  for (var a = i; a >= 0; a--) ordre.push(RARETES[a]);
  for (var b = i + 1; b < RARETES.length; b++) ordre.push(RARETES[b]);
  for (var o = 0; o < ordre.length; o++) {
    var choix = pool.filter(function (c) { return c.rarete === ordre[o] && !deja[c.id]; });
    if (choix.length) return choix[hasard(choix.length)];
  }
  var reste = pool.filter(function (c) { return !deja[c.id]; });
  return reste.length ? reste[hasard(reste.length)] : pool[hasard(pool.length)];
}

/** Tire le contenu d'un booster. Renvoie [{ id, shiny, apercu? }] (le plus rare en dernier).
 * cibles (facultatif) : cartes à mettre en avant (booster de révision) ; les manquantes passent d'abord. */
function tirerBooster(code, type, cb, cibles, app) {
  var def = TYPES_BOOSTER[type] || TYPES_BOOSTER.entrainement;
  app = app || "calc";
  var ouvertes = seriesOuvertes(code).filter(function (x) { return x.app === app; });
  var idsOuverts = {}; ouvertes.forEach(function (s) { idsOuverts[s.id] = true; });
  var pool = CARTES.filter(function (c) { return idsOuverts[c.serie]; });
  // Pitié : boosters consécutifs (les plus récents) sans carte épique ou mieux
  var sansEpique = 0, lignesB = boostersDe(code).filter(function (l) { return appDuBooster(l[COL_BOOSTERS.SOURCE]) === app; });
  for (var i = lignesB.length - 1; i >= 0; i--) {
    var haut = contenuDe(lignesB[i]).some(function (c) { var x = carteParId(c.id); return x && RARETES.indexOf(x.rarete) >= 3; });
    if (haut) break;
    sansEpique++;
  }
  var pitie = sansEpique >= cb.pitie - 1;
  var n = TAILLE_BOOSTER + (def.bonus || 0);
  var deja = {}, tirage = [];
  for (var s = 0; s < n; s++) {
    var rarete;
    var rarePlus = s >= n - def.rarePlus;
    if (s === n - 1 && pitie) rarete = Math.random() < 0.125 ? "legendaire" : "epique";
    else if (rarePlus) rarete = tirerRarete({ rare: 11, epique: 3.5, legendaire: 0.5 });
    else if (s < 3) rarete = tirerRarete({ commune: 70, "peu-commune": 30 });
    else rarete = tirerRarete({ commune: 60, "peu-commune": 25, rare: 11, epique: 3.5, legendaire: 0.5 });
    var carte = piocher(pool, rarete, deja);
    deja[carte.id] = true;
    tirage.push({ id: carte.id, shiny: Math.random() < cb.tauxShiny });
  }
  // Aperçu : une fois sur cinq, la première carte vient de la prochaine série encore fermée (elle dévoile la suite).
  var fermees = SERIES_CARTES.filter(function (x) { return x.app === app && !idsOuverts[x.id]; });
  if (fermees.length && Math.random() < 0.2) {
    var suivante = fermees[0];
    var communes = CARTES.filter(function (c) { return c.serie === suivante.id && c.rarete === "commune" && !deja[c.id]; });
    if (communes.length) tirage[0] = { id: communes[hasard(communes.length)].id, shiny: false, apercu: true };
  }
  if (cibles && cibles.length) {
    var possedees = collectionDe(code).cartes;
    var candidates = cibles.filter(function (id) { return carteParId(id) && !tirage.some(function (c) { return c.id === id; }); });
    var manquantes = candidates.filter(function (id) { return !possedees[id]; });
    var autres = candidates.filter(function (id) { return possedees[id]; });
    var choix = [];
    while (choix.length < REMEDIATION_CARTES_DANS_BOOSTER && (manquantes.length || autres.length)) {
      var src = manquantes.length ? manquantes : autres;
      choix.push(src.splice(hasard(src.length), 1)[0]);
    }
    // Les premières places (cartes ordinaires) sont remplacées : les places rares restent tirées au sort
    choix.forEach(function (id, i) { tirage[i] = { id: id, shiny: Math.random() < cb.tauxShiny, cible: true }; });
  }
  if (def.shinyGaranti && !tirage.some(function (c) { return c.shiny; })) tirage[hasard(tirage.length)].shiny = true;
  tirage.sort(function (a, b) { return RARETES.indexOf(carteParId(a.id).rarete) - RARETES.indexOf(carteParId(b.id).rarete); });
  return tirage;
}

// ---------------------------------------------------------------------------- Gains (appelés sous verrou)
function livresAujourdhui(code) {
  var j = jourDe(new Date());
  return boostersDe(code).filter(function (l) {
    var t = String(l[COL_BOOSTERS.TYPE]);
    return t !== "cadeau" && t !== "recompense" && l[COL_BOOSTERS.DELIVRE] && jourDe(l[COL_BOOSTERS.DELIVRE]) === j;
  }).length;
}

/**
 * Donne un booster à l'élève pour « source » (identifiant d'exercice, « cadeau:… », « serie:… »).
 * Une même source ne rapporte qu'une fois. Renvoie { id, type, nom, etat } ou null.
 */
function gagnerBooster(u, source, type, horsPlafond, cibles) {
  if (!u || u.role !== "eleve") return null;
  var cfg = lireConfig(), cb = cfgBoosters(cfg);
  if (!cb.actif) return null;
  if (boostersDe(u.code).some(function (l) { return String(l[COL_BOOSTERS.SOURCE]) === source; })) return null;
  var contenu;
  if (type === "recompense") {
    var serie = SERIES_CARTES.filter(function (x) { return "serie:" + x.id === source; })[0];
    if (!serie) return null;
    contenu = [{ id: serie.legendaire, shiny: true }];
  } else contenu = tirerBooster(u.code, type, cb, cibles, appDuBooster(source));
  var enReserve = !horsPlafond && livresAujourdhui(u.code) >= cb.parJour;
  var id = "B" + Date.now().toString(36).toUpperCase() + hasard(1296).toString(36).toUpperCase();
  var maintenant = new Date();
  ajouterLigne(ONGLETS.BOOSTERS, [maintenant, formaterCode(u.code), u.nom, u.prenom, u.classe, id, source, type, JSON.stringify(contenu),
    enReserve ? "RESERVE" : "FERME", enReserve ? "" : maintenant, "", ""]);
  return { id: id, type: type, nom: TYPES_BOOSTER[type].nom, etat: enReserve ? "RESERVE" : "FERME" };
}

// Série de 3 jours d'activité d'affilée (hier, avant-hier et aujourd'hui) : un booster bonus, au plus une fois par semaine.
function bonusSerie(u, app) {
  app = app || "calc";
  var jours = {};
  var noter = function (d) { if (d) jours[jourDe(d)] = true; };
  var mo = ONGLETS_MODULES[app] || ONGLETS_MODULES.calc; // Code.gs
  [mo.progression, mo.formatif].forEach(function (o) {
    lignesEleve(o, u.code).forEach(function (l) { noter(l[0]); });
  });
  if (!(jours[jourDecale(0)] && jours[jourDecale(1)] && jours[jourDecale(2)])) return null;
  var semaine = Date.now() - 7 * 864e5;
  var recent = boostersDe(u.code).some(function (l) { return String(l[COL_BOOSTERS.TYPE]) === "serie" && appDuBooster(l[COL_BOOSTERS.SOURCE]) === app && new Date(l[0]).getTime() > semaine; });
  return recent ? null : gagnerBooster(u, "bonus3j:" + (app !== "calc" ? app + ":" : "") + jourDecale(0), "serie");
}

/** Gains après une réussite (entraînement ou formatif). Renvoie la liste des boosters gagnés. */
function gainsReussite(u, exId, type) {
  var gains = [];
  // Académie (Academie.gs) : cristal + crédits pour la première réussite, bonus si parfait / du premier coup
  academieGagner(u, [{ source: "reussite:" + exId, bareme: "reussite" }].concat(type === "premium" || type === "parfait" ? [{ source: "parfait:" + exId, bareme: "parfait" }] : []));
  var g = gagnerBooster(u, exId, type);
  if (g) gains.push(g);
  var b = g ? bonusSerie(u, appDuBooster(exId)) : null;
  if (b) gains.push(b);
  return gains;
}

// Réserve : les boosters en attente arrivent dès qu'il reste de la place dans le plafond du jour.
function libererReserve(u, cb) {
  var place = cb.parJour - livresAujourdhui(u.code);
  if (place <= 0) return;
  var data = lignes(ONGLETS.BOOSTERS), sh = null;
  for (var i = 0; i < data.length && place > 0; i++) {
    if (normaliserCode(data[i][COL_BOOSTERS.CODE]) !== u.code || String(data[i][COL_BOOSTERS.ETAT]) !== "RESERVE") continue;
    sh = sh || onglet(ONGLETS.BOOSTERS);
    sh.getRange(i + 2, COL_BOOSTERS.ETAT + 1, 1, 2).setValues([["FERME", new Date()]]);
    place--;
  }
  if (sh) { oublier(ONGLETS.BOOSTERS); oublierIndexEleve(ONGLETS.BOOSTERS, u.code); }
}

function seriesCompletes(u) {
  var col = collectionDe(u.code).cartes, gains = [], academie = [];
  SERIES_CARTES.forEach(function (s) {
    var cartes = CARTES.filter(function (c) { return c.serie === s.id && c.rarete !== "legendaire"; });
    if (cartes.length && cartes.every(function (c) { return col[c.id]; })) {
      academie.push({ source: "serie:" + s.id, bareme: "serie" });
      var g = gagnerBooster(u, "serie:" + s.id, "recompense", true);
      if (g) gains.push(g);
    }
  });
  if (academie.length) academieGagner(u, academie);
  return gains;
}

// ---------------------------------------------------------------------------- Ce qui part vers le navigateur
function carteResume(c) { return { id: c.id, app: c.app, serie: c.serie, rarete: c.rarete, nom: c.nom, icone: c.icone }; }
function carteComplete(c) {
  var r = carteResume(c);
  r.theorie = c.theorie;
  if (c.exemple) r.exemple = c.exemple;
  if (c.defi && c.app === "web") r.defi = { consigne: c.defi.consigne, projet: c.defi.projet, medias: c.defi.medias || null,
    taches: c.defi.taches.map(function (t) { return { id: t.id, consigne: t.consigne, points: t.points }; }) };
  else if (c.defi && estAppTheorie(c.app)) r.defi = { consigne: c.defi.consigne, taches: c.defi.taches.map(TheorieEngine.publique) }; // Theorie.gs
  else if (c.defi) r.defi = { consigne: c.defi.consigne, grille: c.defi.grille, outils: !!c.defi.outils, largeurs: c.defi.largeurs || null,
    taches: c.defi.taches.map(function (t) { return { id: t.id, cell: t.cell, plage: t.plage, type: t.type || "formule", points: t.points }; }) };
  return r;
}

function pauseSommatif(u) {
  var cfg = lireConfig();
  return u.role === "eleve" && sommatifEstOuvert(cfg) && !copieRendue(u.code, String(cfg.SommatifActif));
}

function etatAlbum(u) {
  var cb = cfgBoosters();
  var prof = u.role !== "eleve";
  var col = prof ? { cartes: {}, eclats: 0 } : collectionDe(u.code);
  var ouvertes = {};
  (prof ? SERIES_CARTES : seriesOuvertes(u.code)).forEach(function (s) { ouvertes[s.id] = true; });
  var fermes = [], reserve = 0, reserveParApp = {};
  if (!prof) boostersDe(u.code).forEach(function (l) {
    var e = String(l[COL_BOOSTERS.ETAT]);
    if (e === "FERME") { var t = String(l[COL_BOOSTERS.TYPE]); fermes.push({ id: String(l[COL_BOOSTERS.ID]), type: t, app: appDuBooster(l[COL_BOOSTERS.SOURCE]), nom: (TYPES_BOOSTER[t] || TYPES_BOOSTER.entrainement).nom, source: String(l[COL_BOOSTERS.SOURCE]) }); }
    if (e === "RESERVE") { reserve++; reserveParApp[appDuBooster(l[COL_BOOSTERS.SOURCE])] = (reserveParApp[appDuBooster(l[COL_BOOSTERS.SOURCE])] || 0) + 1; }
  });
  return {
    ok: true,
    actif: cb.actif,
    apercuProf: prof,
    pause: pauseSommatif(u),
    boosters: fermes,
    reserve: reserve,
    reserveParApp: reserveParApp,
    parJour: cb.parJour,
    eclats: col.eclats,
    eclatsParCarte: cb.eclatsParCarte,
    collection: col.cartes,
    series: SERIES_CARTES.map(function (s) { return { id: s.id, app: s.app, module: s.module, nom: s.nom, icone: s.icone, legendaire: s.legendaire, ouverte: !!ouvertes[s.id] }; }),
    // Toutes les cartes en silhouette (nom, rareté) ; le verso seulement pour les cartes possédées.
    cartes: CARTES.map(function (c) { return prof || col.cartes[c.id] ? carteComplete(c) : carteResume(c); }),
  };
}

function exigerAlbum(req) {
  var u = exigerEleve(req);
  if (pauseSommatif(u)) throw new ErreurUtilisateur("Les boosters sont en pause pendant l'évaluation sommative. Ils reviennent dès que tu as rendu ta copie.");
  return u;
}

// ---------------------------------------------------------------------------- Actions
function actionBoostersEtat(req) {
  var u = exigerEleve(req);
  if (u.role === "eleve" && !pauseSommatif(u)) avecEleve(u, function () { libererReserve(u, cfgBoosters()); });
  return etatAlbum(u);
}

function actionBoostersOuvrir(req) {
  var u = exigerAlbum(req);
  var id = String(req.idBooster || "");
  return avecEleve(u, function () {
    var data = lignes(ONGLETS.BOOSTERS), ligne = -1;
    for (var i = 0; i < data.length; i++) if (normaliserCode(data[i][COL_BOOSTERS.CODE]) === u.code && String(data[i][COL_BOOSTERS.ID]) === id) { ligne = i; break; }
    if (ligne < 0) throw new ErreurUtilisateur("Booster introuvable.");
    var l = data[ligne], etat = String(l[COL_BOOSTERS.ETAT]);
    if (etat === "RESERVE") throw new ErreurUtilisateur("Ce booster arrivera demain (limite de boosters par jour atteinte).");
    var avant = collectionDe(u.code).cartes;
    var contenu = contenuDe(l);
    var gains = [];
    if (etat === "FERME") {
      onglet(ONGLETS.BOOSTERS).getRange(ligne + 2, COL_BOOSTERS.ETAT + 1).setValue("OUVERT");
      onglet(ONGLETS.BOOSTERS).getRange(ligne + 2, COL_BOOSTERS.OUVERT + 1).setValue(new Date());
      oublier(ONGLETS.BOOSTERS); oublierIndexEleve(ONGLETS.BOOSTERS, u.code);
      gains = seriesCompletes(u);
    }
    var vus = {};
    var cartes = contenu.map(function (c) {
      var r = carteComplete(carteParId(c.id));
      r.shiny = !!c.shiny; r.apercu = !!c.apercu;
      r.nouvelle = etat === "FERME" && !avant[c.id] && !vus[c.id];
      r.shinyNouvelle = etat === "FERME" && !!c.shiny && !(avant[c.id] && avant[c.id].shiny);
      vus[c.id] = true;
      return r;
    });
    var e = etatAlbum(u);
    e.ouvert = { id: id, type: String(l[COL_BOOSTERS.TYPE]), nom: (TYPES_BOOSTER[String(l[COL_BOOSTERS.TYPE])] || TYPES_BOOSTER.entrainement).nom, cartes: cartes };
    if (cartes.some(function (c) { return c.shinyNouvelle; })) verifierParchemin(u); // Parchemin.gs
    e.gains = gains;
    return e;
  });
}

function actionCarteDefi(req) {
  var u = exigerAlbum(req);
  var c = carteParId(String(req.carteId || ""));
  if (!c || !c.defi) throw new ErreurUtilisateur("Carte inconnue.");
  var col = u.role === "eleve" ? collectionDe(u.code).cartes : null;
  if (col && !col[c.id]) throw new ErreurUtilisateur("Tu n'as pas encore cette carte.");
  var correction;
  if (c.app === "web") correction = corrigerWeb(c.defi.taches, req.projet); // Web.gs
  else if (estAppTheorie(c.app)) correction = corrigerTheorie(c.defi.taches, req.reponses); // Theorie.gs
  else {
    var reponses = nettoyerReponses(req.reponses, c.defi.taches);
    var grille = CalcEngine.gridFromRows(c.defi.grille, "A1");
    correction = CalcEngine.gradeAll(c.defi.taches, reponses, grille, { variants: 3, seed: graine(c.id), format: nettoyerMiseEnForme(req.miseEnForme) });
  }
  var reussi = correction.total === correction.max;
  var shiny = false;
  if (reussi && col) {
    shiny = avecEleve(u, function () {
      var actuel = collectionDe(u.code).cartes[c.id];
      if (actuel && actuel.shiny) return false;
      ajouterLigne(ONGLETS.CARTES, [new Date(), formaterCode(u.code), c.id, "SHINY", "", idEnvoiPropre(req.idEnvoi)]);
      return true;
    });
  }
  if (shiny) { academieGagner(u, [{ source: "shiny:" + c.id, bareme: "shiny" }]); verifierParchemin(u); }
  var rep = c.app === "web" || estAppTheorie(c.app) ? reponseWeb(correction, correction.total, reussi, 1, 0) : reponseFormatif(correction, correction.total, reussi, 1, 0);
  rep.shiny = shiny;
  rep.album = u.role === "eleve" ? etatAlbum(u) : null;
  return rep;
}

function actionCarteEchanger(req) {
  var u = exigerAlbum(req);
  if (u.role !== "eleve") throw new ErreurUtilisateur("Réservé aux élèves.");
  var c = carteParId(String(req.carteId || ""));
  if (!c) throw new ErreurUtilisateur("Carte inconnue.");
  if (c.rarete === "legendaire") throw new ErreurUtilisateur("Une carte légendaire ne s'échange pas : complète sa série pour la gagner.");
  return avecEleve(u, function () {
    var cb = cfgBoosters();
    var col = collectionDe(u.code);
    if (col.cartes[c.id]) throw new ErreurUtilisateur("Tu as déjà cette carte.");
    if (!seriesOuvertes(u.code).some(function (s) { return s.id === c.serie; })) throw new ErreurUtilisateur("Cette série n'est pas encore ouverte : commence d'abord son module.");
    if (col.eclats < cb.eclatsParCarte) throw new ErreurUtilisateur("Il te faut " + cb.eclatsParCarte + " éclats (tu en as " + col.eclats + ").");
    ajouterLigne(ONGLETS.CARTES, [new Date(), formaterCode(u.code), c.id, "ECHANGE", cb.eclatsParCarte, ""]);
    var e = etatAlbum(u);
    e.gains = seriesCompletes(u);
    if (e.gains.length) e = Object.assign(etatAlbum(u), { gains: e.gains });
    return e;
  });
}

function graineEntrainement(g) {
  var n = parseInt(g, 10);
  return isNaN(n) ? null : Math.abs(n) % 4294967296;
}

// Recorrection d'un entraînement : seul le serveur décide qu'il est réussi (et donc qu'il rapporte un booster).
function actionEntrainementValider(req) {
  var u = exigerEleve(req);
  var ex = ENTRAINEMENTS[String(req.exId || "")];
  if (!ex) throw new ErreurUtilisateur("Entraînement inconnu.");
  var reponses = nettoyerReponses(req.reponses, ex.taches);
  // Données variables : la graine envoyée par le navigateur redonne exactement la grille que l'élève a eue.
  var grille = CalcEngine.gridFromRows(CalcEngine.genererGrille(ex, graineEntrainement(req.graine)), ex.origine || "A1");
  var correction = CalcEngine.gradeAll(ex.taches, reponses, grille, { variants: 3, format: nettoyerMiseEnForme(req.miseEnForme) });
  var reussi = correction.total === correction.max;
  if (u.role !== "eleve") return { ok: true, enregistre: false, reussi: reussi, score: correction.total, max: correction.max, gains: [], remediation: [] };
  var idEnvoi = idEnvoiPropre(req.idEnvoi);
  return avecEleve(u, function () { // réserve l'élève seulement (voir Code.gs) : la classe n'attend pas
    var gains = [];
    if (!ligneEnvoi(ONGLETS.PROGRESSION, COL.PROGRESSION_ID, idEnvoi)) {
      var avant = progressionActivites(u.code)[req.exId];
      var dejaReussi = avant && avant.etat === "reussi";
      ajouterLigne(ONGLETS.PROGRESSION, [new Date(), formaterCode(u.code), u.nom, u.prenom, u.classe, req.exId, "entrainement",
        reussi ? "reussi" : "commence", correction.total, correction.max, idEnvoi]);
      // Parfait = réussi sans aucun essai raté enregistré avant
      if (reussi && !dejaReussi) gains = gainsReussite(u, req.exId, avant ? "entrainement" : "parfait");
      if (reussi) gains = gains.concat(gainsRemediation(u));
    }
    return { ok: true, enregistre: true, reussi: reussi, score: correction.total, max: correction.max, activites: progressionActivites(u.code), gains: gains, remediation: remediationEleve(u.code) };
  });
}

// Panneau enseignant : albums de la classe et cadeau
function actionAdminBoosters(req) {
  exigerProf(req);
  var cb = cfgBoosters();
  var total = CARTES.length;
  var eleves = lignes(ONGLETS.ELEVES).filter(function (l) { return String(l[4]).toUpperCase() !== "NON"; }).map(function (l) {
    var code = normaliserCode(l[0]);
    var col = collectionDe(code);
    var ids = Object.keys(col.cartes);
    var b = boostersDe(code);
    return { nom: String(l[1]), prenom: String(l[2]), classe: String(l[3]), cartes: ids.length, total: total,
      shiny: ids.filter(function (id) { return col.cartes[id].shiny; }).length,
      fermes: b.filter(function (x) { return String(x[COL_BOOSTERS.ETAT]) !== "OUVERT"; }).length, gagnes: b.length };
  });
  return { ok: true, actif: cb.actif, parJour: cb.parJour, eleves: eleves };
}

function actionAdminBoostersOffrir(req) {
  exigerProf(req);
  var classe = String(req.classe || "");
  var id = "cadeau:" + Date.now().toString(36);
  var n = avecVerrou(function () {
    var c = 0;
    lignes(ONGLETS.ELEVES).forEach(function (l) {
      if (String(l[4]).toUpperCase() === "NON" || (classe && String(l[3]) !== classe)) return;
      if (gagnerBooster({ role: "eleve", code: normaliserCode(l[0]), nom: String(l[1]), prenom: String(l[2]), classe: String(l[3]) }, id, "cadeau", true)) c++;
    });
    return c;
  });
  var r = actionAdminBoosters(req);
  r.offerts = n;
  return r;
}

function actionAdminBoostersActiver(req) {
  exigerProf(req);
  avecVerrou(function () { ecrireConfig("BoostersActifs", req.actif ? "OUI" : "NON"); });
  oublierPartage(ONGLETS.CONFIG);
  return actionAdminBoosters(req);
}
