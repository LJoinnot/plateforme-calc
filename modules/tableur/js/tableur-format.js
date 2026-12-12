// tableur-format.js — Mise en forme « comme LibreOffice Calc » : barre d'outils Formatage, boîtes de dialogue
// (Formatage des cellules, largeur de colonne, hauteur de ligne, mise en forme conditionnelle), et
// lecture / restauration de la mise en forme pour la correction automatique (voir CalcEngine.checkFormat).
import { el } from "../../../noyau/js/outils.js";

const E = window.CalcEngine;
export const CM = 37.8; // pixels par centimètre (Calc affiche les largeurs en cm)

export const FORMATS_NOMBRE = {
  standard: "[$-40C]General",
  nombre: "#,##0.00",
  monetaire: '#,##0.00 "€"',
  pourcent: "0%",
  pourcent2: "0.00%",
  date: "DD/MM/YYYY",
};

// Palette standard de LibreOffice (extrait)
export const PALETTE = [
  ["Noir", "#000000"], ["Gris foncé 2", "#333333"], ["Gris", "#808080"], ["Gris clair 2", "#B2B2B2"], ["Gris clair 4", "#EEEEEE"], ["Blanc", "#FFFFFF"],
  ["Jaune", "#FFFF00"], ["Or", "#FFBF00"], ["Orange", "#FF8000"], ["Rouge", "#FF0000"], ["Magenta", "#BF0041"], ["Violet", "#800080"],
  ["Indigo", "#55308D"], ["Bleu", "#2A6099"], ["Turquoise", "#158466"], ["Vert", "#00A933"], ["Vert citron", "#81D41A"], ["Bleu clair 1", "#729FCF"],
  ["Jaune clair 3", "#FFFFD7"], ["Orange clair 3", "#FFDBB6"], ["Rouge clair 3", "#FFD8CE"], ["Vert clair 3", "#DDE8CB"], ["Bleu clair 3", "#DEE6EF"], ["Violet clair 3", "#E0C2CD"],
];

// Styles de cellule par défaut de Calc, proposés dans la mise en forme conditionnelle
export const STYLES_CALC = {
  "Bon": { bg: "#CCFFCC", cl: "#006600" },
  "Mauvais": { bg: "#FFCCCC", cl: "#CC0000" },
  "Neutre": { bg: "#FFFFCC", cl: "#996600" },
  "Accent": { g: true },
  "Accent 1": { bg: "#000000", cl: "#FFFFFF", g: true },
  "Accent 2": { bg: "#808080", cl: "#FFFFFF", g: true },
  "Accent 3": { bg: "#DDDDDD", g: true },
  "Avertissement": { cl: "#CC0000" },
  "Erreur": { bg: "#CC0000", cl: "#FFFFFF", g: true },
  "Note": { bg: "#FFFFCC", cl: "#333333" },
};

const CONDITIONS = [
  ["superieur", "supérieure à", "nombre"], ["inferieur", "inférieure à", "nombre"], ["superieurEgal", "supérieure ou égale à", "nombre"],
  ["inferieurEgal", "inférieure ou égale à", "nombre"], ["egal", "égale à", "nombre"], ["different", "différente de", "nombre"],
  ["entre", "entre", "nombre"], ["pasEntre", "non comprise entre", "nombre"],
  ["contient", "contient", "texte"], ["neContientPas", "ne contient pas", "texte"], ["commence", "commence par", "texte"], ["finit", "se termine par", "texte"],
  ["vide", "est vide", "vide"], ["nonvide", "n'est pas vide", "nonvide"],
];

// Couleurs « pédagogiques » posées par la plateforme (cellules à compléter, correction) : ignorées à la lecture
const COULEURS_PLATEFORME = ["#FFF5CE", "#D9F2D0", "#FAD4D4"];

const ICONES = {
  gras: "<b>G</b>", italique: "<i>I</i>", souligne: "<u>S</u>",
  gauche: svg('<path d="M3 4h14M3 8h9M3 12h14M3 16h9"/>'), centre: svg('<path d="M3 4h14M6 8h8M3 12h14M6 16h8"/>'), droite: svg('<path d="M3 4h14M8 8h9M3 12h14M8 16h9"/>'),
  fusion: svg('<rect x="2.5" y="4.5" width="15" height="11"/><path d="M6 10h8M6 10l2-2M6 10l2 2M14 10l-2-2M14 10l-2 2"/>'),
  renvoi: svg('<path d="M3 5h14M3 10h11a3 3 0 0 1 0 6h-4M12 14l-2 2 2 2M3 15h4"/>'),
  bordures: svg('<rect x="3" y="3" width="14" height="14"/><path d="M10 3v14M3 10h14" stroke-dasharray="1.5 1.5"/>'),
  fond: svg('<path d="M5 11l5-7 5 7a5 5 0 0 1-10 0z"/>'), texte: "<b>A</b>",
  mfc: svg('<rect x="3" y="3" width="14" height="14"/><path d="M3 8h14M3 13h14M8 3v14"/><rect x="9" y="9" width="7" height="3" fill="currentColor" stroke="none"/>'),
};
function svg(c) { return `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4">${c}</svg>`; }

/** Plage active (sélection) sous forme d'objet Univer, ou la cellule courante. */
function plageActive(t) {
  try { const r = t.feuille.getActiveRange ? t.feuille.getActiveRange() : t.classeur.getActiveRange(); if (r) return r; } catch (e) { /* ignore */ }
  return t.feuille.getRange(t.cellule || "A1");
}

/** Style « propre » de la cellule (sans la mise en forme conditionnelle, qu'Univer fusionne dans getCellStyleData). */
function styleDe(range) {
  try {
    // Donnée brute de la matrice (getCellData applique les « intercepteurs », dont la mise en forme conditionnelle)
    let cd = null;
    const ws = range._worksheet || (range.getSheet && range.getSheet && null);
    if (ws && ws.getCellMatrix) cd = ws.getCellMatrix().getValue(range.getRow(), range.getColumn()) || {};
    else cd = range.getCellData ? range.getCellData() : null;
    if (cd && cd.s !== undefined && cd.s !== null) {
      if (typeof cd.s === "object") return cd.s;
      const wb = range._workbook || (range.getWorkbook && range.getWorkbook());
      const styles = wb && wb.getStyles ? wb.getStyles() : null;
      if (styles) return styles.get(cd.s) || {};
    }
    if (cd) return {};
    return range.getCellStyleData() || {};
  } catch (e) { try { return range.getCellStyleData() || {}; } catch (e2) { return {}; } }
}

function couleur(c) {
  const v = c && c.rgb ? String(c.rgb).trim() : "";
  const m = /^rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(v);
  if (m) return "#" + [m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, "0")).join("").toUpperCase();
  return v.toUpperCase();
}

export function construireOutils(t) {
  const barre = el("div", { className: "tableur-outils", id: "barreOutils", role: "toolbar", "aria-label": "Formatage" });
  const bouton = (id, titre, html, fn) => {
    const b = el("button", { type: "button", className: "tableur-outil", id, title: titre, "aria-label": titre, html });
    b.addEventListener("mousedown", (e) => e.preventDefault()); // garde la sélection du tableur
    b.addEventListener("click", (e) => { e.stopPropagation(); if (!t.hote.classList.contains("tableur-verrouille")) { fn(e, b); t.majOutils(); t.surChangement(); } });
    return b;
  };
  const sep = () => el("span", { className: "tableur-outils-sep" });
  const police = el("select", { className: "tableur-police", id: "outilPolice", title: "Nom de police", "aria-label": "Nom de police" },
    ...["Liberation Sans", "Liberation Serif", "Liberation Mono", "DejaVu Sans"].map((p) => el("option", { value: p }, p)));
  const taille = el("select", { className: "tableur-taille", id: "outilTaille", title: "Taille de police", "aria-label": "Taille de police" },
    ...[8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24].map((n) => el("option", { value: n }, String(n).replace(".", ","))));
  police.addEventListener("change", () => { plageActive(t).setFontFamily(police.value); t.surChangement(); });
  taille.addEventListener("change", () => { plageActive(t).setFontSize(Number(taille.value)); t.surChangement(); });

  const basculer = (cle, actif, poser) => () => { const r = plageActive(t); poser(r, !actif(styleDe(r))); };
  t.outils = {
    police, taille,
    gras: bouton("outilGras", "Gras (Ctrl+B)", ICONES.gras, basculer("g", (s) => s.bl === 1, (r, v) => r.setFontWeight(v ? "bold" : "normal"))),
    italique: bouton("outilItalique", "Italique (Ctrl+I)", ICONES.italique, basculer("i", (s) => s.it === 1, (r, v) => r.setFontStyle(v ? "italic" : "normal"))),
    souligne: bouton("outilSouligne", "Souligné (Ctrl+U)", ICONES.souligne, basculer("s", (s) => !!(s.ul && s.ul.s), (r, v) => r.setFontLine(v ? "underline" : "none"))),
    gauche: bouton("outilGauche", "Aligner à gauche", ICONES.gauche, () => plageActive(t).setHorizontalAlignment("left")),
    centre: bouton("outilCentre", "Centrer horizontalement", ICONES.centre, () => plageActive(t).setHorizontalAlignment("center")),
    droite: bouton("outilDroite", "Aligner à droite", ICONES.droite, () => plageActive(t).setHorizontalAlignment("right")),
  };
  const fusion = bouton("outilFusion", "Fusionner et centrer les cellules", ICONES.fusion, () => {
    const r = plageActive(t);
    if (r.isMerged && r.isMerged()) r.breakApart(); else { r.merge(); r.setHorizontalAlignment("center"); }
  });
  const renvoi = bouton("outilRenvoi", "Renvoyer à la ligne automatiquement", ICONES.renvoi, () => { const r = plageActive(t); r.setWrap(styleDe(r).tb !== 3); });
  const monetaire = bouton("outilMonetaire", "Format numérique : monétaire", "€", () => plageActive(t).setNumberFormat(FORMATS_NOMBRE.monetaire));
  const pourcent = bouton("outilPourcent", "Format numérique : pourcentage", "%", () => plageActive(t).setNumberFormat(FORMATS_NOMBRE.pourcent));
  const nombre = bouton("outilNombre", "Format numérique : nombre (2 décimales)", "0,0", () => plageActive(t).setNumberFormat(FORMATS_NOMBRE.nombre));
  const standard = bouton("outilStandard", "Format numérique : standard", "Std", () => plageActive(t).setNumberFormat(FORMATS_NOMBRE.standard));
  const ajouterDec = bouton("outilAjouterDecimale", "Ajouter une décimale", "<small>.0</small>+", () => changerDecimales(t, +1));
  const retirerDec = bouton("outilRetirerDecimale", "Supprimer une décimale", "<small>.0</small>−", () => changerDecimales(t, -1));
  const bordures = bouton("outilBordures", "Bordures", ICONES.bordures + "<small>▾</small>", (e, b) => menuBordures(t, b));
  const fond = bouton("outilFond", "Couleur d'arrière-plan", ICONES.fond + "<small>▾</small>", (e, b) => menuCouleurs(t, b, (c) => { const r = plageActive(t); if (c) r.setBackgroundColor(c); else r.setBackgroundColor("#FFFFFF"); }, "Aucun remplissage"));
  const texte = bouton("outilCouleurTexte", "Couleur de police", ICONES.texte + "<small>▾</small>", (e, b) => menuCouleurs(t, b, (c) => plageActive(t).setFontColor(c || "#000000"), "Automatique"));
  const mfc = bouton("outilMfc", "Mise en forme conditionnelle", ICONES.mfc + "<small>▾</small>", () => dialogueMfc(t));
  barre.append(police, taille, sep(), t.outils.gras, t.outils.italique, t.outils.souligne, sep(), texte, fond, sep(),
    t.outils.gauche, t.outils.centre, t.outils.droite, sep(), renvoi, fusion, sep(), monetaire, pourcent, nombre, standard, ajouterDec, retirerDec, sep(), bordures, sep(), mfc);
  return barre;
}

/** Met à jour l'état enfoncé des boutons selon la cellule active (comme Calc). */
export function majOutils(t) {
  if (!t.outils || t.detruit) return;
  const s = styleDe(t.feuille.getRange(t.cellule || "A1"));
  t.outils.gras.classList.toggle("actif", s.bl === 1);
  t.outils.italique.classList.toggle("actif", s.it === 1);
  t.outils.souligne.classList.toggle("actif", !!(s.ul && s.ul.s));
  t.outils.gauche.classList.toggle("actif", s.ht === 1);
  t.outils.centre.classList.toggle("actif", s.ht === 2);
  t.outils.droite.classList.toggle("actif", s.ht === 3);
  t.outils.police.value = s.ff || "Liberation Sans";
  t.outils.taille.value = s.fs || 10;
}

function changerDecimales(t, delta) {
  const r = plageActive(t);
  let f = "";
  try { f = r.getNumberFormat() || ""; } catch (e) { /* ignore */ }
  const classe = E.classerFormat(f);
  const n = Math.max(0, Math.min(6, (classe === "standard" ? 0 : E.decimalesFormat ? E.decimalesFormat(f) : 0) + delta));
  const dec = n ? "." + "0".repeat(n) : "";
  if (classe === "monetaire") r.setNumberFormat(`#,##0${dec} "€"`);
  else if (classe === "pourcent") r.setNumberFormat(`0${dec}%`);
  else r.setNumberFormat(`#,##0${dec}`);
}

function menuFlottant(t, ancre, contenu) {
  fermerFlottant(t);
  const m = el("div", { className: "tableur-sous-menu tableur-flottant" }, ...contenu);
  const r = ancre.getBoundingClientRect(), h = t.hote.getBoundingClientRect();
  m.style.left = Math.max(0, Math.min(r.left - h.left, h.width - 240)) + "px";
  m.style.top = (r.bottom - h.top) + "px";
  t.hote.append(m);
  t._flottant = m;
  setTimeout(() => { t._fermerFlottant = (e) => { if (!m.contains(e.target)) fermerFlottant(t); }; document.addEventListener("mousedown", t._fermerFlottant); }, 0);
}
export function fermerFlottant(t) {
  if (t._flottant) { t._flottant.remove(); t._flottant = null; }
  if (t._fermerFlottant) { document.removeEventListener("mousedown", t._fermerFlottant); t._fermerFlottant = null; }
}

function menuBordures(t, ancre) {
  const item = (libelle, fn) => {
    const b = el("button", { type: "button", role: "menuitem" }, el("span", {}, libelle));
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", () => { fn(plageActive(t)); fermerFlottant(t); t.surChangement(); });
    return b;
  };
  menuFlottant(t, ancre, [
    item("Aucune bordure", (r) => r.setBorder("none", 0)),
    item("Toutes les bordures", (r) => r.setBorder("all", 1, "#000000")),
    item("Bordure extérieure", (r) => r.setBorder("outside", 1, "#000000")),
    item("Bordure extérieure épaisse", (r) => r.setBorder("outside", 8, "#000000")),
    item("Bordures intérieures", (r) => r.setBorder("inside", 1, "#000000")),
    item("Bordure supérieure", (r) => r.setBorder("top", 1, "#000000")),
    item("Bordure inférieure", (r) => r.setBorder("bottom", 1, "#000000")),
    item("Bordure inférieure épaisse", (r) => r.setBorder("bottom", 8, "#000000")),
    item("Bordure gauche", (r) => r.setBorder("left", 1, "#000000")),
    item("Bordure droite", (r) => r.setBorder("right", 1, "#000000")),
  ]);
}

function menuCouleurs(t, ancre, appliquer, libelleAucun) {
  const grille = el("div", { className: "palette" }, ...PALETTE.map(([nom, c]) => {
    const b = el("button", { type: "button", className: "palette-couleur", title: nom, "aria-label": nom, dataset: { couleur: c } });
    b.style.background = c;
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", () => { appliquer(c); fermerFlottant(t); t.surChangement(); });
    return b;
  }));
  const aucun = el("button", { type: "button", className: "palette-aucun" }, libelleAucun);
  aucun.addEventListener("mousedown", (e) => e.preventDefault());
  aucun.addEventListener("click", () => { appliquer(null); fermerFlottant(t); t.surChangement(); });
  menuFlottant(t, ancre, [aucun, grille]);
}

// ---------------------------------------------------------------- boîtes de dialogue
function modale(titre, corps, surOk, id) {
  const fond = el("div", { className: "modale-fond" });
  const fermer = () => fond.remove();
  const ok = el("button", { className: "bouton principal", type: "button", id: id + "Ok" }, "OK");
  ok.addEventListener("click", () => { if (surOk() !== false) fermer(); });
  fond.append(el("div", { className: "modale dialogue-calc", role: "dialog", "aria-modal": "true", id },
    el("h3", {}, titre), corps,
    el("div", { className: "actions" }, el("button", { className: "bouton secondaire", type: "button", onclick: fermer }, "Annuler"), ok)));
  fond.addEventListener("keydown", (e) => { if (e.key === "Escape") fermer(); if (e.key === "Enter" && e.target.tagName === "INPUT") ok.click(); });
  document.body.append(fond);
  const premier = fond.querySelector("input,select"); if (premier) setTimeout(() => premier.focus(), 30);
  return fermer;
}

function cmVersTexte(px) { return (Math.round(px / CM * 100) / 100).toString().replace(".", ","); }
function texteVersPx(txt) { const n = Number(String(txt).replace(",", ".").replace(/[^0-9.]/g, "")); return n > 0 ? Math.round(n * CM) : null; }

export function dialogueLargeur(t) {
  const r = plageActive(t), col = r.getColumn();
  const champ = el("input", { className: "champ", id: "champLargeur", value: cmVersTexte(t.feuille.getColumnWidth(col)) + " cm" });
  modale("Largeur de colonne", el("label", {}, "Largeur", champ), () => {
    const px = texteVersPx(champ.value); if (!px) return false;
    for (let c = r.getColumn(); c < r.getColumn() + r.getWidth(); c++) t.feuille.setColumnWidth(c, px);
    t.surChangement();
  }, "dialogueLargeur");
}

export function dialogueHauteur(t) {
  const r = plageActive(t), ligne = r.getRow();
  const champ = el("input", { className: "champ", id: "champHauteur", value: cmVersTexte(t.feuille.getRowHeight(ligne)) + " cm" });
  modale("Hauteur de ligne", el("label", {}, "Hauteur", champ), () => {
    const px = texteVersPx(champ.value); if (!px) return false;
    for (let l = r.getRow(); l < r.getRow() + r.getHeight(); l++) t.feuille.setRowHeight(l, px);
    t.surChangement();
  }, "dialogueHauteur");
}

/** Largeur optimale : selon le texte le plus long de chaque colonne sélectionnée (approximation de Calc). */
export function largeurOptimale(t) {
  const r = plageActive(t);
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = "13.3px 'Liberation Sans', Arial, sans-serif";
  for (let c = r.getColumn(); c < r.getColumn() + r.getWidth(); c++) {
    let max = 30;
    for (let l = 0; l < 60; l++) {
      const cell = t.feuille.getRange(l, c);
      let txt = "";
      try { txt = cell.getDisplayValue ? cell.getDisplayValue() : String(cell.getValue() ?? ""); } catch (e) { txt = String(cell.getValue() ?? ""); }
      if (cell.isMerged && cell.isMerged()) continue;
      const s = styleDe(cell);
      ctx.font = `${s.bl === 1 ? "bold " : ""}${(s.fs || 10) * 1.333}px 'Liberation Sans', Arial, sans-serif`;
      max = Math.max(max, ctx.measureText(String(txt)).width + 12);
    }
    t.feuille.setColumnWidth(c, Math.ceil(max));
  }
  t.surChangement();
}

export function dialogueFormatCellules(t) {
  const r = plageActive(t);
  let f = ""; try { f = r.getNumberFormat() || ""; } catch (e) { /* ignore */ }
  const classe = E.classerFormat(f);
  const categorie = el("select", { className: "champ", id: "formatCategorie" },
    ...[["standard", "Standard"], ["decimal", "Nombre"], ["pourcent", "Pourcentage"], ["monetaire", "Monétaire"], ["date", "Date"]].map(([v, l]) => el("option", { value: v, selected: v === classe }, l)));
  const decimales = el("input", { className: "champ", id: "formatDecimales", type: "number", min: 0, max: 6, value: E.decimalesFormat ? E.decimalesFormat(f) : 2 });
  const s = styleDe(r);
  const align = el("select", { className: "champ", id: "formatAlignement" },
    ...[["0", "Par défaut"], ["1", "Gauche"], ["2", "Centré"], ["3", "Droite"]].map(([v, l]) => el("option", { value: v, selected: String(s.ht || 0) === v }, l)));
  const bord = el("select", { className: "champ", id: "formatBordures" },
    ...[["", "(inchangé)"], ["none", "Aucune bordure"], ["all", "Toutes les bordures"], ["outside", "Bordure extérieure"], ["outsideThick", "Bordure extérieure épaisse"]].map(([v, l]) => el("option", { value: v }, l)));
  const fond = el("select", { className: "champ", id: "formatFond" }, el("option", { value: "" }, "(inchangé)"), el("option", { value: "aucun" }, "Aucun"),
    ...PALETTE.map(([n, c]) => el("option", { value: c }, n)));
  const corps = el("div", { className: "grille-formulaire" },
    el("fieldset", {}, el("legend", {}, "Nombres"), el("label", {}, "Catégorie", categorie), el("label", {}, "Décimales", decimales)),
    el("fieldset", {}, el("legend", {}, "Alignement"), el("label", {}, "Horizontal", align)),
    el("fieldset", {}, el("legend", {}, "Bordures"), el("label", {}, "Disposition", bord)),
    el("fieldset", {}, el("legend", {}, "Arrière-plan"), el("label", {}, "Couleur", fond)));
  modale("Formatage des cellules", corps, () => {
    const n = Math.max(0, Math.min(6, Number(decimales.value) || 0)), dec = n ? "." + "0".repeat(n) : "";
    const motifs = { standard: FORMATS_NOMBRE.standard, decimal: `#,##0${dec}`, pourcent: `0${dec}%`, monetaire: `#,##0${dec} "€"`, date: FORMATS_NOMBRE.date };
    r.setNumberFormat(motifs[categorie.value]);
    const h = { 1: "left", 2: "center", 3: "right" }[align.value];
    if (h) r.setHorizontalAlignment(h);
    if (bord.value === "outsideThick") r.setBorder("outside", 8, "#000000");
    else if (bord.value === "none") r.setBorder("none", 0);
    else if (bord.value) r.setBorder(bord.value, 1, "#000000");
    if (fond.value === "aucun") r.setBackgroundColor("#FFFFFF"); else if (fond.value) r.setBackgroundColor(fond.value);
    t.surChangement(); t.majOutils();
  }, "dialogueFormat");
}

export function dialogueMfc(t) {
  const r = plageActive(t);
  const plage = el("input", { className: "champ", id: "mfcPlage", value: r.getA1Notation() });
  const condition = el("select", { className: "champ", id: "mfcCondition" }, ...CONDITIONS.map(([v, l]) => el("option", { value: v }, l)));
  const valeur = el("input", { className: "champ", id: "mfcValeur", placeholder: "Valeur" });
  const valeur2 = el("input", { className: "champ", id: "mfcValeur2", placeholder: "et", hidden: true });
  const style = el("select", { className: "champ", id: "mfcStyle" }, ...Object.keys(STYLES_CALC).map((n) => el("option", { value: n }, n)));
  const apercu = el("div", { className: "mfc-apercu", id: "mfcApercu" }, "Exemple");
  const majApercu = () => {
    const st = STYLES_CALC[style.value];
    apercu.style.background = st.bg || "#fff"; apercu.style.color = st.cl || "#000"; apercu.style.fontWeight = st.g ? "bold" : "normal";
    const type = CONDITIONS.find((c) => c[0] === condition.value)[2];
    valeur.hidden = type === "vide" || type === "nonvide";
    valeur2.hidden = !["entre", "pasEntre"].includes(condition.value);
  };
  condition.addEventListener("change", majApercu); style.addEventListener("change", majApercu); majApercu();
  const erreur = el("p", { className: "message-erreur", hidden: true });
  const corps = el("div", { className: "mfc-dialogue" },
    el("label", {}, "Plage de cellules", plage),
    el("div", { className: "mfc-ligne" }, el("span", {}, "La valeur de la cellule est"), condition, valeur, valeur2),
    el("div", { className: "mfc-ligne" }, el("span", {}, "Appliquer le style"), style, apercu), erreur);
  modale("Mise en forme conditionnelle", corps, () => {
    try {
      ajouterMfc(t, plage.value.trim().toUpperCase(), condition.value, [valeur.value, valeur2.value], STYLES_CALC[style.value]);
      t.surChangement();
    } catch (e) { erreur.textContent = e.message; erreur.hidden = false; return false; }
  }, "dialogueMfc");
}

function nombreFr(v) { const n = Number(String(v).trim().replace(/\s/g, "").replace(",", ".")); return String(v).trim() !== "" && Number.isFinite(n) ? n : null; }

/** Ajoute une règle de mise en forme conditionnelle (API Univer) à partir des choix de la boîte de dialogue. */
export function ajouterMfc(t, plage, op, valeurs, style) {
  if (!/^[A-Z]+[0-9]+(:[A-Z]+[0-9]+)?$/.test(plage)) throw new Error("Plage invalide (exemple : C2:C10).");
  const range = t.feuille.getRange(plage);
  let b = t.feuille.newConditionalFormattingRule ? t.feuille.newConditionalFormattingRule() : t.feuille.createConditionalFormattingRule();
  const type = CONDITIONS.find((c) => c[0] === op)[2];
  const v1 = nombreFr(valeurs[0]), v2 = nombreFr(valeurs[1]);
  if (type === "nombre") {
    if (v1 === null && op === "egal") b = b.whenTextEqualTo(String(valeurs[0]));
    else if (v1 === null && op === "different") b = b.whenTextDoesNotContain(String(valeurs[0]));
    else {
      if (v1 === null) throw new Error("Indique une valeur numérique (par exemple 10 ou 12,5).");
      if (["entre", "pasEntre"].includes(op) && v2 === null) throw new Error("Indique la deuxième valeur.");
      b = { superieur: () => b.whenNumberGreaterThan(v1), inferieur: () => b.whenNumberLessThan(v1), superieurEgal: () => b.whenNumberGreaterThanOrEqualTo(v1),
        inferieurEgal: () => b.whenNumberLessThanOrEqualTo(v1), egal: () => b.whenNumberEqualTo(v1), different: () => b.whenNumberNotEqualTo(v1),
        entre: () => b.whenNumberBetween(v1, v2), pasEntre: () => b.whenNumberNotBetween(v1, v2) }[op]();
    }
  } else if (type === "texte") {
    const txt = String(valeurs[0] || "");
    if (!txt) throw new Error("Indique le texte recherché.");
    b = { contient: () => b.whenTextContains(txt), neContientPas: () => b.whenTextDoesNotContain(txt), commence: () => b.whenTextStartsWith(txt), finit: () => b.whenTextEndsWith(txt) }[op]();
  } else if (type === "vide") b = b.whenCellEmpty();
  else b = b.whenCellNotEmpty();
  if (style.bg) b = b.setBackground(style.bg);
  if (style.cl) b = b.setFontColor(style.cl);
  if (style.g) b = b.setBold(true);
  const regle = b.setRanges([range.getRange()]).build();
  t.feuille.addConditionalFormattingRule(regle);
}

export function dialogueGererMfc(t) {
  const liste = el("div", { className: "mfc-liste", id: "mfcListe" });
  const remplir = () => {
    liste.innerHTML = "";
    const regles = t.feuille.getConditionalFormattingRules();
    if (!regles.length) { liste.append(el("p", {}, "Aucune mise en forme conditionnelle sur cette feuille.")); return; }
    regles.forEach((rg) => {
      const m = regleVersInstantane(rg);
      const desc = m ? `${m.plages.join(", ")} : ${decrire(m)}` : "Règle non modifiable ici";
      const sup = el("button", { className: "bouton petit", type: "button" }, "Supprimer");
      sup.addEventListener("click", () => { t.feuille.deleteConditionalFormattingRule(rg.cfId); t.surChangement(); remplir(); });
      liste.append(el("div", { className: "mfc-regle" }, el("span", {}, desc), sup));
    });
  };
  remplir();
  modale("Gérer les mises en forme conditionnelles", liste, () => true, "dialogueGererMfc");
}

function decrire(m) {
  const c = CONDITIONS.find((x) => x[0] === m.op || (m.type === "vide" && x[0] === "vide") || (m.type === "nonvide" && x[0] === "nonvide"));
  return `valeur ${c ? c[1] : m.op} ${(m.valeurs || []).join(" et ")}`.trim();
}

// ---------------------------------------------------------------- lecture / restauration (correction)
const OP_NOMBRE = { greaterThan: "superieur", greaterThanOrEqual: "superieurEgal", lessThan: "inferieur", lessThanOrEqual: "inferieurEgal", equal: "egal", notEqual: "different", between: "entre", notBetween: "pasEntre" };
const OP_TEXTE = { containsText: "contient", notContainsText: "neContientPas", beginsWith: "commence", endsWith: "finit", equal: "egal", notEqual: "different", containsBlanks: "vide", notContainsBlanks: "nonvide" };

function regleVersInstantane(rg) {
  const r = rg.rule || {};
  if (r.type !== "highlightCell") return null;
  const plages = (rg.ranges || []).map((x) => E.refName(x.startRow, x.startColumn) + (x.endRow !== x.startRow || x.endColumn !== x.startColumn ? ":" + E.refName(x.endRow, x.endColumn) : ""));
  const st = r.style || {};
  const style = { bg: couleur(st.bg), cl: couleur(st.cl), g: st.bl === 1 ? 1 : 0 };
  let type, op, valeurs = [];
  if (r.subType === "number") { type = "nombre"; op = OP_NOMBRE[r.operator]; valeurs = Array.isArray(r.value) ? r.value : [r.value]; }
  else if (r.subType === "text") {
    op = OP_TEXTE[r.operator]; type = op === "vide" ? "vide" : op === "nonvide" ? "nonvide" : "texte"; valeurs = [r.value];
  } else return { plages, type: "autre", op: r.subType, valeurs: [], style };
  return { plages, type, op, valeurs, style, cfId: rg.cfId };
}

/** Instantané de la mise en forme de la zone utile de la feuille (envoyé au correcteur). */
export function lireMiseEnForme(t, nbLignes = 40, nbColonnes = 12) {
  const out = { cellules: {}, fusions: [], largeurs: {}, hauteurs: {}, mfc: [] };
  if (t.detruit) return out;
  for (let l = 0; l < nbLignes; l++) for (let c = 0; c < nbColonnes; c++) {
    const range = t.feuille.getRange(l, c);
    const s = styleDe(range);
    const x = {};
    if (s.bl === 1) x.g = 1;
    if (s.it === 1) x.i = 1;
    if (s.ul && s.ul.s) x.s = 1;
    if (s.ht) x.h = { 1: "gauche", 2: "centre", 3: "droite" }[s.ht] || "";
    const bg = couleur(s.bg); if (bg && !COULEURS_PLATEFORME.includes(bg) && bg !== "#FFFFFF") x.bg = bg;
    const cl = couleur(s.cl); if (cl && cl !== "#000000") x.cl = cl;
    if (s.tb === 3) x.ret = 1;
    let fmt = ""; try { fmt = range.getNumberFormat() || ""; } catch (e) { /* ignore */ }
    if (fmt && !/^\[\$-40C\]General$|^General$/i.test(fmt)) x.fmt = fmt;
    if (s.bd) {
      const b = {};
      ["t", "b", "l", "r"].forEach((k) => { const v = s.bd[k]; if (v && v.s) b[k] = [7, 8, 9, 10, 11, 13].includes(v.s) ? 2 : 1; });
      if (Object.keys(b).length) x.b = b;
    }
    if (Object.keys(x).length) out.cellules[E.refName(l, c)] = x;
  }
  try { out.fusions = t.feuille.getMergedRanges().map((r) => r.getA1Notation()); } catch (e) { /* ignore */ }
  for (let c = 0; c < nbColonnes; c++) out.largeurs[E.indexToCol(c)] = Math.round(t.feuille.getColumnWidth(c));
  for (let l = 0; l < nbLignes; l++) { const h = Math.round(t.feuille.getRowHeight(l)); if (h !== 18) out.hauteurs[String(l + 1)] = h; }
  try { out.mfc = t.feuille.getConditionalFormattingRules().map(regleVersInstantane).filter(Boolean); } catch (e) { /* ignore */ }
  out.page = JSON.parse(JSON.stringify(miseEnPage(t)));
  return out;
}

/** Remet une mise en forme enregistrée (brouillon) sur la feuille. */
export function appliquerMiseEnForme(t, m) {
  if (!m || t.detruit) return;
  if (m.page) t.miseEnPage = Object.assign(JSON.parse(JSON.stringify(PAGE_DEFAUT)), m.page);
  Object.entries(m.cellules || {}).forEach(([ref, x]) => {
    const r = t.feuille.getRange(ref);
    if (x.g) r.setFontWeight("bold");
    if (x.i) r.setFontStyle("italic");
    if (x.s) r.setFontLine("underline");
    if (x.h) r.setHorizontalAlignment({ gauche: "left", centre: "center", droite: "right" }[x.h]);
    if (x.bg) r.setBackgroundColor(x.bg);
    if (x.cl) r.setFontColor(x.cl);
    if (x.ret) r.setWrap(true);
    if (x.fmt) r.setNumberFormat(x.fmt);
    if (x.b) Object.entries(x.b).forEach(([k, v]) => r.setBorder({ t: "top", b: "bottom", l: "left", r: "right" }[k], v === 2 ? 8 : 1, "#000000"));
  });
  (m.fusions || []).forEach((p) => { try { t.feuille.getRange(p).merge(); } catch (e) { /* ignore */ } });
  Object.entries(m.largeurs || {}).forEach(([col, w]) => t.feuille.setColumnWidth(E.parseRef(col + "1").col, w));
  Object.entries(m.hauteurs || {}).forEach(([l, h]) => t.feuille.setRowHeight(Number(l) - 1, h));
  (m.mfc || []).forEach((x) => {
    if (!x.type || x.type === "autre") return;
    try { ajouterMfc(t, x.plages[0], x.type === "vide" ? "vide" : x.type === "nonvide" ? "nonvide" : x.op, x.valeurs.map(String), x.style); } catch (e) { /* ignore */ }
  });
}

// ---------------------------------------------------------------------------- styles de cellule (menu Styles)
const STYLES_CELLULE = {
  "Par défaut": { reset: true },
  "En-tête": { g: true, fs: 12 },
  "En-tête 1": { g: true, fs: 18 },
  "En-tête 2": { g: true, i: true, fs: 14 },
  ...STYLES_CALC,
};
export const NOMS_STYLES = Object.keys(STYLES_CELLULE);

export function appliquerStyleCellule(t, nom) {
  const st = STYLES_CELLULE[nom];
  if (!st) return;
  const r = plageActive(t);
  if (st.reset || nom !== "Accent") {
    r.setFontWeight("normal"); r.setFontStyle("normal"); r.setFontSize(10); r.setFontColor("#000000"); r.setBackgroundColor("#FFFFFF");
  }
  if (st.g) r.setFontWeight("bold");
  if (st.i) r.setFontStyle("italic");
  if (st.fs) r.setFontSize(st.fs);
  if (st.bg) r.setBackgroundColor(st.bg);
  if (st.cl) r.setFontColor(st.cl);
}

// ---------------------------------------------------------------------------- mise en page (Format › Page…)
export const PAGE_DEFAUT = { orientation: "portrait", marges: { h: 2, b: 2, g: 2, d: 2 }, centrerH: false, centrerV: false, enTete: "", piedPage: "", ajusterLargeur: false, grille: false };

export function miseEnPage(t) { return t.miseEnPage || (t.miseEnPage = JSON.parse(JSON.stringify(PAGE_DEFAUT))); }

export function dialoguePage(t) {
  const p = miseEnPage(t);
  const radio = (val, libelle) => el("label", { className: "choix" }, el("input", { type: "radio", name: "pageOrientation", value: val, checked: p.orientation === val }), " " + libelle);
  const marge = (k, libelle) => el("label", {}, libelle, el("input", { className: "champ", id: "pageMarge" + k.toUpperCase(), value: String(p.marges[k]).replace(".", ",") + " cm", dataset: { marge: k } }));
  const caseA = (id, libelle, val) => el("label", { className: "choix" }, el("input", { type: "checkbox", id, checked: !!val }), " " + libelle);
  const enTete = el("input", { className: "champ", id: "pageEnTete", value: p.enTete, placeholder: "(aucun en-tête)", maxLength: 120 });
  const pied = el("input", { className: "champ", id: "pagePied", value: p.piedPage, placeholder: "(aucun pied de page)", maxLength: 120 });
  const corps = el("div", { className: "grille-formulaire" },
    el("fieldset", {}, el("legend", {}, "Page"), el("div", { className: "choix-ligne" }, radio("portrait", "Portrait"), radio("paysage", "Paysage")),
      caseA("pageCentrerH", "Centrer horizontalement", p.centrerH), caseA("pageCentrerV", "Centrer verticalement", p.centrerV)),
    el("fieldset", {}, el("legend", {}, "Marges"), marge("h", "Haut"), marge("b", "Bas"), marge("g", "Gauche"), marge("d", "Droite")),
    el("fieldset", {}, el("legend", {}, "En-tête et pied de page"), el("label", {}, "En-tête", enTete), el("label", {}, "Pied de page", pied)),
    el("fieldset", {}, el("legend", {}, "Feuille"), caseA("pageAjuster", "Ajuster à la largeur d'une page", p.ajusterLargeur), caseA("pageGrille", "Imprimer la grille", p.grille)));
  modale("Style de page : Par défaut", corps, () => {
    const n = (v) => { const x = Number(String(v).replace(",", ".").replace(/[^0-9.]/g, "")); return Number.isFinite(x) && x >= 0 && x <= 10 ? Math.round(x * 100) / 100 : null; };
    const marges = {};
    for (const inp of corps.querySelectorAll("[data-marge]")) { const v = n(inp.value); if (v === null) { inp.focus(); return false; } marges[inp.dataset.marge] = v; }
    t.miseEnPage = {
      orientation: corps.querySelector("input[name=pageOrientation]:checked").value, marges,
      centrerH: corps.querySelector("#pageCentrerH").checked, centrerV: corps.querySelector("#pageCentrerV").checked,
      enTete: enTete.value.trim(), piedPage: pied.value.trim(),
      ajusterLargeur: corps.querySelector("#pageAjuster").checked, grille: corps.querySelector("#pageGrille").checked,
    };
    t.surChangement();
  }, "dialoguePage");
}

/** Aperçu avant impression : la zone utilisée de la feuille, dans une page A4 à l'échelle, avec en-tête et pied de page. */
const LIGNES_APERCU = 100, COLONNES_APERCU = 26;

export function apercu(t, imprimer = false) {
  const p = miseEnPage(t);
  const m = lireMiseEnForme(t, LIGNES_APERCU, COLONNES_APERCU);
  let derL = 0, derC = 0;
  for (let l = 0; l < LIGNES_APERCU; l++) for (let c = 0; c < COLONNES_APERCU; c++) {
    const v = t.feuille.getRange(l, c).getValue();
    if ((v !== null && v !== undefined && v !== "") || m.cellules[E.refName(l, c)]) { derL = Math.max(derL, l); derC = Math.max(derC, c); }
  }
  const paysage = p.orientation === "paysage";
  const largeurCm = paysage ? 29.7 : 21, hauteurCm = paysage ? 21 : 29.7;
  // Échelle : la page entière tient dans la fenêtre ; police et colonnes réduites dans la même proportion (comme Calc).
  const dispo = Math.min(980, window.innerWidth - 32) - 64;
  const dispoH = window.innerHeight - 190;
  const echelle = Math.max(8, Math.min(30, dispo / largeurCm, dispoH / hauteurCm)); // px par cm dans l'aperçu
  const ratio = echelle / 37.8, taillePolice = 13.3 * ratio;
  const stylePage = (`width:${largeurCm * echelle}px;height:${hauteurCm * echelle}px;padding:${p.marges.h * echelle}px ${p.marges.d * echelle}px ${p.marges.b * echelle}px ${p.marges.g * echelle}px;font-size:${taillePolice}px`);
  const fusionnees = {};
  (m.fusions || []).forEach((a1) => {
    const [d, f] = a1.split(":"); const q1 = E.parseRef(d), q2 = E.parseRef(f || d);
    for (let l = q1.row; l <= q2.row; l++) for (let c = q1.col; c <= q2.col; c++) fusionnees[E.refName(l, c)] = (l === q1.row && c === q1.col) ? { rs: q2.row - q1.row + 1, cs: q2.col - q1.col + 1 } : "cache";
  });
  const pxCm = 37.8;
  const largeurUtile = (largeurCm - p.marges.g - p.marges.d) * echelle;
  let total = 0; for (let c = 0; c <= derC; c++) total += (m.largeurs[E.indexToCol(c)] || 85) * echelle / pxCm;
  const reduction = p.ajusterLargeur && total > largeurUtile ? largeurUtile / total : 1;
  const nouvelleTable = () => {
    const table = el("table", { className: "apercu-table" + (p.grille ? " avec-grille" : ""), style: `transform:scale(${reduction});transform-origin:top left` });
    const colgroup = el("colgroup", {}, ...Array.from({ length: derC + 1 }, (_, c) => el("col", { style: `width:${largeurCol(c)}px` })));
    table.append(colgroup);
    table.style.width = Array.from({ length: derC + 1 }, (_, c) => largeurCol(c)).reduce((a, b) => a + b, 0) + "px";
    return table;
  };
  const bordure = (v) => v === 2 ? "2px solid #000" : v === 1 ? "1px solid #000" : "";
  const largeurCol = (c) => (m.largeurs[E.indexToCol(c)] || 85) * ratio;
  const texteDe = (l, c) => { const cell = t.feuille.getRange(l, c); try { return String(cell.getDisplayValue ? cell.getDisplayValue() : (cell.getValue() ?? "")); } catch (e) { return String(cell.getValue() ?? ""); } };
  const mesure = document.createElement("canvas").getContext("2d");
  // Découpage en pages : autant de lignes que la hauteur utile en contient (avec la réduction « ajuster »).
  const hauteurLigne = (l) => (m.hauteurs && m.hauteurs[l + 1] ? m.hauteurs[l + 1] : 18) * ratio;
  const hauteurUtile = (hauteurCm - p.marges.h - p.marges.b) * echelle - 2 * 1.2 * taillePolice - 0.8 * taillePolice - 4;
  const suite = new Set(); // lignes au milieu d'une fusion verticale : pas de saut de page
  (m.fusions || []).forEach((a1) => { const [d, f] = a1.split(":"); const q1 = E.parseRef(d), q2 = E.parseRef(f || d); for (let l = q1.row + 1; l <= q2.row; l++) suite.add(l); });
  const tables = [];
  let table = null, cumul = Infinity;
  for (let l = 0; l <= derL; l++) {
    const hl = hauteurLigne(l) * reduction;
    if (cumul + hl > hauteurUtile && !suite.has(l)) { table = nouvelleTable(); tables.push(table); cumul = 0; }
    cumul += hl;
    const tr = el("tr", { style: `height:${hauteurLigne(l)}px` });
    for (let c = 0; c <= derC; c++) {
      const ref = E.refName(l, c), fu = fusionnees[ref];
      if (fu === "cache") continue;
      const x = m.cellules[ref] || {};
      const cell = t.feuille.getRange(l, c);
      const txt = texteDe(l, c);
      // Comme dans Calc, un texte trop long déborde sur les cellules vides de droite
      let etendue = 1;
      if (!fu && txt && typeof cell.getValue() !== "number") {
        mesure.font = `${x.g ? "bold " : ""}${taillePolice}px 'Liberation Sans', Arial, sans-serif`;
        let dispoL = largeurCol(c);
        const besoin = mesure.measureText(txt).width + 6 * ratio;
        while (besoin > dispoL && c + etendue <= derC && !texteDe(l, c + etendue) && !m.cellules[E.refName(l, c + etendue)] && !fusionnees[E.refName(l, c + etendue)]) { dispoL += largeurCol(c + etendue); etendue++; }
      }
      const css = [];
      if (x.g) css.push("font-weight:bold"); if (x.i) css.push("font-style:italic"); if (x.s) css.push("text-decoration:underline");
      if (x.bg) css.push("background:" + x.bg); if (x.cl) css.push("color:" + x.cl);
      if (x.h) css.push("text-align:" + { gauche: "left", centre: "center", droite: "right" }[x.h]);
      else if (typeof cell.getValue() === "number") css.push("text-align:right");
      if (x.b) { if (x.b.t) css.push("border-top:" + bordure(x.b.t)); if (x.b.b) css.push("border-bottom:" + bordure(x.b.b)); if (x.b.l) css.push("border-left:" + bordure(x.b.l)); if (x.b.r) css.push("border-right:" + bordure(x.b.r)); }
      const td = el("td", { style: css.join(";") }, String(txt));
      if (fu) { td.rowSpan = fu.rs; td.colSpan = fu.cs; }
      else if (etendue > 1) { td.colSpan = etendue; c += etendue - 1; }
      tr.append(td);
    }
    table.append(tr);
  }
  const nbPages = Math.max(1, tables.length);
  if (!tables.length) tables.push(nouvelleTable());
  const pied = (n) => /^Page \d+$/.test(p.piedPage || "Page 1") ? "Page " + n : p.piedPage;
  const pages = tables.map((tb, n) => {
    const pg = el("div", { className: "apercu-page", style: stylePage });
    if (n === 0) pg.id = "apercuPage";
    pg.append(el("div", { className: "apercu-entete" }, p.enTete), el("div", { className: "apercu-contenu" + (p.centrerH ? " centrer-h" : "") + (p.centrerV ? " centrer-v" : "") }, tb), el("div", { className: "apercu-pied" }, pied(n + 1)));
    return pg;
  });
  const fond = el("div", { className: "modale-fond apercu-fond" });
  const fermer = () => { fond.remove(); document.body.classList.remove("impression-apercu"); };
  fond.append(el("div", { className: "modale dialogue-calc apercu", role: "dialog", "aria-modal": "true", "aria-label": "Aperçu avant impression", id: "dialogueApercu" },
    el("div", { className: "apercu-barre" }, el("strong", {}, "Aperçu"), el("span", { className: "petit" }, `${nbPages} page${nbPages > 1 ? "s" : ""} · A4 ${paysage ? "paysage" : "portrait"}`),
      el("button", { className: "bouton secondaire petit", type: "button", onclick: () => { fermer(); dialoguePage(t); } }, "Format de page…"),
      el("button", { className: "bouton principal petit", type: "button", id: "apercuImprimer", onclick: () => { document.body.classList.add("impression-apercu"); window.print(); setTimeout(() => document.body.classList.remove("impression-apercu"), 500); } }, "Imprimer"),
      el("button", { className: "bouton secondaire petit", type: "button", id: "apercuFermer", onclick: fermer }, "Fermer l'aperçu")),
    el("div", { className: "apercu-zone" }, ...pages)));
  fond.addEventListener("keydown", (e) => { if (e.key === "Escape") fermer(); });
  document.body.append(fond);
  fond.querySelector("#apercuFermer").focus();
  if (imprimer) fond.querySelector("#apercuImprimer").focus();
}

/** Menu flottant posé par le tableur (clic droit) : se ferme au clic ailleurs. */
export function ouvrirFlottant(t, m) {
  fermerFlottant(t);
  t._flottant = m;
  setTimeout(() => { t._fermerFlottant = (e) => { if (!m.contains(e.target)) fermerFlottant(t); }; document.addEventListener("mousedown", t._fermerFlottant); }, 0);
}
