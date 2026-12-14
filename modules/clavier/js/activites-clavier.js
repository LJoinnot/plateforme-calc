// activites-clavier.js — Activités du module « Utiliser le clavier » (rendu dans le navigateur) :
//   frappe    : recopier un texte modèle (précision, vitesse, touche suivante et doigt montrés sur le clavier) ;
//   raccourci : faire une combinaison de touches (vrai clavier ou clic sur le clavier dessiné) ;
//   touche    : montrer une touche en cliquant dessus sur le clavier dessiné.
// Même interface que les autres activités (activites.js) : { noeud, valeur(), restaurer(v), verrouiller(oui), detruire() }.
import { el } from "../../../noyau/js/outils.js";
import { ClavierVirtuel, touchesPour, doigtDe, NOMS_DOIGTS, NOMS } from "./clavier-virtuel.js";

const nombreFr = (x) => String(x).replace(".", ",");
const propre = (s) => String(s || "").replace(/\r\n?/g, "\n").replace(/[’]/g, "'");

// ------------------------------------------------------------------------------------------------------- Frappe
export function frappe(t, opts) {
  const modele = propre(t.modele);
  let debut = 0, duree = 0, minuteur = null;
  const lettres = [...modele].map((c) => el("span", { className: "fr-car" + (c === "\n" ? " fr-saut" : "") }, c === "\n" ? "↵\n" : c));
  const texteModele = el("div", { className: "fr-modele", "aria-label": "Texte à recopier" }, ...lettres);
  const zone = el("textarea", { className: "fr-saisie", rows: Math.min(6, Math.max(2, modele.split("\n").length + 1)), spellcheck: false, autocomplete: "off", autocorrect: "off", autocapitalize: "off", "aria-label": "Tape ici le texte" });
  zone.setAttribute("lang", "fr-BE");
  const stats = el("div", { className: "fr-stats", "aria-live": "polite" });
  const aide = el("p", { className: "fr-doigt petit" });
  const hoteClavier = el("div", { className: "fr-clavier" });
  const clavier = t.clavier === false ? null : new ClavierVirtuel(hoteClavier, { pave: false, nav: false, fonctions: false, doigts: true, etiquette: "Clavier : la touche suivante s'allume" });
  const bloquer = (e) => { e.preventDefault(); aide.textContent = "Ici, on tape : copier-coller n'est pas permis."; };
  zone.addEventListener("paste", bloquer);
  zone.addEventListener("drop", bloquer);
  zone.addEventListener("keydown", (e) => { if (clavier) clavier.appuyer(e.code); });

  function maj() {
    const tape = propre(zone.value);
    let justes = 0;
    lettres.forEach((s, i) => {
      s.classList.remove("fr-ok", "fr-faux", "fr-courant");
      if (i < tape.length) { const ok = tape[i] === modele[i]; s.classList.add(ok ? "fr-ok" : "fr-faux"); if (ok) justes++; }
      else if (i === tape.length) s.classList.add("fr-courant");
    });
    const precision = tape.length ? Math.round((justes / Math.max(tape.length, 1)) * 1000) / 10 : 100;
    const secondes = duree || (debut ? (Date.now() - debut) / 1000 : 0);
    const vitesse = secondes > 2 ? Math.round((tape.length / 5) / (secondes / 60)) : 0;
    stats.replaceChildren(
      el("span", {}, "Progression : ", el("strong", {}, `${Math.min(tape.length, modele.length)} / ${modele.length}`)),
      el("span", {}, "Justesse : ", el("strong", {}, `${nombreFr(precision)} %`)),
      el("span", {}, "Vitesse : ", el("strong", {}, `${vitesse} mots/min`)),
      el("span", {}, "Temps : ", el("strong", {}, `${Math.floor(secondes / 60)} min ${String(Math.floor(secondes % 60)).padStart(2, "0")} s`)));
    if (clavier) {
      clavier.eteindre("cv-suivante");
      const suivant = modele[tape.length];
      const etapes = suivant !== undefined ? touchesPour(suivant) : null;
      if (etapes) {
        clavier.allumer(etapes[0], "cv-suivante");
        const principale = etapes[0][etapes[0].length - 1];
        const d = doigtDe(principale);
        aide.textContent = (suivant === " " ? "Espace" : suivant === "\n" ? "Entrée" : `« ${suivant} »`) + (d ? ` : ${NOMS_DOIGTS[d]}` : "") +
          (etapes[0].length > 1 ? ` (avec ${NOMS[etapes[0][0]] || etapes[0][0]})` : "") + (etapes.length > 1 ? ", puis la lettre (touche morte)" : "") + ".";
      } else aide.textContent = suivant === undefined ? "✔ Texte terminé : vérifie puis clique sur « Vérifier »." : "";
    }
  }
  zone.addEventListener("input", () => {
    if (!debut) { debut = Date.now() - duree * 1000; duree = 0; clearInterval(minuteur); minuteur = setInterval(maj, 1000); }
    if (propre(zone.value).length >= modele.length) { duree = (Date.now() - debut) / 1000; clearInterval(minuteur); }
    maj(); opts.onChange();
  });
  maj();
  const api = {
    noeud: el("div", { className: "activite-frappe" }, texteModele, zone, stats, aide, hoteClavier),
    valeur: () => ({ texte: zone.value, duree: Math.round((duree || (debut ? (Date.now() - debut) / 1000 : 0)) * 10) / 10 }),
    restaurer: (v) => { if (v && typeof v === "object") { zone.value = String(v.texte || ""); duree = Number(v.duree) || 0; debut = 0; maj(); } },
    verrouiller: (oui) => { zone.disabled = oui; if (oui) clearInterval(minuteur); },
    reinitialiser: () => { zone.value = ""; duree = 0; debut = 0; clearInterval(minuteur); maj(); },
    detruire: () => clearInterval(minuteur),
  };
  return api;
}

// ---------------------------------------------------------------------------------------------------- Raccourci
const NOM_CLE = { Control: "Ctrl", Shift: "Maj", Alt: "Alt", AltGraph: "AltGr", Meta: "Système", OS: "Système", Enter: "Entrée", Escape: "Échap", Delete: "Suppr", Backspace: "Retour arrière",
  " ": "Espace", Tab: "Tab", Home: "Début", End: "Fin", ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", PageUp: "Page précédente", PageDown: "Page suivante", Insert: "Inser" };
const MODIFS_CODE = { ControlLeft: "Ctrl", ControlRight: "Ctrl", ShiftLeft: "Maj", ShiftRight: "Maj", AltLeft: "Alt", AltRight: "AltGr", MetaLeft: "Système", MetaRight: "Système" };
const LIB_CODE = { Space: "Espace", Enter: "Entrée", Escape: "Échap", Delete: "Suppr", Backspace: "Retour arrière", Tab: "Tab", Home: "Début", End: "Fin", ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", PrintScreen: "Impr écran", Insert: "Inser", PageUp: "Page précédente", PageDown: "Page suivante", NumpadEnter: "Entrée" };
const ORDRE = ["Ctrl", "Alt", "AltGr", "Maj", "Système"];
const combiner = (mods, cle) => [...new Set(mods)].sort((a, b) => ORDRE.indexOf(a) - ORDRE.indexOf(b)).concat(cle ? [cle] : []).join("+");

export function raccourci(t, opts) {
  let valeur = "";
  let mods = [];
  const affiche = el("output", { className: "rc-combinaison" });
  const capture = el("div", { className: "rc-capture", tabIndex: 0, role: "button", "aria-label": "Clique ici puis appuie sur la combinaison de touches" }, "⌨️ Clique ici, puis fais la combinaison sur ton clavier");
  const effacer = el("button", { type: "button", className: "bouton secondaire bouton-petit" }, "Effacer");
  const hote = el("div", { className: "rc-clavier" });
  const clavier = new ClavierVirtuel(hote, { pave: false, nav: true, fonctions: true, etiquette: "Clavier : clique sur les touches de la combinaison" });
  function dessiner() {
    affiche.textContent = valeur ? valeur.split("+").join(" + ") : mods.length ? combiner(mods, "…").split("+").join(" + ") : "aucune";
    clavier.eteindre("cv-choisi");
    Object.entries(MODIFS_CODE).forEach(([code, m]) => { if (mods.includes(m)) clavier.allumer(code, "cv-choisi"); });
  }
  capture.addEventListener("keydown", (e) => {
    if (api.verrou) return;
    if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey && !t.tabulation) return; // laisser sortir du champ au clavier
    e.preventDefault(); e.stopPropagation();
    const m = [];
    if (e.ctrlKey && e.key !== "AltGraph" && !(e.getModifierState && e.getModifierState("AltGraph"))) m.push("Ctrl");
    if (e.getModifierState && e.getModifierState("AltGraph")) m.push("AltGr"); else if (e.altKey) m.push("Alt");
    if (e.shiftKey) m.push("Maj");
    if (e.metaKey) m.push("Système");
    clavier.appuyer(e.code);
    if (MODIFS_CODE[e.code] || ["Control", "Shift", "Alt", "AltGraph", "Meta", "OS"].includes(e.key)) { mods = m; valeur = ""; dessiner(); return; }
    let cle = LIB_CODE[e.code] || NOM_CLE[e.key] || (/^F\d+$/.test(e.key) ? e.key : e.key.length === 1 ? e.key.toUpperCase() : e.key);
    if (/^Key[A-Z]$/.test(e.code) && e.key.length !== 1) cle = e.code.slice(3); // touche morte ou Ctrl+lettre sans caractère
    valeur = combiner(m, cle); mods = []; dessiner(); opts.onChange();
  });
  capture.addEventListener("keyup", (e) => { if (!valeur && MODIFS_CODE[e.code]) { mods = []; dessiner(); } });
  clavier.onTouche = (code, b) => {
    if (MODIFS_CODE[code]) { const m = MODIFS_CODE[code]; mods = mods.includes(m) ? mods.filter((x) => x !== m) : mods.concat(m); valeur = ""; dessiner(); return; }
    let cle = LIB_CODE[code] || NOMS[code] || (b.querySelector(".cv-lettre") || b.querySelector(".cv-bas") || b.querySelector(".cv-nom") || b).textContent.trim();
    if (/^Key/.test(code)) cle = cle.toUpperCase();
    if (/^Digit/.test(code)) cle = b.querySelector(".cv-maj").textContent;
    valeur = combiner(mods, cle); mods = []; dessiner(); opts.onChange();
  };
  effacer.addEventListener("click", () => { if (api.verrou) return; valeur = ""; mods = []; dessiner(); opts.onChange(); });
  dessiner();
  const api = {
    noeud: el("div", { className: "activite-raccourci" }, capture, el("p", { className: "rc-ligne" }, "Ta combinaison : ", affiche, " ", effacer),
      el("p", { className: "petit aide-activite" }, "Certaines combinaisons sont gardées par le système (elles changent de fenêtre ou ferment l'onglet) : pour celles-là, clique sur les touches du clavier dessiné (d'abord Ctrl, Alt ou Maj, puis la touche)."), hote),
    verrou: false,
    valeur: () => valeur,
    restaurer: (v) => { if (typeof v === "string") { valeur = v; mods = []; dessiner(); } },
    verrouiller: (oui) => { api.verrou = oui; clavier.verrouiller(oui); capture.tabIndex = oui ? -1 : 0; },
  };
  return api;
}

// ------------------------------------------------------------------------------------------------------- Touche
export function touche(t, opts) {
  let choix = "";
  const hote = el("div", { className: "tc-clavier" });
  const affiche = el("output", { className: "rc-combinaison" }, "aucune");
  const clavier = new ClavierVirtuel(hote, { pave: t.pave !== false, nav: t.nav !== false, fonctions: true, etiquette: "Clavier : clique sur la bonne touche" });
  if (t.zones) clavier.zones(true);
  const dessiner = () => {
    clavier.choisir(choix);
    const b = choix && clavier.elements(choix)[0];
    affiche.textContent = !choix ? "aucune" : NOMS[choix] || (b ? b.getAttribute("aria-label") : choix);
  };
  clavier.onTouche = (code) => { choix = code; dessiner(); opts.onChange(); };
  const api = {
    noeud: el("div", { className: "activite-touche" }, el("p", { className: "rc-ligne" }, "Touche choisie : ", affiche), hote),
    valeur: () => choix,
    restaurer: (v) => { if (typeof v === "string") { choix = v; dessiner(); } },
    verrouiller: (oui) => clavier.verrouiller(oui),
  };
  return api;
}
