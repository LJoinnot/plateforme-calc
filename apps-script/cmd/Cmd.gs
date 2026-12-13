// Cmd.gs — Module CMD (AstroCMD) : sauvegarde automatique de la partie dans le classeur.
// L'élève retrouve sa mission sur n'importe quel PC : la page du CMD envoie la partie complète (JSON) régulièrement,
// et la recharge au lancement si elle est plus récente que celle du PC.
// Onglet « CMD - Sauvegardes » : une ligne par élève (ou professeur), la partie découpée en morceaux de 45 000
// caractères (limite d'une cellule : 50 000). Chaque morceau commence par « § » pour que le classeur ne le prenne
// jamais pour une formule ou un nombre.
var ONGLET_CMD_SAUVEGARDES = "CMD - Sauvegardes";
var CMD_MORCEAU = 45000, CMD_MORCEAUX_MAX = 8;
var CMD_COL_PARTIE = 8; // colonne H : premier morceau

function entetesCmd() {
  var e = ["Code", "Nom", "Prénom", "Classe", "Mis à jour", "Horodatage de la partie", "Taille (caractères)"];
  for (var i = 1; i <= CMD_MORCEAUX_MAX; i++) e.push("Partie " + i);
  return e;
}

// Créé à la demande (ENTETES vit dans Code.gs, qui peut être chargé après ce fichier).
function ongletCmd() {
  ENTETES[ONGLET_CMD_SAUVEGARDES] = entetesCmd();
  return onglet(ONGLET_CMD_SAUVEGARDES);
}

// Numéro de ligne (2…) de la sauvegarde de ce code, ou 0. Ne lit que la colonne des codes.
function ligneCmd(sh, code) {
  var n = sh.getLastRow();
  if (n < 2) return 0;
  var codes = sh.getRange(2, 1, n - 1, 1).getValues();
  var cible = formaterCode(code);
  for (var i = 0; i < codes.length; i++) if (String(codes[i][0]) === cible) return i + 2;
  return 0;
}

function actionCmdSauver(req) {
  var u = exigerEleve(req);
  var partie = String(req.partie || "");
  if (!partie) throw new ErreurUtilisateur("Sauvegarde vide.");
  if (partie.length > CMD_MORCEAU * CMD_MORCEAUX_MAX) throw new ErreurUtilisateur("Sauvegarde trop volumineuse : supprime quelques fichiers créés dans le jeu.");
  var obj = null;
  try { obj = JSON.parse(partie); } catch (e) { obj = null; }
  if (!obj || typeof obj !== "object" || !obj.fs || obj.fs.type !== "dir") throw new ErreurUtilisateur("Sauvegarde illisible.");
  var le = Math.floor(Number(req.le) || Date.now());
  return avecEleve(u, function () {
    var r = avecVerrou(function () {
      var sh = ongletCmd();
      var ligne = ligneCmd(sh, u.code);
      if (ligne) {
        // Une sauvegarde plus récente existe déjà (autre PC) : on ne l'écrase pas.
        var dejaLe = Number(sh.getRange(ligne, 6, 1, 1).getValues()[0][0]) || 0;
        if (dejaLe > le) return { ok: true, enregistre: false, plusRecente: true, le: dejaLe };
      }
      var valeurs = [formaterCode(u.code), u.nom || "", u.prenom || "", u.classe || "", new Date(), le, partie.length];
      for (var i = 0; i < CMD_MORCEAUX_MAX; i++) {
        var morceau = partie.slice(i * CMD_MORCEAU, (i + 1) * CMD_MORCEAU);
        valeurs.push(morceau ? "§" + morceau : "");
      }
      if (ligne) sh.getRange(ligne, 1, 1, valeurs.length).setValues([valeurs]);
      else sh.appendRow(valeurs);
      oublier(ONGLET_CMD_SAUVEGARDES);
      return { ok: true, enregistre: true, le: le };
    });
    // Hors verrou (Academie.gs et Equipage.gs prennent le leur) : cristaux ★ et secteurs rapportent à l'Académie
    if (r.enregistre) { r.academie = academieGainsCmd(u, obj); verifierParchemin(u, obj); }
    return r;
  });
}

// Dernière partie enregistrée d'un élève : { partie (texte JSON) , le } ou null
function lirePartieCmd(code) {
  var sh = ongletCmd();
  var ligne = ligneCmd(sh, code);
  if (!ligne) return null;
  var l = sh.getRange(ligne, 1, 1, CMD_COL_PARTIE - 1 + CMD_MORCEAUX_MAX).getValues()[0];
  var partie = "";
  for (var i = 0; i < CMD_MORCEAUX_MAX; i++) {
    var m = String(l[CMD_COL_PARTIE - 1 + i] || "");
    if (m.charAt(0) === "§") partie += m.slice(1);
  }
  return { partie: partie || null, le: Number(l[5]) || 0 };
}
function partieCmdDe(code) { var p = lirePartieCmd(code); return p ? p.partie : null; }

function actionCmdCharger(req) {
  var u = exigerEleve(req);
  var p = lirePartieCmd(u.code);
  return p ? { ok: true, partie: p.partie, le: p.le } : { ok: true, partie: null, le: 0 };
}
