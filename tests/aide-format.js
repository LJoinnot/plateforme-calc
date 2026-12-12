// Construit l'instantané de mise en forme « parfait » qui satisfait des tâches de mise en forme (pour les tests).
const E = require("../modules/tableur/js/moteur/calc-engine.js");
const COUL = { rouge: "#FFCCCC", vert: "#CCFFCC", jaune: "#FFFFCC", bleu: "#DEE6EF" };
const MOTIF = { monetaire: '#,##0.00 "€"', pourcent: "0%", decimal: "#,##0.00", date: "DD/MM/YYYY", standard: "" };
module.exports = function instantaneParfait(taches) {
  const snap = { cellules: {}, fusions: [], largeurs: {}, hauteurs: {}, mfc: [] };
  const cell = (r) => (snap.cellules[r] = snap.cellules[r] || {});
  taches.filter((t) => t.type === "format").forEach((t) => {
    const a = t.attendu || {}, m = E.rangeCells(t.plage), toutes = [].concat(...m);
    toutes.forEach((r) => {
      const c = cell(r);
      if (a.gras) c.g = 1; if (a.italique) c.i = 1; if (a.souligne) c.s = 1;
      if (a.alignement) c.h = a.alignement;
      if (a.format) { let f = MOTIF[a.format]; if (a.decimales !== undefined) f = a.format === "pourcent" ? "0" + (a.decimales ? "." + "0".repeat(a.decimales) : "") + "%" : "#,##0" + (a.decimales ? "." + "0".repeat(a.decimales) : "") + (a.format === "monetaire" ? ' "€"' : ""); c.fmt = f; }
      if (a.remplissage === true) c.bg = "#DEE6EF"; else if (typeof a.remplissage === "string") c.bg = COUL[a.remplissage];
      if (a.couleurTexte) c.cl = { rouge: "#CC0000", vert: "#006600", bleu: "#2A6099" }[a.couleurTexte];
      if (a.renvoi) c.ret = 1;
    });
    if (a.fusion) snap.fusions.push(t.plage);
    if (a.bordures && a.bordures !== "aucune") m.forEach((ligne, i) => ligne.forEach((r, j) => {
      const c = cell(r); c.b = c.b || {};
      const ext = { t: i === 0, b: i === m.length - 1, l: j === 0, r: j === ligne.length - 1 };
      ["t", "b", "l", "r"].forEach((k) => { if (a.bordures === "toutes" || ext[k]) c.b[k] = Math.max(c.b[k] || 0, ext[k] && a.exterieurEpais ? 2 : 1); });
    }));
    if (a.largeurMin) toutes.forEach((r) => { snap.largeurs[r.replace(/[0-9]+/g, "")] = a.largeurMin + 10; });
    if (a.page) snap.page = Object.assign({ orientation: "portrait", marges: { h: 1, b: 1, g: 1, d: 1 } }, a.page, { enTete: typeof a.page.enTete === "string" ? "Classe — " + a.page.enTete : a.page.enTete ? "Mon nom" : "", piedPage: typeof a.page.piedPage === "string" ? a.page.piedPage + " p. 1" : a.page.piedPage ? "Page 1" : "" });
    if (a.mfc) { const cd = a.mfc.condition; snap.mfc.push({ plages: [t.plage], type: cd.type, op: cd.op, valeurs: cd.valeurs, style: { bg: COUL[a.mfc.couleur] || "#CCFFCC" } }); }
  });
  return snap;
};
