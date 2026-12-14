// clavier-virtuel.js — Clavier AZERTY belge dessiné (module « Utiliser le clavier »).
// Les touches sont identifiées par leur code physique (KeyboardEvent.code : « KeyQ » est la touche marquée A en AZERTY),
// ce qui marche quelle que soit la disposition réglée sur le PC. Libellés : disposition belge (touche à gauche de
// Retour arrière = - et _, le 5 donne « ( », le point demande Maj).
//   const c = new ClavierVirtuel(hote, { pave: true, doigts: false, onTouche: (code) => … });
//   c.allumer(["KeyF", "KeyJ"], "repere") ; c.eteindre() ; c.zones(true) ; c.choisir(code)
import { el } from "../../../noyau/js/outils.js";

// [code, libellé principal (minuscule ou nom), Maj, AltGr, largeur (unités), zone]
// zones : alpha (lettres et signes), chiffres, fonction, modif (touches de contrôle), nav (déplacement), pave (pavé numérique), espace
const RANGEES = [
  [["Escape", "Échap", "", "", 1, "fonction"], ["_", "", "", "", 1], ["F1", "F1", "", "", 1, "fonction"], ["F2", "F2", "", "", 1, "fonction"], ["F3", "F3", "", "", 1, "fonction"], ["F4", "F4", "", "", 1, "fonction"], ["_", "", "", "", 0.5],
    ["F5", "F5", "", "", 1, "fonction"], ["F6", "F6", "", "", 1, "fonction"], ["F7", "F7", "", "", 1, "fonction"], ["F8", "F8", "", "", 1, "fonction"], ["_", "", "", "", 0.5],
    ["F9", "F9", "", "", 1, "fonction"], ["F10", "F10", "", "", 1, "fonction"], ["F11", "F11", "", "", 1, "fonction"], ["F12", "F12", "", "", 1, "fonction"]],
  [["Backquote", "²", "³", "", 1, "alpha"], ["Digit1", "&", "1", "|", 1, "chiffres"], ["Digit2", "é", "2", "@", 1, "chiffres"], ["Digit3", "\"", "3", "#", 1, "chiffres"], ["Digit4", "'", "4", "", 1, "chiffres"],
    ["Digit5", "(", "5", "", 1, "chiffres"], ["Digit6", "§", "6", "^", 1, "chiffres"], ["Digit7", "è", "7", "", 1, "chiffres"], ["Digit8", "!", "8", "", 1, "chiffres"], ["Digit9", "ç", "9", "{", 1, "chiffres"],
    ["Digit0", "à", "0", "}", 1, "chiffres"], ["Minus", ")", "°", "", 1, "alpha"], ["Equal", "-", "_", "", 1, "alpha"], ["Backspace", "⟵", "", "", 2, "modif"]],
  [["Tab", "Tab ⇥", "", "", 1.5, "modif"], ["KeyQ", "a", "A", "", 1, "alpha"], ["KeyW", "z", "Z", "", 1, "alpha"], ["KeyE", "e", "E", "€", 1, "alpha"], ["KeyR", "r", "R", "", 1, "alpha"], ["KeyT", "t", "T", "", 1, "alpha"],
    ["KeyY", "y", "Y", "", 1, "alpha"], ["KeyU", "u", "U", "", 1, "alpha"], ["KeyI", "i", "I", "", 1, "alpha"], ["KeyO", "o", "O", "", 1, "alpha"], ["KeyP", "p", "P", "", 1, "alpha"],
    ["BracketLeft", "^", "¨", "[", 1, "alpha"], ["BracketRight", "$", "*", "]", 1, "alpha"], ["Enter", "Entrée ↵", "", "", 1.5, "modif"]],
  [["CapsLock", "Verr. Maj ⇩", "", "", 1.75, "modif"], ["KeyA", "q", "Q", "", 1, "alpha"], ["KeyS", "s", "S", "", 1, "alpha"], ["KeyD", "d", "D", "", 1, "alpha"], ["KeyF", "f", "F", "", 1, "alpha"],
    ["KeyG", "g", "G", "", 1, "alpha"], ["KeyH", "h", "H", "", 1, "alpha"], ["KeyJ", "j", "J", "", 1, "alpha"], ["KeyK", "k", "K", "", 1, "alpha"], ["KeyL", "l", "L", "", 1, "alpha"],
    ["Semicolon", "m", "M", "", 1, "alpha"], ["Quote", "ù", "%", "´", 1, "alpha"], ["Backslash", "µ", "£", "`", 1, "alpha"], ["Enter", "", "", "", 1.25, "modif"]],
  [["ShiftLeft", "⇧ Maj", "", "", 1.25, "modif"], ["IntlBackslash", "<", ">", "\\", 1, "alpha"], ["KeyZ", "w", "W", "", 1, "alpha"], ["KeyX", "x", "X", "", 1, "alpha"], ["KeyC", "c", "C", "", 1, "alpha"],
    ["KeyV", "v", "V", "", 1, "alpha"], ["KeyB", "b", "B", "", 1, "alpha"], ["KeyN", "n", "N", "", 1, "alpha"], ["KeyM", ",", "?", "", 1, "alpha"], ["Comma", ";", ".", "", 1, "alpha"],
    ["Period", ":", "/", "", 1, "alpha"], ["Slash", "=", "+", "~", 1, "alpha"], ["ShiftRight", "⇧ Maj", "", "", 2.75, "modif"]],
  [["ControlLeft", "Ctrl", "", "", 1.5, "modif"], ["MetaLeft", "⊞", "", "", 1.25, "modif"], ["AltLeft", "Alt", "", "", 1.25, "modif"], ["Space", "", "", "", 7, "espace"],
    ["AltRight", "Alt Gr", "", "", 1.25, "modif"], ["ContextMenu", "☰", "", "", 1.25, "modif"], ["ControlRight", "Ctrl", "", "", 1.5, "modif"]],
];
// Bloc de déplacement (3 colonnes) et pavé numérique (4 colonnes) : [code, libellé, largeur, hauteur, zone]
const NAV = [
  [["PrintScreen", "Impr", 1, 1, "fonction"], ["ScrollLock", "Défil", 1, 1, "fonction"], ["Pause", "Pause", 1, 1, "fonction"]],
  [["Insert", "Inser", 1, 1, "nav"], ["Home", "Début", 1, 1, "nav"], ["PageUp", "Pg ⇞", 1, 1, "nav"]],
  [["Delete", "Suppr", 1, 1, "nav"], ["End", "Fin", 1, 1, "nav"], ["PageDown", "Pg ⇟", 1, 1, "nav"]],
  [],
  [["_", "", 1], ["ArrowUp", "↑", 1, 1, "nav"], ["_", "", 1]],
  [["ArrowLeft", "←", 1, 1, "nav"], ["ArrowDown", "↓", 1, 1, "nav"], ["ArrowRight", "→", 1, 1, "nav"]],
];
const PAVE = [
  [],
  [["NumLock", "Verr Num", 1, 1], ["NumpadDivide", "/", 1, 1], ["NumpadMultiply", "*", 1, 1], ["NumpadSubtract", "-", 1, 1]],
  [["Numpad7", "7", 1, 1], ["Numpad8", "8", 1, 1], ["Numpad9", "9", 1, 1], ["NumpadAdd", "+", 1, 2]],
  [["Numpad4", "4", 1, 1], ["Numpad5", "5", 1, 1], ["Numpad6", "6", 1, 1]],
  [["Numpad1", "1", 1, 1], ["Numpad2", "2", 1, 1], ["Numpad3", "3", 1, 1], ["NumpadEnter", "Entrée", 1, 2]],
  [["Numpad0", "0", 2, 1], ["NumpadDecimal", ".", 1, 1]],
];

/** Nom lisible d'une touche (pour les messages) */
export const NOMS = {
  Escape: "Échap", Backspace: "Retour arrière", Tab: "Tab", Enter: "Entrée", CapsLock: "Verr. Maj", ShiftLeft: "Maj (gauche)", ShiftRight: "Maj (droite)",
  ControlLeft: "Ctrl (gauche)", ControlRight: "Ctrl (droite)", MetaLeft: "touche Système (le logo)", AltLeft: "Alt", AltRight: "Alt Gr", ContextMenu: "Menu contextuel",
  Space: "Espace", Insert: "Inser", Home: "Début", PageUp: "Page précédente", Delete: "Suppr", End: "Fin", PageDown: "Page suivante",
  ArrowUp: "flèche haut", ArrowDown: "flèche bas", ArrowLeft: "flèche gauche", ArrowRight: "flèche droite", NumLock: "Verr. Num", PrintScreen: "Impr. écran",
  NumpadEnter: "Entrée (pavé numérique)", ScrollLock: "Arrêt défil", Pause: "Pause",
};

// Doigts : 1 auriculaire gauche … 4 index gauche, 5 pouces, 6 index droit … 9 auriculaire droit
const DOIGTS = {};
[["Backquote Digit1 Tab KeyQ CapsLock KeyA ShiftLeft IntlBackslash KeyZ ControlLeft", 1], ["Digit2 KeyW KeyS KeyX", 2], ["Digit3 KeyE KeyD KeyC", 3],
  ["Digit4 Digit5 KeyR KeyT KeyF KeyG KeyV KeyB", 4], ["Space AltLeft AltRight MetaLeft", 5], ["Digit6 Digit7 KeyY KeyU KeyH KeyJ KeyN KeyM", 6],
  ["Digit8 KeyI KeyK Comma", 7], ["Digit9 KeyO KeyL Period", 8], ["Digit0 Minus Equal Backspace KeyP BracketLeft BracketRight Enter Semicolon Quote Backslash Slash ShiftRight ControlRight ContextMenu", 9]]
  .forEach(([codes, d]) => codes.split(" ").forEach((c) => { DOIGTS[c] = d; }));
export const NOMS_DOIGTS = { 1: "auriculaire gauche", 2: "annulaire gauche", 3: "majeur gauche", 4: "index gauche", 5: "pouce", 6: "index droit", 7: "majeur droit", 8: "annulaire droit", 9: "auriculaire droit" };
export const doigtDe = (code) => DOIGTS[code] || 0;
export const RANGEE_DE_REPOS = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "KeyL", "Semicolon"];

// Caractère → touches à enfoncer (pour guider la frappe). Touches mortes : ^ et ¨ puis la voyelle.
const TOUCHES_CAR = {};
RANGEES.flat().forEach(([code, bas, maj, altgr, , zone]) => {
  if (!zone || zone === "modif" || zone === "fonction") return;
  const main = (DOIGTS[code] || 5) < 5 ? "gauche" : "droite";
  const majOpposee = main === "gauche" ? "ShiftRight" : "ShiftLeft";
  if (bas && bas.length === 1 && !TOUCHES_CAR[bas] && code !== "BracketLeft") TOUCHES_CAR[bas] = [[code]];
  if (maj && maj.length === 1 && !TOUCHES_CAR[maj]) TOUCHES_CAR[maj] = [[majOpposee, code]];
  if (altgr && !TOUCHES_CAR[altgr]) TOUCHES_CAR[altgr] = [["AltRight", code]];
});
TOUCHES_CAR[" "] = [["Space"]];
TOUCHES_CAR["\n"] = [["Enter"]];
TOUCHES_CAR["^"] = [["BracketLeft"], ["Space"]];
const VOY = { a: "KeyQ", e: "KeyE", i: "KeyI", o: "KeyO", u: "KeyU" };
Object.entries({ â: "a", ê: "e", î: "i", ô: "o", û: "u" }).forEach(([c, v]) => { TOUCHES_CAR[c] = [["BracketLeft"], [VOY[v]]]; });
Object.entries({ ä: "a", ë: "e", ï: "i", ö: "o", ü: "u" }).forEach(([c, v]) => { TOUCHES_CAR[c] = [["ShiftRight", "BracketLeft"], [VOY[v]]]; });
TOUCHES_CAR["’"] = TOUCHES_CAR["'"];
/** Suite de combinaisons à faire pour obtenir un caractère (null si inconnu). */
export const touchesPour = (car) => TOUCHES_CAR[car] || null;

export class ClavierVirtuel {
  constructor(hote, { pave = true, nav = true, fonctions = true, doigts = false, onTouche = null, etiquette = "Clavier AZERTY belge" } = {}) {
    this.hote = hote;
    this.onTouche = onTouche;
    this.touches = new Map(); // code → [éléments]
    this.verrou = false;
    const bloc = (rangees, principal) => el("div", { className: "cv-bloc" + (principal ? " cv-principal" : "") }, ...rangees.map((r) => el("div", { className: "cv-rangee" }, ...r.map((k) => this.creerTouche(k, principal)))));
    const principal = bloc(fonctions ? RANGEES : RANGEES.slice(1), true);
    const autres = [];
    if (nav) autres.push(bloc((fonctions ? NAV : NAV.slice(1)).map((r) => r.map(([c, l, w, h, z]) => [c, l, "", "", w, z || "nav", h])), false));
    if (pave) autres.push(el("div", { className: "cv-bloc cv-pave" }, ...this.paveGrille(fonctions)));
    this.noeud = el("div", { className: "clavier-virtuel" + (doigts ? " cv-doigts" : ""), role: "group", "aria-label": etiquette }, principal, ...autres);
    hote.append(this.noeud);
  }

  creerTouche([code, bas, maj, altgr, largeur = 1, zone = "", hauteur = 1], principal) {
    if (code === "_") return el("span", { className: "cv-vide", style: `--l:${largeur}` });
    const etiquettes = [];
    const lettre = /^Key[A-Z]$/.test(code) || code === "Semicolon";
    if (lettre) { // une lettre : seulement la majuscule gravée, comme sur un vrai clavier (et le symbole Alt Gr éventuel)
      etiquettes.push(el("span", { className: "cv-lettre" }, maj), altgr ? el("span", { className: "cv-altgr" }, altgr) : null);
    } else if (maj || altgr) {
      etiquettes.push(el("span", { className: "cv-maj" }, maj || ""), el("span", { className: "cv-bas" }, bas), altgr ? el("span", { className: "cv-altgr" }, altgr) : null);
    } else etiquettes.push(el("span", { className: "cv-nom" }, bas));
    const b = el("button", { type: "button", className: `cv-touche cv-z-${zone || "pave"}` + (maj || altgr ? (/^Key[A-Z]$/.test(code) || code === "Semicolon" ? " cv-a-lettre" : " cv-signe") : "") + (code === "KeyF" || code === "KeyJ" || code === "Numpad5" ? " cv-ergot" : ""),
      style: `--l:${largeur};--h:${hauteur}`, dataset: { code, doigt: String(DOIGTS[code] || 0) }, title: NOMS[code] || (bas && bas.length === 1 ? `Touche ${bas.toUpperCase()}` : bas), "aria-label": NOMS[code] || (/^Key[A-Z]$/.test(code) || code === "Semicolon" ? `Touche ${maj}` : maj ? `Touche ${bas} et ${maj}` : bas) || code }, ...etiquettes);
    b.addEventListener("click", () => { if (!this.verrou && this.onTouche) this.onTouche(code, b); });
    if (!this.touches.has(code)) this.touches.set(code, []);
    this.touches.get(code).push(b);
    return b;
  }

  paveGrille(fonctions) {
    // Pavé numérique en grille 4 colonnes (le + et l'Entrée prennent deux rangées)
    const grille = el("div", { className: "cv-pave-grille" });
    let ligne = 0;
    (fonctions ? PAVE : PAVE.slice(1)).forEach((r) => {
      ligne++;
      if (!r.length) { grille.append(el("span", { className: "cv-vide", style: `grid-row:${ligne};grid-column:1 / span 4` })); return; }
      let col = 1;
      r.forEach(([code, lib, w, h]) => {
        if (code === "Numpad1" || code === "Numpad4" || code === "Numpad0") col = 1;
        const b = this.creerTouche([code, lib, "", "", 1, "pave", 1]);
        b.style.gridColumn = `${col} / span ${w}`;
        b.style.gridRow = `${ligne} / span ${h}`;
        grille.append(b);
        col += w;
      });
    });
    return [grille];
  }

  elements(codes) { return [].concat(codes || []).flatMap((c) => this.touches.get(c) || []); }
  allumer(codes, classe = "cv-allume") { this.elements(codes).forEach((b) => b.classList.add(classe)); }
  eteindre(classe = null) {
    const classes = classe ? [classe] : ["cv-allume", "cv-appui", "cv-choisi", "cv-faux", "cv-repere", "cv-suivante"];
    this.noeud.querySelectorAll(".cv-touche").forEach((b) => b.classList.remove(...classes));
  }
  appuyer(codes, ms = 180) { const els = this.elements(codes); els.forEach((b) => b.classList.add("cv-appui")); setTimeout(() => els.forEach((b) => b.classList.remove("cv-appui")), ms); }
  zones(oui) { this.noeud.classList.toggle("cv-zones", !!oui); }
  doigts(oui) { this.noeud.classList.toggle("cv-doigts", !!oui); }
  choisir(code) { this.eteindre("cv-choisi"); if (code) this.allumer(code, "cv-choisi"); }
  verrouiller(oui) { this.verrou = !!oui; this.noeud.classList.toggle("cv-verrou", !!oui); }
  detruire() { this.noeud.remove(); }
}
