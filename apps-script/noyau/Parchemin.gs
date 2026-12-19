// Parchemin.gs — Easter egg final : le parchemin de Shadowheart.
// Réservé à l'élite : il se débloque quand TOUTES les cartes de TOUS les albums sont shiny
// (albums de Cartes.gs par application, et cartes du CMD). Une fois débloqué, il le reste.
// Le texte n'est envoyé qu'aux élèves qui l'ont débloqué (et au professeur) ; il n'est ni dans le dépôt ni dans le site.
// Le texte vit dans les propriétés du script (« parchemin_texte »), importé par le fichier privé Import-parchemin.gs.
// Ici, seulement un exemple : le dépôt et le site sont publics.
var PARCHEMIN_EXEMPLE = {
  soliloque: ["(Texte du parchemin pas encore importé :", "lancer importerParchemin() dans Apps Script.)"],
  adieu: ["…"],
  magicien: { nom: "Shadowheart", titre: "Archmage of Code, Keeper of the Auralis Academy" },
};
function texteParchemin() {
  try { var t = JSON.parse(PropertiesService.getScriptProperties().getProperty("parchemin_texte") || "null"); if (t && t.soliloque) return t; } catch (e) { /* exemple */ }
  return PARCHEMIN_EXEMPLE;
}

// Cartes du CMD (CARDS_CATALOG de modules/cmd/index.html)
var CMD_CARTES = ["hub", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9", "s10", "astral",
  "c_cosmo", "c_bot7", "c_vega", "c_lyra", "c_kryx", "c_calmar", "c_tri", "c_joker", "c_tresor"];
var NOMS_ALBUMS = { calc: "Tableur", web: "HTML et CSS", word: "Traitement de texte", commun: "Cartes communes", cmd: "Invite de commande", mat: "Le matériel", log: "Logiciels et systèmes", cla: "Utiliser le clavier", txt: "Traitement de texte (AstroTexte)", dia: "Présentations", blo: "Programmation par blocs", mpy: "Python de l'éditeur", pyt: "Python", sec: "Sécurité", res: "Réseau" };
// Albums des modules encore MASQUÉS aux élèves (modules/modules.json) : ils ne comptent pas pour le parchemin.
// À l'ouverture d'un module, retirer son album de cette liste (sinon le parchemin s'obtiendrait sans lui).
var ALBUMS_HORS_PARCHEMIN = ["blo", "mpy", "pyt", "sec", "res"]; // albums des modules encore masqués (ne comptent pas pour le parchemin)
// blo, mpy, pyt et sec appartiennent à la galaxie des 4e, res à celle des 6e : ils ne comptent jamais pour le parchemin des 3e.

function cleParchemin(code) { return "parchemin_" + code; }
function parcheminDebloque(u) {
  if (!u || u.role !== "eleve") return false;
  try { return !!PropertiesService.getScriptProperties().getProperty(cleParchemin(u.code)); } catch (e) { return false; }
}

// Cartes du CMD de l'élève : partie passée par cmd.sauver, sinon la dernière sauvegarde du classeur
function cartesCmd(code, partie) {
  var p = partie || null;
  if (!p) try { var t = partieCmdDe(code); p = t ? JSON.parse(t) : null; } catch (e) { p = null; }
  return p && p.cards && typeof p.cards === "object" ? p.cards : {};
}

/** Progression de chaque album : [{ id, nom, shiny, total }]. */
function albumsParchemin(code, partieCmd) {
  var col = collectionDe(code).cartes, parApp = {};
  CARTES.forEach(function (c) {
    if (ALBUMS_HORS_PARCHEMIN.indexOf(c.app) >= 0) return;
    var a = parApp[c.app] || (parApp[c.app] = { id: c.app, nom: NOMS_ALBUMS[c.app] || c.app, shiny: 0, total: 0 });
    a.total++;
    if (col[c.id] && col[c.id].shiny) a.shiny++;
  });
  var cmd = cartesCmd(code, partieCmd), nCmd = 0;
  CMD_CARTES.forEach(function (id) { if (cmd[id] && cmd[id].shiny === true) nCmd++; });
  var albums = Object.keys(parApp).map(function (k) { return parApp[k]; });
  albums.push({ id: "cmd", nom: NOMS_ALBUMS.cmd, shiny: nCmd, total: CMD_CARTES.length });
  return albums;
}

/**
 * Vérifie si l'élève vient de tout obtenir en shiny ; appelée après un nouveau shiny (booster, défi) et après une
 * sauvegarde du CMD. Le plus rapide d'abord (CMD), puis l'album. Ne lève jamais d'erreur.
 */
function verifierParchemin(u, partieCmd) {
  if (!u || u.role !== "eleve" || parcheminDebloque(u)) return false;
  try {
    var cmd = cartesCmd(u.code, partieCmd);
    for (var i = 0; i < CMD_CARTES.length; i++) if (!(cmd[CMD_CARTES[i]] && cmd[CMD_CARTES[i]].shiny === true)) return false;
    var albums = albumsParchemin(u.code, partieCmd);
    if (!albums.every(function (a) { return a.total > 0 && a.shiny >= a.total; })) return false;
    PropertiesService.getScriptProperties().setProperty(cleParchemin(u.code), new Date().toISOString());
    journaliser("parchemin", u.code, "Parchemin débloqué : toutes les cartes shiny");
    return true;
  } catch (e) {
    journaliser("parchemin", u.code, String(e && e.stack || e));
    return false;
  }
}

function actionParcheminEtat(req) {
  var u = exigerEleve(req);
  if (u.role === "prof") return { ok: true, prof: true, debloque: true, texte: texteParchemin() };
  if (!parcheminDebloque(u)) verifierParchemin(u);
  var ok = parcheminDebloque(u);
  // Tant qu'il est scellé, rien n'est révélé : ni le texte, ni la règle exacte.
  return ok ? { ok: true, debloque: true, le: PropertiesService.getScriptProperties().getProperty(cleParchemin(u.code)), texte: texteParchemin() } : { ok: true, debloque: false };
}
