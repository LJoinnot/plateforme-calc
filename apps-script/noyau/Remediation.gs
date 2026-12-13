/**
 * Remediation.gs — Remédiation automatique des compétences « à revoir ».
 *
 * Une compétence est « à revoir » quand l'élève réussit moins de la moitié de ses tâches (meilleur essai de
 * chaque formatif, comme dans « Mes résultats »). Pour chacune, l'élève reçoit une remédiation ciblée :
 *   - jusqu'à REMEDIATION_ENTRAINEMENTS entraînements qui travaillent cette compétence (leurs données changent
 *     à chaque essai : refaire un entraînement déjà réussi a donc du sens) ;
 *   - jusqu'à REMEDIATION_CARTES cartes de la compétence (théorie, exemple animé, défi shiny).
 * La remédiation est terminée quand chaque entraînement conseillé a été réussi (recorrigé par le serveur)
 * APRÈS le dernier essai de formatif raté sur cette compétence. Récompense : un « booster de révision »
 * dont plusieurs cartes viennent de la compétence. Aucun effet sur les notes.
 * Le professeur voit l'avancement dans le suivi par compétence (admin.suivi).
 */

var SEUIL_A_REVOIR = 0.5;
var REMEDIATION_ENTRAINEMENTS = 2;
var REMEDIATION_CARTES = 3;
var REMEDIATION_CARTES_DANS_BOOSTER = 2;

function tempsDe(d) { var t = d instanceof Date ? d.getTime() : new Date(d).getTime(); return isNaN(t) ? 0 : t; }

/** Entraînements et cartes de chaque compétence (calculé une fois par exécution). */
function indexRemediation() {
  if (indexRemediation.memo) return indexRemediation.memo;
  var ent = {}, cartes = {};
  Object.keys(ENTRAINEMENTS).forEach(function (id, rang) {
    var taches = ENTRAINEMENTS[id].taches || [], n = {};
    taches.forEach(function (t) { var k = CalcEngine.competence(t); n[k] = (n[k] || 0) + 1; });
    // Les entraînements les plus centrés sur la compétence d'abord, puis l'ordre du parcours
    Object.keys(n).forEach(function (k) { (ent[k] = ent[k] || []).push({ id: id, part: n[k] / taches.length, rang: rang }); });
  });
  Object.keys(ent).forEach(function (k) { ent[k].sort(function (a, b) { return b.part - a.part || a.rang - b.rang; }); });
  CARTES.forEach(function (c) {
    if (!c.defi || !c.defi.taches || !c.defi.taches.length || c.rarete === "legendaire") return;
    if ((c.app || "calc") !== "calc") return; // remédiation du tableur : ses cartes seulement
    var k = c.competence || CalcEngine.competence(c.defi.taches[0]);
    (cartes[k] = cartes[k] || []).push(c.id);
  });
  indexRemediation.memo = { entrainements: ent, cartes: cartes };
  return indexRemediation.memo;
}

/** Formatifs corrigés et entraînements réussis, regroupés par élève (une seule lecture des onglets). */
function donneesRemediation() {
  var parCode = {};
  var de = function (code) { return parCode[code] || (parCode[code] = { formatif: [], reussites: [] }); };
  lignes(ONGLETS.FORMATIF).forEach(function (l) { if (String(l[11]).charAt(0) === "[") de(normaliserCode(l[1])).formatif.push(l); });
  lignes(ONGLETS.PROGRESSION).forEach(function (l) { if (String(l[6]) === "entrainement" && String(l[7]) === "reussi") de(normaliserCode(l[1])).reussites.push(l); });
  return parCode;
}

/** Remédiations d'un élève, à partir de ses lignes : [{ competence, ok, total, depuis, entrainements, faite, source }] */
function remediationDe(d) {
  d = d || { formatif: [], reussites: [] };
  var meilleur = {}, dernierRate = {};
  d.formatif.forEach(function (l) {
    var ex = String(l[5]);
    if (!meilleur[ex] || Number(l[7]) >= Number(meilleur[ex][7])) meilleur[ex] = l;
    var detail;
    try { detail = JSON.parse(l[11]); } catch (e) { return; }
    if (!detail || !detail.forEach) return;
    var taches = tachesDe(ex), t0 = tempsDe(l[0]);
    detail.forEach(function (x) {
      if (x.ok) return;
      var t = taches.filter(function (y) { return (x.i && y.id === x.i) || (!x.i && (y.cell === x.c || y.plage === x.c)); })[0];
      if (!t) return;
      var k = CalcEngine.competence(t);
      dernierRate[k] = Math.max(dernierRate[k] || 0, t0);
    });
  });
  var cumul = {};
  Object.keys(meilleur).forEach(function (ex) { competencesDeLigne(ex, meilleur[ex][11], cumul); });
  var idx = indexRemediation();
  var liste = [];
  Object.keys(cumul).forEach(function (k) {
    var c = cumul[k];
    if (!c.total || c.ok / c.total >= SEUIL_A_REVOIR) return;
    var depuis = dernierRate[k] || 0;
    var ents = (idx.entrainements[k] || []).slice(0, REMEDIATION_ENTRAINEMENTS).map(function (e) {
      var fait = d.reussites.some(function (l) { return String(l[5]) === e.id && tempsDe(l[0]) > depuis; });
      return { id: e.id, titre: ENTRAINEMENTS[e.id].titre, fait: fait };
    });
    liste.push({
      competence: k, ok: c.ok, total: c.total,
      depuis: depuis ? new Date(depuis).toISOString() : "",
      entrainements: ents,
      faite: ents.length > 0 && ents.every(function (e) { return e.fait; }),
      source: "revision:" + k + ":" + depuis,
      cartes: (idx.cartes[k] || []).slice(),
    });
  });
  liste.sort(function (a, b) { return a.ok / a.total - b.ok / b.total; });
  return liste;
}

/** Ce que voit l'élève : remédiations avec ses cartes (possédées ou à gagner) et l'état de la récompense. */
function remediationEleve(code) {
  // Seulement les lignes de cet élève (index par élève, Code.gs) : pas de relecture des onglets entiers.
  var liste = remediationDe({
    formatif: lignesEleve(ONGLETS.FORMATIF, code).filter(function (l) { return String(l[11]).charAt(0) === "["; }),
    reussites: lignesEleve(ONGLETS.PROGRESSION, code).filter(function (l) { return String(l[6]) === "entrainement" && String(l[7]) === "reussi"; }),
  });
  if (!liste.length) return [];
  var col = collectionDe(code).cartes;
  var sources = {};
  boostersDe(code).forEach(function (l) { sources[String(l[COL_BOOSTERS.SOURCE])] = true; });
  return liste.map(function (r) {
    // D'abord les cartes à rendre shiny (défi), puis celles à gagner, puis celles déjà shiny (à relire)
    var rang = function (x) { return x.possedee && !x.shiny ? 0 : !x.possedee ? 1 : 2; };
    var cartes = r.cartes.map(function (id, i) {
      var c = carteParId(id), p = col[id];
      return { id: id, nom: c.nom, icone: c.icone, rarete: c.rarete, possedee: !!p, shiny: !!(p && p.shiny), i: i };
    }).sort(function (a, b) { return rang(a) - rang(b) || a.i - b.i; }).slice(0, REMEDIATION_CARTES);
    cartes.forEach(function (c) { delete c.i; });
    return { competence: r.competence, ok: r.ok, total: r.total, depuis: r.depuis, entrainements: r.entrainements, faite: r.faite,
      boosterGagne: !!sources[r.source], cartes: cartes };
  });
}

/** Appelé sous verrou après un entraînement réussi : booster de révision pour chaque remédiation qui vient de se terminer. */
function gainsRemediation(u) {
  if (!u || u.role !== "eleve") return [];
  var gains = [];
  remediationDe(donneesRemediation()[u.code]).forEach(function (r) {
    if (!r.faite) return;
    var g = gagnerBooster(u, r.source, "revision", false, r.cartes);
    if (g) { g.competence = r.competence; gains.push(g); }
  });
  return gains;
}

/** Résumé par élève pour le panneau enseignant : { CODE: [{ competence, faits, total, faite }] } */
function remediationsClasse() {
  var data = donneesRemediation(), r = {};
  Object.keys(data).forEach(function (code) {
    var liste = remediationDe(data[code]);
    if (!liste.length) return;
    r[code] = liste.map(function (x) {
      return { competence: x.competence, faits: x.entrainements.filter(function (e) { return e.fait; }).length, total: x.entrainements.length, faite: x.faite };
    });
  });
  return r;
}
