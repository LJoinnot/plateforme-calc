// astrodiapo.js — « AstroDiapo », le logiciel de présentation du module Présentations.
// Interface d'un vrai logiciel de présentation : barre de titre, ruban à onglets (Fichier, Accueil, Insertion, Création,
// Transitions, Animations, Diaporama), volet des miniatures (glisser pour réordonner, clic droit), diapositive 16:9 avec
// espaces réservés, zones de texte, formes et images déplaçables et redimensionnables, volet des notes, barre d'état
// (diapositive n sur N, Normal / Trieuse / Diaporama). Mode diaporama plein écran : transitions, animations au clic,
// avec ou après la précédente, avance automatique, diapositives masquées sautées.
//   const p = new AstroDiapo(hote, { depart: plan, nom: "Exposé", onChange });
//   p.modele() → modèle de la présentation (corrigé par TheorieEngine.verifierDiaporama) ; p.restaurer(modele)
// Aucun nom réel de logiciel, de thème ni de police n'est affiché (règle de la plateforme).
import { el } from "../../../noyau/js/outils.js";
import { POLICES, COULEURS, nomCouleur, IMAGES } from "../../traitement-texte/js/astrotexte.js";

// Dimensions de référence d'une diapositive 16:9 (px CSS) : 1 pt = 4/3 px à cette taille
const L = 960, H = 540;
const TAILLES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 54, 60, 72, 88];
// Thèmes (noms inventés) : fond, couleur des titres et du texte, accent (formes), polices
export const THEMES = {
  neutre: { nom: "Neutre", fond: "#ffffff", titre: "#1f2937", texte: "#374151", accent: "#2563eb", policeTitre: "Moderne", police: "Moderne" },
  orbite: { nom: "Orbite", fond: "#0f172a", titre: "#fbbf24", texte: "#e2e8f0", accent: "#0ea5e9", policeTitre: "Helvète", police: "Helvète" },
  lagon: { nom: "Lagon", fond: "#e0f2fe", titre: "#075985", texte: "#0c4a6e", accent: "#0284c7", policeTitre: "Helvète", police: "Moderne" },
  canopee: { nom: "Canopée", fond: "#ecfdf5", titre: "#065f46", texte: "#064e3b", accent: "#059669", policeTitre: "Garamonde", police: "Moderne" },
  aurore: { nom: "Aurore", fond: "#fff7ed", titre: "#9a3412", texte: "#431407", accent: "#ea580c", policeTitre: "Romaine", police: "Garamonde" },
  ardoise: { nom: "Ardoise", fond: "#1e293b", titre: "#ffffff", texte: "#e5e7eb", accent: "#f59e0b", policeTitre: "Ronde", police: "Helvète" },
};
// Dispositions : espaces réservés (positions en % de la diapositive)
export const DISPOSITIONS = {
  "titre": { nom: "Diapositive de titre", zones: [["titre", 8, 26, 84, 24], ["soustitre", 14, 54, 72, 16]] },
  "titre-contenu": { nom: "Titre et contenu", zones: [["titre", 5, 5, 90, 16], ["contenu", 5, 24, 90, 68]] },
  "deux-contenus": { nom: "Deux contenus", zones: [["titre", 5, 5, 90, 16], ["contenu", 5, 24, 43.5, 68], ["contenu", 51.5, 24, 43.5, 68]] },
  "titre-seul": { nom: "Titre seul", zones: [["titre", 5, 5, 90, 16]] },
  "section": { nom: "En-tête de section", zones: [["titre", 8, 34, 84, 22], ["soustitre", 8, 58, 84, 14]] },
  "vide": { nom: "Vide", zones: [] },
};
const INVITES = { titre: "Cliquez pour ajouter un titre", soustitre: "Cliquez pour ajouter un sous-titre", contenu: "Cliquez pour ajouter du texte" };
export const TRANSITIONS = [["aucune", "Aucune", "⃠"], ["fondu", "Fondu", "◐"], ["balayer", "Balayer", "▤"], ["pousser", "Pousser", "⇥"], ["zoom", "Zoom", "⊕"]];
export const EFFETS = [["apparaitre", "Apparaître", "✦"], ["fondu", "Fondu", "◐"], ["entree", "Entrée", "⇡"], ["zoom", "Zoom", "⊕"]];
const DECLENCHEURS = [["clic", "Au clic"], ["avec", "Avec la précédente"], ["apres", "Après la précédente"]];
export const FORMES = [["rect", "Rectangle"], ["arrondi", "Rectangle arrondi"], ["ellipse", "Ellipse"], ["triangle", "Triangle"], ["fleche", "Flèche"], ["etoile", "Étoile"], ["bulle", "Bulle"]];
const CHEMINS_FORMES = {
  rect: "M0 0H100V100H0Z", arrondi: "M12 0H88Q100 0 100 12V88Q100 100 88 100H12Q0 100 0 88V12Q0 0 12 0Z",
  ellipse: "M50 0A50 50 0 1 1 49.9 0Z", triangle: "M50 0L100 100H0Z", fleche: "M0 30H60V5L100 50L60 95V70H0Z",
  etoile: "M50 0L61 35H98L68 57L79 92L50 70L21 92L32 57L2 35H39Z", bulle: "M10 0H90Q100 0 100 10V65Q100 75 90 75H40L20 100V75H10Q0 75 0 65V10Q0 0 10 0Z",
};
const TEINTES = COULEURS.concat([["#fbbf24", "Doré"], ["#f472b6", "Rose"], ["#1e293b", "Ardoise"], ["#e0f2fe", "Bleu pâle"], ["#ecfdf5", "Vert pâle"], ["#fff7ed", "Crème"]]);

const ALIGN = { left: "gauche", start: "gauche", center: "centre", right: "droite", end: "droite", justify: "justifie" };
const ALIGN_CSS = { gauche: "left", centre: "center", droite: "right", justifie: "justify" };
const PREMIERE = Object.fromEntries(Object.entries(POLICES).map(([n, pile]) => [pile.split(",")[0].replace(/['"]/g, "").trim().toLowerCase(), n]));
const policeDe = (famille) => PREMIERE[String(famille || "").split(",")[0].replace(/['"]/g, "").trim().toLowerCase()] || "Helvète";
const echapper = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function hex(couleurCss) {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(couleurCss || "");
  if (!m || (m[4] !== undefined && Number(m[4]) === 0)) return "";
  return "#" + [m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, "0")).join("");
}
const nouvelId = () => Math.random().toString(36).slice(2, 9);
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const mouvementReduit = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Texte d'un objet : seules les balises et styles connus sont gardés. */
function nettoyerHtml(html) {
  const tpl = document.createElement("template");
  tpl.innerHTML = String(html || "");
  const permis = new Set(["P", "SPAN", "B", "STRONG", "I", "EM", "U", "S", "STRIKE", "BR", "FONT"]);
  const styles = ["font-weight", "font-style", "text-decoration", "text-decoration-line", "color", "font-size", "font-family", "text-align"];
  const nettoyer = (n) => {
    [...n.childNodes].forEach((c) => {
      if (c.nodeType === 8) { c.remove(); return; }
      if (c.nodeType !== 1) return;
      if (!permis.has(c.tagName)) { if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "IMG"].includes(c.tagName)) c.remove(); else { nettoyer(c); c.replaceWith(...c.childNodes); } return; }
      [...c.attributes].forEach((a) => {
        if (a.name === "style") {
          const garde = styles.map((p) => (c.style.getPropertyValue(p) ? `${p}:${c.style.getPropertyValue(p)}` : "")).filter(Boolean).join(";");
          if (garde) c.setAttribute("style", garde); else c.removeAttribute("style");
        } else if (!(c.tagName === "P" && (a.name === "data-niv" || a.name === "data-puce")) && !(c.tagName === "FONT" && ["face", "color", "size"].includes(a.name))) c.removeAttribute(a.name);
      });
      nettoyer(c);
    });
  };
  nettoyer(tpl.content);
  return tpl.innerHTML;
}

/** Paragraphe HTML à partir d'un texte d'auteur : « \t » en tête = niveau de puce, « **mot** » = gras. */
function paraHtml(texte, puce) {
  const s = String(texte == null ? "" : texte);
  const niv = /^\t*/.exec(s)[0].length;
  const corps = echapper(s.replace(/^\t*/, "")).replace(/\*\*(.+?)\*\*/g, '<span style="font-weight:bold">$1</span>');
  return `<p${puce ? ` data-puce="1" data-niv="${niv}"` : niv ? ` data-niv="${niv}"` : ""}>${corps || "<br>"}</p>`;
}

/** Plan d'auteur (énoncés) → présentation interne. Une diapo : { disp, titre, sousTitre, contenu[], contenu2[], notes, fond, trans, objets[] }. */
export function depuisPlan(plan) {
  const p = plan && typeof plan === "object" ? plan : {};
  const diapos = (Array.isArray(p.diapos) && p.diapos.length ? p.diapos : [{ disp: "titre" }]).map((d) => {
    const disp = DISPOSITIONS[d.disp] ? d.disp : "titre-contenu";
    const objets = [];
    let contenus = 0;
    DISPOSITIONS[disp].zones.forEach(([role, x, y, l, h]) => {
      let html = "";
      if (role === "titre" && d.titre) html = paraHtml(d.titre, false);
      if (role === "soustitre" && d.sousTitre) html = (Array.isArray(d.sousTitre) ? d.sousTitre : [d.sousTitre]).map((t) => paraHtml(t, false)).join("");
      if (role === "contenu") { const c = contenus++ === 0 ? d.contenu : d.contenu2; if (c) html = (Array.isArray(c) ? c : [c]).map((t) => paraHtml(t, true)).join(""); }
      if (role === "contenu" && d.taille && html) html = html.replace(/(<p[^>]*>)(.*?)(<\/p>)/g, `$1<span style="font-size:${Number(d.taille)}pt">$2</span>$3`); // texte trop petit à corriger
      objets.push({ id: nouvelId(), t: "texte", role, x, y, l, h, html, anim: null });
    });
    (d.objets || []).forEach((o) => objets.push({ id: nouvelId(), t: o.t || "texte", role: o.role || "libre", x: o.x ?? 30, y: o.y ?? 30, l: o.l ?? 30, h: o.h ?? 20,
      html: o.html !== undefined ? nettoyerHtml(o.html) : o.texte !== undefined ? (Array.isArray(o.texte) ? o.texte : [o.texte]).map((t) => paraHtml(t, false)).join("") : "",
      forme: o.forme, rempl: o.rempl, src: o.src, anim: o.anim || null }));
    return { id: nouvelId(), disp, fond: d.fond || "", trans: d.trans || "aucune", auto: d.auto || 0, masquee: !!d.masquee, notes: d.notes || "", objets };
  });
  return { theme: THEMES[p.theme] ? p.theme : "neutre", diapos };
}

export class AstroDiapo {
  constructor(hote, { depart = null, nom = "Présentation1", onChange = () => {}, demo = false } = {}) {
    this.hote = hote;
    this.onChange = onChange;
    this.nom = nom;
    this.demo = demo;
    this.verrou = false;
    this.historique = []; this.futur = [];
    this.courante = 0;
    this.choix = null; // identifiant de l'objet sélectionné
    this.edition = null; // objet dont on modifie le texte
    this.plage = null;
    this.doc = depuisPlan(depart);
    this.construire();
    this.dessinerTout();
    this.memoriser(true);
  }

  get diapo() { return this.doc.diapos[this.courante]; }
  get theme() { return THEMES[this.doc.theme] || THEMES.neutre; }
  objet(id = this.choix) { return this.diapo ? this.diapo.objets.find((o) => o.id === id) || null : null; }

  // ======================================================================================== Construction de l'interface
  construire() {
    const b = (texte, titre, action, extra = {}) => {
      const bouton = el("button", { type: "button", className: "ad-btn " + (extra.className || ""), title: titre, "aria-label": titre, dataset: { cmd: extra.cmd || "" } }, ...[].concat(texte));
      bouton.addEventListener("mousedown", (e) => e.preventDefault()); // garder la sélection dans le texte
      bouton.addEventListener("click", (e) => { if (this.verrou) return; action(e, bouton); });
      return bouton;
    };
    this.b = b;
    const groupe = (titre, ...enfants) => el("div", { className: "ad-groupe" }, el("div", { className: "ad-groupe-corps" }, ...enfants), el("div", { className: "ad-groupe-titre" }, titre));
    const grand = (ico, texte, titre, action, cmd) => b([el("span", { className: "ad-ico-grand" }, ico), el("span", {}, texte)], titre, action, { className: "ad-grand", cmd });

    // --- Barre de titre et accès rapide
    this.titreDoc = el("span", { className: "ad-titre-doc" }, `${this.nom} — AstroDiapo`);
    const barreTitre = el("div", { className: "ad-barre-titre" },
      el("span", { className: "ad-logo", "aria-hidden": "true" }, "D"),
      b("💾", "Enregistrer (Ctrl+S)", () => this.enregistrer(), { className: "ad-rapide" }),
      b("↶", "Annuler (Ctrl+Z)", () => this.annuler(), { className: "ad-rapide", cmd: "annuler" }),
      b("↷", "Rétablir (Ctrl+Y)", () => this.retablir(), { className: "ad-rapide", cmd: "retablir" }),
      b("▶", "Diaporama à partir du début (F5)", () => this.lancerDiaporama(0), { className: "ad-rapide", cmd: "diaporama-rapide" }),
      this.titreDoc);

    // --- Menus partagés
    const menuDisp = (action) => Object.entries(DISPOSITIONS).map(([k, d]) => [el("span", { className: "ad-disp-choix" }, this.croquisDisposition(k), d.nom), () => action(k)]);
    this.menuNouvelle = this.menuDeroulant([el("span", { className: "ad-ico-grand" }, "🗔"), el("span", {}, "Nouvelle diapositive")], "Nouvelle diapositive (Ctrl+M)", menuDisp((k) => this.nouvelleDiapo(k)), true, null, "nouvelle");
    this.menuDisposition = this.menuDeroulant("▦ Disposition", "Disposition de la diapositive", menuDisp((k) => this.disposition(k)), false, null, "disposition");
    this.selPolice = el("select", { className: "ad-select ad-police", "aria-label": "Police", title: "Police" }, ...Object.keys(POLICES).map((n) => el("option", { value: n, style: `font-family:${POLICES[n]}` }, n)));
    this.selTaille = el("input", { className: "ad-select ad-taille", "aria-label": "Taille de police", title: "Taille de police", list: "ad-tailles-" + nouvelId(), inputMode: "decimal" });
    const listeTailles = el("datalist", { id: this.selTaille.getAttribute("list") }, ...TAILLES.map((t) => el("option", { value: String(t) })));
    this.selPolice.addEventListener("change", () => this.police(this.selPolice.value));
    this.selTaille.addEventListener("change", () => this.taille(Number(String(this.selTaille.value).replace(",", "."))));
    this.selTaille.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); this.selTaille.dispatchEvent(new Event("change")); } });
    this.boutons = {};
    const bt = (cle, ...args) => (this.boutons[cle] = b(...args));
    this.menuCouleur = this.nuancier("Couleur de police", COULEURS, (h) => this.couleur(h), "Automatique (couleur du thème)", () => this.couleur(null), "A", 6);
    this.menuFormes = this.menuDeroulant([el("span", { className: "ad-ico-grand" }, "⬟"), el("span", {}, "Formes")], "Insérer une forme",
      FORMES.map(([k, n]) => [el("span", { className: "ad-forme-choix" }, this.croquisForme(k), n), () => this.insererForme(k)]), true, null, "formes");
    this.menuRemplissage = this.nuancier("Remplissage de la forme", TEINTES, (h) => this.remplissage(h), "Couleur du thème", () => this.remplissage(null), "🪣", 4);
    const accueil = el("div", { className: "ad-panneau", dataset: { onglet: "accueil" } },
      groupe("Presse-papiers",
        b([el("span", { className: "ad-ico-grand" }, "📋"), el("span", {}, "Coller")], "Coller (Ctrl+V)", () => this.message("Pour coller, utilise Ctrl+V dans une zone de texte (le texte est collé sans sa mise en forme)."), { className: "ad-grand" }),
        el("div", { className: "ad-pile" },
          b("✂ Couper", "Couper (Ctrl+X)", () => document.execCommand("cut")),
          b("⧉ Copier", "Copier (Ctrl+C)", () => document.execCommand("copy")))),
      groupe("Diapositives", this.menuNouvelle.noeud,
        el("div", { className: "ad-pile" }, this.menuDisposition.noeud,
          b("⧉ Dupliquer", "Dupliquer la diapositive (Ctrl+D)", () => this.dupliquer(), { cmd: "dupliquer" }),
          b("🗑 Supprimer", "Supprimer la diapositive", () => this.supprimerDiapo(), { cmd: "supprimer-diapo" }))),
      groupe("Police",
        el("div", { className: "ad-ligne" }, this.selPolice, this.selTaille, listeTailles,
          b("A⁺", "Augmenter la taille", () => this.taille(this.tailleSuivante(1)), { cmd: "plus-grand" }), b("A⁻", "Réduire la taille", () => this.taille(this.tailleSuivante(-1)), { cmd: "plus-petit" })),
        el("div", { className: "ad-ligne" },
          bt("gras", el("b", {}, "G"), "Gras (Ctrl+G ou Ctrl+B)", () => this.cmd("bold"), { cmd: "gras" }),
          bt("italique", el("i", {}, "I"), "Italique (Ctrl+I)", () => this.cmd("italic"), { cmd: "italique" }),
          bt("souligne", el("u", {}, "S"), "Souligné (Ctrl+U)", () => this.cmd("underline"), { cmd: "souligne" }),
          bt("barre", el("s", {}, "abc"), "Barré", () => this.cmd("strikeThrough"), { cmd: "barre" }),
          this.menuCouleur.noeud)),
      groupe("Paragraphe",
        el("div", { className: "ad-ligne" },
          bt("puces", "• ≡", "Puces", () => this.puces(), { cmd: "puces" }),
          b("⇤", "Diminuer le niveau de liste (Maj+Tab)", () => this.niveau(-1), { cmd: "niveau-moins" }),
          b("⇥", "Augmenter le niveau de liste (Tab)", () => this.niveau(1), { cmd: "niveau-plus" })),
        el("div", { className: "ad-ligne" },
          bt("gauche", "⫷", "Aligner à gauche (Ctrl+L)", () => this.aligner("gauche"), { cmd: "gauche" }),
          bt("centre", "≡", "Centrer (Ctrl+E)", () => this.aligner("centre"), { cmd: "centre" }),
          bt("droite", "⫸", "Aligner à droite (Ctrl+R)", () => this.aligner("droite"), { cmd: "droite" }),
          bt("justifie", "☰", "Justifier (Ctrl+J)", () => this.aligner("justifie"), { cmd: "justifie" }))),
      groupe("Dessin", this.menuFormes.noeud,
        el("div", { className: "ad-pile" }, this.menuRemplissage.noeud,
          b("⬆ Premier plan", "Mettre au premier plan", () => this.plan(1), { cmd: "premier-plan" }),
          b("⬇ Arrière-plan", "Mettre à l'arrière-plan", () => this.plan(-1), { cmd: "arriere-plan" }))));

    // --- Insertion
    this.menuImages = this.menuDeroulant([el("span", { className: "ad-ico-grand" }, "🖼"), el("span", {}, "Images")], "Insérer une image",
      IMAGES.map(([id, nom]) => [el("span", { className: "ad-img-choix" }, el("img", { src: `modules/traitement-texte/contenu/medias/images/${id}.svg`, alt: "" }), nom), () => this.insererImage(id)]), true, null, "images");
    this.menuFormes2 = this.menuDeroulant([el("span", { className: "ad-ico-grand" }, "⬟"), el("span", {}, "Formes")], "Insérer une forme",
      FORMES.map(([k, n]) => [el("span", { className: "ad-forme-choix" }, this.croquisForme(k), n), () => this.insererForme(k)]), true);
    this.menuNouvelle2 = this.menuDeroulant([el("span", { className: "ad-ico-grand" }, "🗔"), el("span", {}, "Nouvelle diapositive")], "Nouvelle diapositive", menuDisp((k) => this.nouvelleDiapo(k)), true);
    const insertion = el("div", { className: "ad-panneau", dataset: { onglet: "insertion" }, hidden: true },
      groupe("Diapositives", this.menuNouvelle2.noeud),
      groupe("Illustrations", this.menuImages.noeud, this.menuFormes2.noeud),
      groupe("Texte", grand("🅰", "Zone de texte", "Insérer une zone de texte", () => this.insererZoneTexte(), "zone-texte")));

    // --- Création : thèmes et arrière-plan
    this.galerieThemes = el("div", { className: "ad-galerie" }, ...Object.entries(THEMES).map(([k, t]) =>
      b(el("span", { className: "ad-theme-apercu", style: `background:${t.fond};color:${t.titre};font-family:${POLICES[t.policeTitre]}` }, "Aa", el("i", { style: `background:${t.accent}` })), `Thème ${t.nom}`, () => this.choisirTheme(k), { className: "ad-theme", cmd: "theme-" + k })));
    this.menuFond = this.nuancier("Couleur d'arrière-plan", TEINTES, (h) => this.fond(h, false), "Arrière-plan du thème", () => this.fond(null, false), "🎨", 4);
    const creation = el("div", { className: "ad-panneau", dataset: { onglet: "creation" }, hidden: true },
      groupe("Thèmes", this.galerieThemes),
      groupe("Personnaliser", el("div", { className: "ad-pile" }, this.menuFond.noeud,
        b("Appliquer l'arrière-plan partout", "Donner l'arrière-plan de cette diapositive à toutes les diapositives", () => this.fond(this.diapo.fond || null, true), { cmd: "fond-partout" }))));

    // --- Transitions
    this.galerieTransitions = el("div", { className: "ad-galerie" }, ...TRANSITIONS.map(([k, n, ico]) =>
      b([el("span", { className: "ad-ico-grand" }, ico), el("span", {}, n)], `Transition ${n}`, () => this.transition(k, false), { className: "ad-grand ad-trans", cmd: "trans-" + k })));
    this.caseAuto = el("input", { type: "checkbox", "aria-label": "Passer à la diapositive suivante après un délai" });
    this.champAuto = el("input", { type: "number", min: 1, max: 600, step: 1, value: 5, className: "ad-select ad-secondes", "aria-label": "Délai en secondes" });
    const majAuto = () => { if (this.verrou) return; this.memoriser(); this.diapo.auto = this.caseAuto.checked ? Math.max(1, Math.min(600, Math.round(Number(this.champAuto.value) || 5))) : 0; this.changement(); };
    this.caseAuto.addEventListener("change", majAuto); this.champAuto.addEventListener("change", majAuto);
    const transitions = el("div", { className: "ad-panneau", dataset: { onglet: "transitions" }, hidden: true },
      groupe("Aperçu", grand("▶", "Aperçu", "Voir la transition de cette diapositive", () => this.jouerTransition(), "apercu-transition")),
      groupe("Transition vers cette diapositive", this.galerieTransitions),
      groupe("Minutage", el("div", { className: "ad-pile" },
        b("Appliquer partout", "Donner cette transition à toutes les diapositives", () => this.transition(this.diapo.trans, true), { cmd: "trans-partout" }),
        el("label", { className: "ad-case" }, el("span", {}, "Passer à la diapositive :")),
        el("label", { className: "ad-case" }, this.caseAuto, " Après ", this.champAuto, " s"))));

    // --- Animations
    this.galerieEffets = el("div", { className: "ad-galerie" },
      b([el("span", { className: "ad-ico-grand" }, "⃠"), el("span", {}, "Aucune")], "Retirer l'animation", () => this.animer(null), { className: "ad-grand ad-effet", cmd: "anim-aucune" }),
      ...EFFETS.map(([k, n, ico]) => b([el("span", { className: "ad-ico-grand" }, ico), el("span", {}, n)], `Animation d'entrée ${n}`, () => this.animer(k), { className: "ad-grand ad-effet", cmd: "anim-" + k })));
    this.selDecl = el("select", { className: "ad-select ad-decl", "aria-label": "Démarrer l'animation", title: "Démarrer" }, ...DECLENCHEURS.map(([k, n]) => el("option", { value: k }, n)));
    this.selDecl.addEventListener("change", () => this.declencheur(this.selDecl.value));
    const animations = el("div", { className: "ad-panneau", dataset: { onglet: "animations" }, hidden: true },
      groupe("Aperçu", grand("▶", "Aperçu", "Voir les animations de cette diapositive", () => this.jouerAnimations(), "apercu-animations")),
      groupe("Animation d'entrée", this.galerieEffets),
      groupe("Minutage", el("div", { className: "ad-pile" },
        el("label", { className: "ad-case" }, "Démarrer : ", this.selDecl),
        b("▲ Avancer", "Jouer cette animation plus tôt", () => this.ordreAnim(-1), { cmd: "anim-avancer" }),
        b("▼ Reculer", "Jouer cette animation plus tard", () => this.ordreAnim(1), { cmd: "anim-reculer" }))));

    // --- Diaporama
    const diaporama = el("div", { className: "ad-panneau", dataset: { onglet: "diaporama" }, hidden: true },
      groupe("Démarrer le diaporama",
        grand("▶", "À partir du début", "À partir du début (F5)", () => this.lancerDiaporama(0), "diaporama-debut"),
        grand("▷", "À partir de cette diapositive", "À partir de la diapositive actuelle (Maj+F5)", () => this.lancerDiaporama(this.courante), "diaporama-actuelle")),
      groupe("Configuration", bt("masquer", [el("span", { className: "ad-ico-grand" }, "🚫"), el("span", {}, "Masquer la diapositive")], "Masquer la diapositive (elle est sautée pendant le diaporama)", () => this.masquer(), { className: "ad-grand", cmd: "masquer" })),
      groupe("Moniteurs", el("p", { className: "ad-note-ruban" }, "Pendant le diaporama : clic, Espace ou → pour avancer ; ← pour revenir ; Échap pour quitter.")));

    this.panneaux = [accueil, insertion, creation, transitions, animations, diaporama];
    this.onglets = {};
    const onglet = (id, nom) => {
      const o = el("button", { type: "button", className: "ad-onglet", role: "tab", dataset: { onglet: id } }, nom);
      o.addEventListener("mousedown", (e) => e.preventDefault());
      o.addEventListener("click", () => this.ongletActif(id));
      return (this.onglets[id] = o);
    };
    const fichier = el("button", { type: "button", className: "ad-onglet ad-fichier" }, "Fichier");
    fichier.addEventListener("click", () => this.menuFichier());
    const barreOnglets = el("div", { className: "ad-onglets", role: "tablist" }, fichier, onglet("accueil", "Accueil"), onglet("insertion", "Insertion"), onglet("creation", "Création"),
      onglet("transitions", "Transitions"), onglet("animations", "Animations"), onglet("diaporama", "Diaporama"));
    this.ruban = el("div", { className: "ad-ruban" }, ...this.panneaux);

    // --- Volet des miniatures, diapositive, notes
    this.volet = el("div", { className: "ad-volet", role: "listbox", "aria-label": "Miniatures des diapositives" });
    this.scene = el("div", { className: "ad-scene" });
    this.cadre = el("div", { className: "ad-cadre" }, this.scene);
    this.zone = el("div", { className: "ad-zone" }, this.cadre);
    this.notes = el("textarea", { className: "ad-notes", placeholder: "Cliquez pour ajouter des notes", "aria-label": "Notes du présentateur", spellcheck: true });
    this.notes.addEventListener("focus", () => { this.quitterEdition(); this.memoriser(); });
    this.notes.addEventListener("input", () => { if (this.verrou) return; this.diapo.notes = this.notes.value.slice(0, 3000); this.changement(); });
    this.trieuse = el("div", { className: "ad-trieuse", hidden: true });
    this.centre = el("div", { className: "ad-centre" }, this.zone, this.notes);
    this.principal = el("div", { className: "ad-principal" }, this.volet, this.centre, this.trieuse);

    // --- Barre d'état
    this.etatDiapo = el("span", {});
    this.etatMessage = el("span", { className: "ad-message", "aria-live": "polite" });
    this.boutonNotes = b("📝 Notes", "Afficher ou masquer les notes", () => this.basculerNotes(), { className: "ad-mini actif", cmd: "notes" });
    this.boutonNormal = b("▭", "Mode Normal", () => this.vue("normal"), { className: "ad-mini actif", cmd: "vue-normal" });
    this.boutonTrieuse = b("▦", "Trieuse de diapositives", () => this.vue("trieuse"), { className: "ad-mini", cmd: "vue-trieuse" });
    const etat = el("div", { className: "ad-etat" }, this.etatDiapo, el("span", {}, "Français (Belgique)"), this.etatMessage, el("span", { className: "ad-etat-droite" },
      this.boutonNotes, this.boutonNormal, this.boutonTrieuse, b("▶", "Diaporama (F5)", () => this.lancerDiaporama(this.courante), { className: "ad-mini", cmd: "diaporama-etat" })));
    this.mesure = el("div", { className: "ad-mesure", "aria-hidden": "true" });
    this.noeud = el("div", { className: "astrodiapo" + (this.demo ? " ad-demo" : ""), tabIndex: -1 }, barreTitre, barreOnglets, this.ruban, this.principal, etat, this.mesure);
    this.hote.append(this.noeud);
    this.ongletActif("accueil");
    this.brancher();
  }

  croquisDisposition(k) {
    return el("span", { className: "ad-croquis", "aria-hidden": "true" }, ...DISPOSITIONS[k].zones.map(([role, x, y, l, h]) =>
      el("i", { className: "ad-croquis-" + role, style: `left:${x}%;top:${y}%;width:${l}%;height:${h}%` })));
  }
  croquisForme(k) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "-2 -2 104 104"); s.setAttribute("class", "ad-croquis-forme"); s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", CHEMINS_FORMES[k]); s.append(p);
    return s;
  }

  nuancier(titre, couleurs, choisir, libelleAucune, aucune, icone, defaut) {
    const barre = el("span", { className: "ad-barre-couleur" });
    let courante = couleurs[defaut][0];
    const dessiner = () => { barre.style.background = courante; };
    const principal = this.b(el("span", { className: "ad-ico-couleur" }, icone, barre), titre, () => choisir(courante), { cmd: titre });
    const grille = el("div", { className: "ad-nuancier" },
      ...couleurs.map(([h, n]) => this.b(el("span", { className: "ad-pastille", style: `background:${h}` }), n, () => { courante = h; dessiner(); choisir(h); this.fermerMenus(); }, { className: "ad-nuance" })),
      this.b(libelleAucune, libelleAucune, () => { aucune(); this.fermerMenus(); }, { className: "ad-nuance-aucune" }));
    const fleche = this.b("▾", titre + " : choisir la couleur", () => this.ouvrirMenu(grille), { className: "ad-fleche" });
    dessiner();
    return { noeud: el("span", { className: "ad-scinde" }, principal, fleche, grille) };
  }

  menuDeroulant(contenu, titre, choix, grand = false, corpsMenu = null, cmd = "") {
    const menu = corpsMenu ? el("div", { className: "ad-menu" }, corpsMenu) : el("div", { className: "ad-menu", role: "menu" },
      ...choix.map(([lib, action]) => this.b(lib, typeof lib === "string" ? lib : titre, () => { action(); this.fermerMenus(); }, { className: "ad-menu-item" })));
    const bouton = this.b([].concat(contenu, grand ? [] : [" ▾"]), titre, () => this.ouvrirMenu(menu), { className: grand ? "ad-grand" : "", cmd });
    return { noeud: el("span", { className: "ad-deroulant" }, bouton, menu), menu };
  }

  ouvrirMenu(menu) {
    const ouvert = menu.classList.contains("ouvert");
    this.fermerMenus();
    if (ouvert) return;
    menu.classList.add("ouvert");
    // Un menu ne sort jamais de l'éditeur : on le décale vers la gauche si besoin
    menu.style.left = "0px";
    const r = menu.getBoundingClientRect(), cadre = this.noeud.getBoundingClientRect();
    if (r.right > cadre.right - 4) menu.style.left = `${Math.min(0, cadre.right - 4 - r.right)}px`;
  }
  fermerMenus() { this.noeud.querySelectorAll(".ad-menu.ouvert, .ad-nuancier.ouvert, .ad-fichier-menu.ouvert").forEach((m) => m.classList.remove("ouvert")); }

  ongletActif(id) {
    this.fermerMenus();
    Object.entries(this.onglets).forEach(([k, o]) => { o.classList.toggle("actif", k === id); o.setAttribute("aria-selected", String(k === id)); });
    this.panneaux.forEach((p) => { p.hidden = p.dataset.onglet !== id; });
    this.ongletCourant = id;
    this.noeud.classList.toggle("ad-voir-animations", id === "animations");
  }

  menuFichier() {
    let m = this.noeud.querySelector(".ad-fichier-menu");
    if (!m) {
      m = el("div", { className: "ad-fichier-menu" },
        this.b("💾 Enregistrer", "Enregistrer", () => { this.enregistrer(); this.fermerMenus(); }, { className: "ad-menu-item" }),
        this.b("🖨 Imprimer ou exporter en PDF", "Imprimer les diapositives (choisis « Enregistrer au format PDF » pour un PDF)", () => { this.fermerMenus(); this.imprimer(); }, { className: "ad-menu-item" }),
        el("p", { className: "ad-fichier-note" }, "Ta présentation est enregistrée automatiquement sur la plateforme."));
      this.noeud.querySelector(".ad-onglets").append(m);
    }
    this.ouvrirMenu(m);
  }

  // ======================================================================================================= Événements
  brancher() {
    try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) { /* ignore */ }
    this.noeud.addEventListener("keydown", (e) => this.touches(e));
    this.selectionListener = () => {
      const s = getSelection();
      if (!s.rangeCount || !this.edition) return;
      const r = s.getRangeAt(0), zone = this.zoneEdition();
      if (zone && zone.contains(r.commonAncestorContainer)) { this.plage = r.cloneRange(); this.majRuban(); }
    };
    document.addEventListener("selectionchange", this.selectionListener);
    this.clicDehors = (e) => {
      if (!e.target.closest || !e.target.closest(".ad-deroulant, .ad-scinde, .ad-fichier, .ad-fichier-menu")) this.fermerMenus();
      if (this.contextuel && !this.contextuel.contains(e.target)) this.fermerContextuel();
    };
    document.addEventListener("mousedown", this.clicDehors);
    // Clic dans le vide de la diapositive ou autour : plus rien de sélectionné
    this.zone.addEventListener("pointerdown", (e) => { if (this.verrou) return; if (!e.target.closest(".ad-obj")) { this.quitterEdition(); this.selectionner(null); } });
    this.redim = () => this.ajuster();
    window.addEventListener("resize", this.redim);
    if (window.ResizeObserver) { this.observateur = new ResizeObserver(() => this.ajuster()); this.observateur.observe(this.zone); }
  }

  touches(e) {
    if (this.diaporama) return;
    if (this.verrou) { if (!e.target.closest || !e.target.closest(".ad-notes")) e.preventDefault(); return; }
    const k = e.key.toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (e.key === "F5") { e.preventDefault(); this.lancerDiaporama(e.shiftKey ? this.courante : 0); return; }
    if (e.target === this.notes || e.target === this.selTaille || e.target === this.champAuto) { if (ctrl && k === "s") { e.preventDefault(); this.enregistrer(); } return; }
    if (ctrl && !e.altKey) {
      const actions = { b: () => this.cmd("bold"), g: () => this.cmd("bold"), i: () => this.cmd("italic"), u: () => this.cmd("underline"), e: () => this.aligner("centre"), l: () => this.aligner("gauche"),
        r: () => this.aligner("droite"), j: () => this.aligner("justifie"), z: () => this.annuler(), y: () => this.retablir(), s: () => this.enregistrer(), m: () => this.nouvelleDiapo("titre-contenu"),
        d: () => this.dupliquer() };
      if (e.shiftKey && k === "z") { e.preventDefault(); this.retablir(); return; }
      if (actions[k]) { e.preventDefault(); actions[k](); return; }
      if (k === "a" && !this.edition) { e.preventDefault(); return; }
    }
    if (this.edition) {
      if (e.key === "Escape") { e.preventDefault(); const id = this.edition; this.quitterEdition(); this.selectionner(id); return; }
      if (e.key === "Tab") {
        e.preventDefault();
        const o = this.objet(this.edition);
        if (o && o.role !== "titre") this.niveau(e.shiftKey ? -1 : 1);
        return;
      }
      if (e.key === "Enter" || e.key === " " || e.key === "Backspace" || e.key === "Delete") this.memoriserBientot = true;
      return;
    }
    const o = this.objet();
    if (o && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); this.supprimerObjet(); return; }
    if (o && e.key.startsWith("Arrow")) {
      e.preventDefault();
      const pas = e.shiftKey ? 5 : 1;
      this.memoriser();
      if (e.key === "ArrowLeft") o.x -= pas; if (e.key === "ArrowRight") o.x += pas; if (e.key === "ArrowUp") o.y -= pas; if (e.key === "ArrowDown") o.y += pas;
      this.placerObjet(o); this.changement();
      return;
    }
    if (o && (e.key === "Enter" || e.key === "F2") && o.t !== "image") { e.preventDefault(); this.editer(o.id); return; }
    if (o && o.t !== "image" && e.key.length === 1 && !ctrl && !e.altKey) { // taper avec une zone sélectionnée remplace son texte
      this.editer(o.id);
      const txt = this.zoneEdition(); const r = document.createRange(); r.selectNodeContents(txt);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); this.plage = r.cloneRange();
      return; // la touche est tapée par le navigateur à la place du texte sélectionné
    }
    if (e.key === "Escape" && o) { this.selectionner(null); return; }
    if (!o && (e.key === "PageDown" || e.key === "ArrowDown")) { e.preventDefault(); this.allerA(this.courante + 1); }
    if (!o && (e.key === "PageUp" || e.key === "ArrowUp")) { e.preventDefault(); this.allerA(this.courante - 1); }
  }

  // ========================================================================================================= Dessin
  /** Une diapositive dessinée (vue normale, miniature, diaporama, mesure du modèle). */
  dessinerDiapo(d, { interactif = false, invites = false, anime = false } = {}) {
    const t = this.theme;
    const diapo = el("div", { className: `ad-diapo ad-theme-${this.doc.theme}`, dataset: { disp: d.disp }, style: `--ad-fond:${d.fond || t.fond};--ad-titre:${t.titre};--ad-texte:${t.texte};--ad-accent:${t.accent};--ad-police-titre:${POLICES[t.policeTitre]};--ad-police:${POLICES[t.police]}` });
    diapo.append(el("div", { className: "ad-deco", "aria-hidden": "true" }));
    d.objets.forEach((o) => {
      const vide = o.t !== "image" && !this.texteDe(o.html).trim();
      if (vide && o.t === "texte" && !invites) return; // espace réservé vide : invisible hors édition
      diapo.append(this.dessinerObjet(o, { interactif, invites, anime }));
    });
    return diapo;
  }

  dessinerObjet(o, { interactif = false, invites = false, anime = false } = {}) {
    const n = el("div", { className: `ad-obj ad-${o.t} ad-role-${o.role}`, dataset: { id: o.id } });
    this.positionner(n, o);
    if (o.t === "forme") {
      const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      s.setAttribute("viewBox", "0 0 100 100"); s.setAttribute("preserveAspectRatio", "none"); s.setAttribute("class", "ad-forme-svg");
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", CHEMINS_FORMES[o.forme] || CHEMINS_FORMES.rect); p.setAttribute("fill", o.rempl || "var(--ad-accent)");
      s.append(p); n.append(s);
    }
    if (o.t === "image") n.append(el("img", { src: `modules/traitement-texte/contenu/medias/images/${String(o.src || "fusee").replace(/[^a-z-]/g, "")}.svg`, alt: "", draggable: false }));
    if (o.t !== "image") {
      const txt = el("div", { className: "ad-txt" + (o.t === "forme" ? " ad-txt-forme" : "") });
      txt.innerHTML = o.html || "";
      if (!this.texteDe(o.html).trim()) { txt.innerHTML = ""; if (invites && INVITES[o.role]) n.dataset.invite = INVITES[o.role]; if (invites && o.role === "libre" && o.t === "texte") n.dataset.invite = "Zone de texte"; }
      if (o.role === "contenu" && !txt.firstChild && invites) n.classList.add("ad-invite-puce");
      n.append(txt);
    }
    if (o.anim && interactif) n.append(el("span", { className: "ad-badge-anim", title: "Ordre de l'animation" }, String(this.numeroAnim(o))));
    if (anime && o.anim) n.classList.add("ad-a-venir");
    if (interactif) {
      n.append(...["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((p) => el("span", { className: "ad-poignee ad-p-" + p, dataset: { p } })));
      n.addEventListener("pointerdown", (e) => this.saisir(e, o.id));
      n.addEventListener("dblclick", (e) => { if (this.verrou || o.t === "image") return; if (this.edition !== o.id) this.editer(o.id, e); });
      n.addEventListener("contextmenu", (e) => { if (this.verrou) return; if (this.edition === o.id) return; e.preventDefault(); this.selectionner(o.id); this.menuContextuel(e, "objet"); });
    }
    return n;
  }
  positionner(n, o) { Object.assign(n.style, { left: o.x + "%", top: o.y + "%", width: o.l + "%", height: o.h + "%" }); }
  texteDe(html) { const d = document.createElement("div"); d.innerHTML = html || ""; return d.textContent || ""; }
  numeroAnim(o) {
    const anims = this.diapo.objets.filter((x) => x.anim).sort((a, b) => a.anim.ordre - b.anim.ordre);
    let n = 0; const r = new Map();
    anims.forEach((x, i) => { if (i === 0 || x.anim.decl === "clic") n++; r.set(x.id, n); });
    return r.get(o.id) || 0;
  }

  dessinerTout() {
    this.courante = Math.max(0, Math.min(this.doc.diapos.length - 1, this.courante));
    this.dessinerVolet();
    this.dessinerScene();
    this.notes.value = this.diapo ? this.diapo.notes || "" : "";
    if (!this.trieuse.hidden) this.dessinerTrieuse();
    this.majRuban();
    this.majEtat();
  }

  dessinerScene() {
    const edition = this.edition; this.edition = null;
    this.scene.replaceChildren(this.diapo ? this.dessinerDiapo(this.diapo, { interactif: true, invites: true }) : el("div", { className: "ad-aucune" }, "Cliquez sur « Nouvelle diapositive » pour commencer."));
    this.ajuster();
    if (this.choix && !this.objet()) this.choix = null;
    if (this.choix) this.noeudObjet(this.choix)?.classList.add("ad-choisi");
    if (edition && this.objet(edition)) this.editer(edition);
  }

  dessinerVolet() {
    const n = this.doc.diapos.length;
    const focus = this.volet.contains(document.activeElement);
    this.volet.replaceChildren(...this.doc.diapos.map((d, i) => {
      const mini = el("div", { className: "ad-mini-diapo" + (i === this.courante ? " actif" : "") + (d.masquee ? " ad-masquee" : ""), role: "option", "aria-selected": String(i === this.courante),
        "aria-label": `Diapositive ${i + 1}${d.masquee ? " (masquée)" : ""}`, draggable: !this.verrou, tabIndex: 0, dataset: { i } },
        el("span", { className: "ad-mini-num" }, String(i + 1), d.trans !== "aucune" ? el("span", { className: "ad-mini-trans", title: "Transition" }, "★") : null),
        el("div", { className: "ad-mini-cadre" }, el("div", { className: "ad-mini-echelle" }, this.dessinerDiapo(d))));
      mini.addEventListener("click", () => { if (!this.verrou || this.demo) this.allerA(i); });
      mini.addEventListener("contextmenu", (e) => { if (this.verrou) return; e.preventDefault(); this.allerA(i); this.menuContextuel(e, "diapo"); });
      mini.addEventListener("dragstart", (e) => { this.glisse = i; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", String(i)); } catch (x) { /* ignore */ } });
      mini.addEventListener("dragover", (e) => { if (this.glisse === undefined || this.glisse === null) return; e.preventDefault(); const r = mini.getBoundingClientRect(); mini.classList.toggle("ad-cible-avant", e.clientY < r.top + r.height / 2); mini.classList.toggle("ad-cible-apres", e.clientY >= r.top + r.height / 2); });
      mini.addEventListener("dragleave", () => mini.classList.remove("ad-cible-avant", "ad-cible-apres"));
      mini.addEventListener("drop", (e) => {
        e.preventDefault();
        const r = mini.getBoundingClientRect(); const apres = e.clientY >= r.top + r.height / 2;
        const de = this.glisse; this.glisse = null;
        if (de === null || de === undefined) return;
        let vers = i + (apres ? 1 : 0); if (de < vers) vers--;
        this.deplacerDiapo(de, vers);
      });
      mini.addEventListener("dragend", () => { this.glisse = null; this.volet.querySelectorAll(".ad-cible-avant, .ad-cible-apres").forEach((x) => x.classList.remove("ad-cible-avant", "ad-cible-apres")); });
      mini.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); if (e.ctrlKey) this.deplacerDiapo(i, i + (e.key === "ArrowDown" ? 1 : -1)); else this.allerA(i + (e.key === "ArrowDown" ? 1 : -1)); this.volet.children[this.courante]?.focus(); }
        if (e.key === "Delete") { e.preventDefault(); e.stopPropagation(); this.supprimerDiapo(); }
      });
      return mini;
    }));
    requestAnimationFrame(() => {
      const l = this.volet.clientWidth ? this.volet.querySelector(".ad-mini-cadre")?.clientWidth : 0;
      if (l) this.volet.querySelectorAll(".ad-mini-echelle").forEach((x) => { x.style.transform = `scale(${l / L})`; });
      this.volet.children[this.courante]?.scrollIntoView?.({ block: "nearest" });
    });
    if (focus) (this.volet.children[this.courante] || this.noeud).focus({ preventScroll: true });
    this.etatDiapo.textContent = n ? `Diapositive ${this.courante + 1} sur ${n}` : "Aucune diapositive";
  }

  dessinerTrieuse() {
    this.trieuse.replaceChildren(...this.doc.diapos.map((d, i) => {
      const c = el("button", { type: "button", className: "ad-trieuse-diapo" + (i === this.courante ? " actif" : "") + (d.masquee ? " ad-masquee" : ""), title: `Aller à la diapositive ${i + 1}` },
        el("div", { className: "ad-mini-cadre" }, el("div", { className: "ad-mini-echelle" }, this.dessinerDiapo(d))), el("span", { className: "ad-mini-num" }, String(i + 1)));
      c.addEventListener("click", () => { this.allerA(i); this.vue("normal"); });
      return c;
    }));
    requestAnimationFrame(() => { const l = this.trieuse.querySelector(".ad-mini-cadre")?.clientWidth; if (l) this.trieuse.querySelectorAll(".ad-mini-echelle").forEach((x) => { x.style.transform = `scale(${l / L})`; }); });
  }

  rafraichirMiniature() {
    clearTimeout(this.minuteMini);
    this.minuteMini = setTimeout(() => {
      const mini = this.volet.children[this.courante];
      if (!mini || !this.diapo) { this.dessinerVolet(); return; }
      const ech = mini.querySelector(".ad-mini-echelle");
      ech.replaceChildren(this.dessinerDiapo(this.diapo));
      mini.classList.toggle("ad-masquee", !!this.diapo.masquee);
      const num = mini.querySelector(".ad-mini-num");
      num.replaceChildren(String(this.courante + 1), this.diapo.trans !== "aucune" ? el("span", { className: "ad-mini-trans", title: "Transition" }, "★") : "");
    }, 120);
  }

  /** Mise à l'échelle de la diapositive dans la zone centrale. */
  ajuster() {
    const lz = this.zone.clientWidth - 24, hz = this.zone.clientHeight - 24;
    if (lz < 50 || hz < 30) return;
    const k = Math.min(lz / L, hz / H);
    this.echelle = k;
    this.cadre.style.width = `${L * k}px`; this.cadre.style.height = `${H * k}px`;
    this.scene.style.transform = `scale(${k})`;
  }

  // ======================================================================================================= Sélection
  noeudObjet(id) { return this.scene.querySelector(`.ad-obj[data-id="${id}"]`); }
  zoneEdition() { const n = this.edition && this.noeudObjet(this.edition); return n ? n.querySelector(".ad-txt") : null; }

  selectionner(id) {
    this.choix = id;
    this.scene.querySelectorAll(".ad-obj.ad-choisi").forEach((x) => x.classList.remove("ad-choisi"));
    if (id) this.noeudObjet(id)?.classList.add("ad-choisi");
    this.majRuban();
  }

  /** Clic sur un objet : sélection, déplacement (glisser), redimensionnement (poignées), édition (second clic). */
  saisir(e, id) {
    if (this.verrou || e.button !== 0) return;
    if (this.edition === id) return; // clic dans le texte en cours d'édition : comportement normal
    const o = this.objet(id);
    if (!o) return;
    const dejaChoisi = this.choix === id;
    if (this.edition) this.quitterEdition();
    this.selectionner(id);
    e.preventDefault();
    this.noeud.focus({ preventScroll: true });
    const poignee = e.target.closest(".ad-poignee");
    const depart = { x: e.clientX, y: e.clientY, o: { x: o.x, y: o.y, l: o.l, h: o.h } };
    const k = (this.echelle || 1);
    let bouge = false;
    const deplacer = (ev) => {
      const dx = (ev.clientX - depart.x) / k / L * 100, dy = (ev.clientY - depart.y) / k / H * 100;
      if (!bouge && Math.abs(ev.clientX - depart.x) + Math.abs(ev.clientY - depart.y) < 4) return;
      if (!bouge) { bouge = true; this.memoriser(); }
      if (poignee) {
        const p = poignee.dataset.p;
        let { x, y, l, h } = depart.o;
        if (p.includes("e")) l = Math.max(3, depart.o.l + dx);
        if (p.includes("s")) h = Math.max(3, depart.o.h + dy);
        if (p.includes("w")) { l = Math.max(3, depart.o.l - dx); x = depart.o.x + depart.o.l - l; }
        if (p.includes("n")) { h = Math.max(3, depart.o.h - dy); y = depart.o.y + depart.o.h - h; }
        Object.assign(o, { x, y, l, h });
      } else { o.x = depart.o.x + dx; o.y = depart.o.y + dy; }
      o.x = Math.round(o.x * 10) / 10; o.y = Math.round(o.y * 10) / 10; o.l = Math.round(o.l * 10) / 10; o.h = Math.round(o.h * 10) / 10;
      this.placerObjet(o);
    };
    const lacher = (ev) => {
      document.removeEventListener("pointermove", deplacer);
      document.removeEventListener("pointerup", lacher);
      if (bouge) { this.changement(); return; }
      if (!poignee && o.t !== "image" && (dejaChoisi || (o.role !== "libre" && !this.texteDe(o.html).trim()))) this.editer(id, ev);
    };
    document.addEventListener("pointermove", deplacer);
    document.addEventListener("pointerup", lacher);
  }
  placerObjet(o) { const n = this.noeudObjet(o.id); if (n) this.positionner(n, o); }

  /** Modifier le texte d'un objet (curseur au point cliqué, sinon à la fin). */
  editer(id, ev) {
    const o = this.objet(id);
    if (!o || o.t === "image" || this.verrou) return;
    this.quitterEdition();
    this.selectionner(id);
    const n = this.noeudObjet(id);
    const txt = n.querySelector(".ad-txt");
    n.classList.add("ad-edition");
    delete n.dataset.invite;
    if (!txt.firstElementChild) txt.innerHTML = o.role === "contenu" ? '<p data-puce="1" data-niv="0"><br></p>' : "<p><br></p>";
    txt.contentEditable = "true";
    txt.spellcheck = true;
    txt.setAttribute("lang", "fr-BE");
    this.edition = id;
    this.memoriser();
    txt.oninput = () => { this.normaliser(txt, o); this.synchroniser(o, txt); };
    txt.onpaste = (e) => { e.preventDefault(); const t = (e.clipboardData || window.clipboardData).getData("text/plain"); this.memoriser(); document.execCommand("insertText", false, t); };
    txt.ondrop = (e) => e.preventDefault();
    txt.focus({ preventScroll: true });
    let r = null;
    if (ev && document.caretRangeFromPoint) { r = document.caretRangeFromPoint(ev.clientX, ev.clientY); if (r && !txt.contains(r.startContainer)) r = null; }
    if (!r) { r = document.createRange(); r.selectNodeContents(txt.lastElementChild || txt); r.collapse(false); }
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    this.plage = r.cloneRange();
    this.majRuban();
  }

  quitterEdition() {
    if (!this.edition) return;
    const o = this.objet(this.edition), n = this.noeudObjet(this.edition);
    this.edition = null;
    if (n) {
      const txt = n.querySelector(".ad-txt");
      txt.contentEditable = "false";
      n.classList.remove("ad-edition");
      if (o) { this.normaliser(txt, o); this.synchroniser(o, txt); }
      if (o && !this.texteDe(o.html).trim()) { o.html = ""; txt.innerHTML = ""; if (INVITES[o.role]) n.dataset.invite = INVITES[o.role]; else if (o.t === "texte") n.dataset.invite = "Zone de texte"; }
    }
    this.plage = null;
    const s = getSelection(); if (s.rangeCount && n && n.contains(s.getRangeAt(0).startContainer)) s.removeAllRanges();
  }

  /** Remet le texte en forme propre : des <p> (jamais de <div> ni de texte nu), polices et gras en styles. */
  normaliser(txt, o) {
    [...txt.childNodes].forEach((n) => {
      if (n.nodeType === 3) { if (n.data.trim()) { const p = el("p"); n.replaceWith(p); p.append(n); } else n.remove(); }
      else if (n.nodeType === 1 && n.tagName === "DIV") { const p = el("p"); [...n.attributes].forEach((a) => p.setAttribute(a.name, a.value)); p.append(...n.childNodes); n.replaceWith(p); }
      else if (n.nodeType === 1 && n.tagName === "BR") { const p = el("p", {}, el("br")); n.replaceWith(p); }
      else if (n.nodeType === 1 && (n.tagName === "UL" || n.tagName === "OL")) { const ps = [...n.querySelectorAll("li")].map((li) => { const p = el("p", { dataset: { puce: "1", niv: "0" } }); p.append(...li.childNodes); return p; }); n.replaceWith(...ps); }
      else if (n.nodeType === 1 && n.tagName === "SPAN") { const p = el("p"); n.replaceWith(p); p.append(n); }
    });
    txt.querySelectorAll("font").forEach((f) => {
      const s = el("span");
      if (f.getAttribute("face")) s.style.fontFamily = f.getAttribute("face");
      if (f.getAttribute("color")) s.style.color = f.getAttribute("color");
      if (f.style.cssText) s.style.cssText += f.style.cssText;
      s.append(...f.childNodes); f.replaceWith(s);
    });
    [["b, strong", "font-weight:bold"], ["i, em", "font-style:italic"], ["u", "text-decoration:underline"], ["s, strike", "text-decoration:line-through"]].forEach(([sel, st]) =>
      txt.querySelectorAll(sel).forEach((x) => { const s = el("span", { style: st }); s.append(...x.childNodes); x.replaceWith(s); }));
    if (o && o.role === "titre") txt.querySelectorAll("p[data-puce]").forEach((p) => { delete p.dataset.puce; delete p.dataset.niv; });
  }

  synchroniser(o, txt) {
    if (this.memoriserBientot) { this.memoriserBientot = false; this.memoriser(); }
    o.html = nettoyerHtml(txt.innerHTML);
    this.changement();
  }

  /** Les commandes de texte agissent sur la sélection en cours ou, si une zone est seulement sélectionnée, sur tout son texte. */
  avecTexte(fn) {
    if (this.verrou) return false;
    if (this.edition) {
      const txt = this.zoneEdition();
      const sel = getSelection();
      const vivante = sel.rangeCount && txt.contains(sel.getRangeAt(0).commonAncestorContainer);
      txt.focus({ preventScroll: true });
      if (!vivante && this.plage) { sel.removeAllRanges(); sel.addRange(this.plage); } // la sélection en cours prime sur celle mémorisée
      this.memoriser();
      fn(txt, false);
      const o = this.objet(this.edition); this.normaliser(txt, o); this.synchroniser(o, txt);
      const s = getSelection(); if (s.rangeCount) this.plage = s.getRangeAt(0).cloneRange();
      this.majRuban();
      return true;
    }
    const o = this.objet();
    if (!o || o.t === "image") { this.message(o ? "Une image n'a pas de texte : sélectionne une zone de texte." : "Sélectionne d'abord une zone de texte (clic sur son bord), ou le texte à modifier."); return false; }
    if (!this.texteDe(o.html).trim()) { this.message("Cette zone est vide : écris d'abord du texte."); return false; }
    const n = this.noeudObjet(o.id), txt = n.querySelector(".ad-txt");
    this.memoriser();
    txt.contentEditable = "true";
    txt.focus({ preventScroll: true });
    const r = document.createRange(); r.selectNodeContents(txt);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    fn(txt, true);
    s.removeAllRanges();
    txt.contentEditable = "false";
    this.normaliser(txt, o); this.synchroniser(o, txt);
    this.noeud.focus({ preventScroll: true });
    this.majRuban();
    return true;
  }
  parasSelection(txt, tout) {
    const ps = [...txt.querySelectorAll("p")];
    if (tout) return ps;
    const s = getSelection();
    if (!s.rangeCount) return [];
    const r = s.getRangeAt(0);
    const choisis = ps.filter((p) => r.intersectsNode(p));
    return choisis.length ? choisis : ps.slice(-1);
  }

  /** Sélectionne la première occurrence d'un texte, dans la diapositive affichée (démonstrations, tests). */
  selectionnerTexte(texte) {
    const cible = String(texte).toLowerCase();
    const o = this.diapo.objets.find((x) => x.t !== "image" && this.texteDe(x.html).toLowerCase().includes(cible));
    if (!o) return false;
    this.editer(o.id);
    const txt = this.zoneEdition();
    const marcheur = document.createTreeWalker(txt, NodeFilter.SHOW_TEXT);
    const noeuds = []; let plat = "";
    while (marcheur.nextNode()) { noeuds.push([marcheur.currentNode, plat.length]); plat += marcheur.currentNode.data; }
    const i = plat.toLowerCase().indexOf(cible);
    if (i < 0) return false;
    const pos = (k) => { for (let j = noeuds.length - 1; j >= 0; j--) if (noeuds[j][1] <= k) return [noeuds[j][0], k - noeuds[j][1]]; return [noeuds[0][0], 0]; };
    const [n1, o1] = pos(i), [n2, o2] = pos(i + cible.length - 1);
    const r = document.createRange(); r.setStart(n1, o1); r.setEnd(n2, o2 + 1);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    this.plage = r.cloneRange(); this.majRuban();
    return true;
  }
  /** Sélectionne l'objet (cadre) qui contient un texte, ou l'image demandée (démonstrations, tests). */
  selectionnerObjet(texte) {
    const cible = String(texte).toLowerCase();
    const o = this.diapo.objets.find((x) => (x.t === "image" && x.src === texte) || (x.t !== "image" && this.texteDe(x.html).toLowerCase().includes(cible))) ||
      this.diapo.objets.find((x) => x.role === texte || x.forme === texte);
    if (!o) return false;
    this.quitterEdition(); this.selectionner(o.id);
    return true;
  }

  // ======================================================================================================== Commandes
  cmd(nom, valeur = null) {
    this.avecTexte(() => {
      try { document.execCommand("styleWithCSS", false, true); } catch (e) { /* ignore */ }
      document.execCommand(nom, false, valeur);
    });
  }
  police(nom) { if (POLICES[nom]) this.cmd("fontName", POLICES[nom]); }
  taille(pt) {
    if (!isFinite(pt) || pt < 6 || pt > 200) { this.message("Choisis une taille entre 6 et 200."); return; }
    this.avecTexte((txt) => {
      try { document.execCommand("styleWithCSS", false, true); } catch (e) { /* ignore */ }
      document.execCommand("fontSize", false, "7");
      txt.querySelectorAll("span, font").forEach((s) => {
        if (s.style.fontSize === "xxx-large" || s.style.fontSize === "-webkit-xxx-large" || s.getAttribute("size") === "7") { s.style.fontSize = `${pt}pt`; s.removeAttribute("size"); }
      });
    });
  }
  tailleSuivante(sens) {
    const actuelle = this.tailleActuelle() || 24;
    return sens > 0 ? (TAILLES.find((t) => t > actuelle) || actuelle + 4) : ([...TAILLES].reverse().find((t) => t < actuelle) || Math.max(6, actuelle - 2));
  }
  tailleActuelle() {
    const n = this.noeudCourant();
    return n ? Math.round(parseFloat(getComputedStyle(n).fontSize) * 0.75) : 0;
  }
  couleur(h) {
    if (h) { this.cmd("foreColor", h); return; }
    this.avecTexte((txt, tout) => { // couleur du thème : on retire les couleurs posées à la main
      const ps = this.parasSelection(txt, tout);
      ps.forEach((p) => p.querySelectorAll("span").forEach((s) => { s.style.color = ""; }));
    });
  }
  puces() {
    this.avecTexte((txt, tout) => {
      const o = this.objet(this.edition || this.choix);
      if (o && o.role === "titre") { this.message("Un titre n'a pas de puces."); return; }
      const ps = this.parasSelection(txt, tout);
      const mettre = !ps.every((p) => p.dataset.puce === "1");
      ps.forEach((p) => { if (mettre) { p.dataset.puce = "1"; p.dataset.niv = p.dataset.niv || "0"; } else delete p.dataset.puce; });
    });
  }
  niveau(sens) {
    this.avecTexte((txt, tout) => {
      this.parasSelection(txt, tout).forEach((p) => { const n = Math.max(0, Math.min(4, (Number(p.dataset.niv) || 0) + sens)); if (n) p.dataset.niv = String(n); else p.dataset.niv = "0"; });
    });
  }
  aligner(sens) { this.avecTexte((txt, tout) => this.parasSelection(txt, tout).forEach((p) => { p.style.textAlign = ALIGN_CSS[sens]; })); }

  // --------------------------------------------------------------------------------------------------- Diapositives
  allerA(i) {
    if (!this.doc.diapos.length) return;
    i = Math.max(0, Math.min(this.doc.diapos.length - 1, i));
    this.quitterEdition();
    if (i === this.courante && this.scene.firstChild) { this.majEtat(); return; }
    this.courante = i; this.choix = null;
    this.dessinerTout();
  }
  nouvelleDiapo(disp = "titre-contenu") {
    if (this.verrou) return;
    this.quitterEdition(); this.memoriser();
    const d = depuisPlan({ diapos: [{ disp }] }).diapos[0];
    if (this.diapo) d.trans = "aucune";
    this.doc.diapos.splice(this.courante + 1, 0, d);
    this.courante = Math.min(this.courante + 1, this.doc.diapos.length - 1); this.choix = null;
    this.dessinerTout(); this.changement();
    this.message(`Nouvelle diapositive « ${DISPOSITIONS[disp].nom} » ajoutée.`);
  }
  dupliquer() {
    if (this.verrou || !this.diapo) return;
    this.quitterEdition(); this.memoriser();
    const copie = JSON.parse(JSON.stringify(this.diapo));
    copie.id = nouvelId(); copie.objets.forEach((o) => { o.id = nouvelId(); });
    this.doc.diapos.splice(this.courante + 1, 0, copie);
    this.courante++; this.choix = null;
    this.dessinerTout(); this.changement();
  }
  supprimerDiapo() {
    if (this.verrou || !this.diapo) return;
    if (this.doc.diapos.length === 1) { this.message("Une présentation garde au moins une diapositive."); return; }
    this.quitterEdition(); this.memoriser();
    this.doc.diapos.splice(this.courante, 1);
    this.courante = Math.min(this.courante, this.doc.diapos.length - 1); this.choix = null;
    this.dessinerTout(); this.changement();
  }
  deplacerDiapo(de, vers) {
    if (this.verrou) return;
    const n = this.doc.diapos.length;
    if (de < 0 || de >= n || vers < 0 || vers >= n || de === vers) return;
    this.quitterEdition(); this.memoriser();
    const [d] = this.doc.diapos.splice(de, 1);
    this.doc.diapos.splice(vers, 0, d);
    this.courante = vers; this.choix = null;
    this.dessinerTout(); this.changement();
  }
  disposition(disp) {
    if (this.verrou || !this.diapo || !DISPOSITIONS[disp]) return;
    this.quitterEdition(); this.memoriser();
    const d = this.diapo;
    const anciens = d.objets.filter((o) => o.role !== "libre");
    const libres = d.objets.filter((o) => o.role === "libre");
    const pris = new Set();
    const objets = DISPOSITIONS[disp].zones.map(([role, x, y, l, h]) => {
      // on garde le texte : titre → titre ; sous-titre et contenus → première zone libre de texte
      const ancien = anciens.find((o) => !pris.has(o) && (o.role === role || (role !== "titre" && o.role !== "titre")));
      if (ancien) pris.add(ancien);
      let html = ancien ? ancien.html : "";
      if (ancien && role === "contenu" && ancien.role !== "contenu") html = html.replace(/<p(?![^>]*data-puce)/g, '<p data-puce="1" data-niv="0"');
      if (ancien && role !== "contenu") html = html.replace(/ data-puce="1"/g, "");
      return { id: ancien ? ancien.id : nouvelId(), t: "texte", role, x, y, l, h, html, anim: ancien ? ancien.anim : null };
    });
    // un texte qui n'a plus de place devient une zone de texte libre (rien ne se perd)
    anciens.filter((o) => !pris.has(o) && this.texteDe(o.html).trim()).forEach((o) => libres.push({ ...o, role: "libre" }));
    d.disp = disp; d.objets = objets.concat(libres);
    this.choix = null;
    this.dessinerTout(); this.changement();
  }
  masquer() {
    if (this.verrou || !this.diapo) return;
    this.memoriser(); this.diapo.masquee = !this.diapo.masquee;
    this.dessinerVolet(); this.majRuban(); this.changement();
    this.message(this.diapo.masquee ? "Diapositive masquée : elle sera sautée pendant le diaporama." : "La diapositive n'est plus masquée.");
  }

  // ----------------------------------------------------------------------------------------------------- Objets
  ajouterObjet(o) {
    if (this.verrou || !this.diapo) return null;
    this.quitterEdition(); this.memoriser();
    o.id = nouvelId(); o.anim = null;
    this.diapo.objets.push(o);
    this.dessinerScene(); this.selectionner(o.id); this.changement();
    return o;
  }
  insererZoneTexte() { const o = this.ajouterObjet({ t: "texte", role: "libre", x: 30, y: 40, l: 40, h: 14, html: "" }); if (o) this.editer(o.id); }
  insererImage(src) { this.ajouterObjet({ t: "image", role: "libre", x: 62, y: 30, l: 22, h: 39, src }); }
  insererForme(forme) { this.ajouterObjet({ t: "forme", role: "libre", forme, x: 35, y: 35, l: 30, h: 30, html: "", rempl: "" }); this.message("Forme ajoutée : double-clique dessus pour y écrire."); }
  supprimerObjet() {
    const o = this.objet();
    if (!o || this.verrou) return;
    this.memoriser();
    if (o.role !== "libre") { o.html = ""; o.anim = null; this.message("Le texte de l'espace réservé est effacé (l'espace réservé reste)."); }
    else this.diapo.objets = this.diapo.objets.filter((x) => x !== o);
    this.choix = null; this.dessinerScene(); this.changement();
  }
  remplissage(h) {
    const o = this.objet();
    if (!o || o.t !== "forme") { this.message("Sélectionne d'abord une forme."); return; }
    this.memoriser(); o.rempl = h || ""; this.dessinerScene(); this.changement();
  }
  plan(sens) {
    const o = this.objet();
    if (!o) { this.message("Sélectionne d'abord un objet."); return; }
    this.memoriser();
    const liste = this.diapo.objets.filter((x) => x !== o);
    this.diapo.objets = sens > 0 ? liste.concat([o]) : [o].concat(liste);
    this.dessinerScene(); this.changement();
  }

  // ------------------------------------------------------------------------------------------- Création, transitions
  choisirTheme(k) {
    if (!THEMES[k]) return;
    this.quitterEdition(); this.memoriser();
    this.doc.theme = k;
    this.dessinerTout(); this.changement();
    this.message(`Thème « ${THEMES[k].nom} » appliqué à toutes les diapositives.`);
  }
  fond(h, partout) {
    if (!this.diapo) return;
    this.memoriser();
    (partout ? this.doc.diapos : [this.diapo]).forEach((d) => { d.fond = h || ""; });
    this.dessinerTout(); this.changement();
    if (partout) this.message("Arrière-plan appliqué à toutes les diapositives.");
  }
  transition(k, partout) {
    if (!this.diapo || !TRANSITIONS.some(([x]) => x === k)) return;
    this.memoriser();
    (partout ? this.doc.diapos : [this.diapo]).forEach((d) => { d.trans = k; });
    this.dessinerVolet(); this.majRuban(); this.changement();
    if (partout) this.message("Transition appliquée à toutes les diapositives.");
    else if (k !== "aucune") this.jouerTransition();
  }
  auto(secondes) { if (!this.diapo) return; this.memoriser(); this.diapo.auto = secondes > 0 ? Math.round(secondes) : 0; this.majRuban(); this.changement(); }
  animer(effet) {
    const o = this.objet(this.edition || this.choix);
    if (!o) { this.message("Sélectionne d'abord l'objet à animer (clic sur son bord)."); return; }
    this.memoriser();
    if (!effet) o.anim = null;
    else if (o.anim) o.anim.e = effet;
    else o.anim = { e: effet, ordre: Math.max(0, ...this.diapo.objets.filter((x) => x.anim).map((x) => x.anim.ordre + 1)), decl: "clic" };
    this.renumeroter();
    const id = o.id; this.quitterEdition(); this.dessinerScene(); this.selectionner(id); this.changement();
    if (effet) this.jouerAnimations(id);
  }
  declencheur(d) {
    const o = this.objet(this.edition || this.choix);
    if (!o || !o.anim) { this.message("Ajoute d'abord une animation à cet objet."); this.majRuban(); return; }
    this.memoriser(); o.anim.decl = d;
    const id = o.id; this.dessinerScene(); this.selectionner(id); this.changement();
  }
  ordreAnim(sens) {
    const o = this.objet(this.edition || this.choix);
    if (!o || !o.anim) { this.message("Sélectionne un objet animé."); return; }
    const anims = this.diapo.objets.filter((x) => x.anim).sort((a, b) => a.anim.ordre - b.anim.ordre);
    const i = anims.indexOf(o), j = i + sens;
    if (j < 0 || j >= anims.length) return;
    this.memoriser();
    [anims[i], anims[j]] = [anims[j], anims[i]];
    anims.forEach((x, k) => { x.anim.ordre = k; });
    const id = o.id; this.dessinerScene(); this.selectionner(id); this.changement();
  }
  renumeroter() { this.diapo.objets.filter((x) => x.anim).sort((a, b) => a.anim.ordre - b.anim.ordre).forEach((x, k) => { x.anim.ordre = k; }); }
  ecrireNotes(texte) { if (!this.diapo || this.verrou) return; this.memoriser(); this.diapo.notes = String(texte).slice(0, 3000); this.notes.value = this.diapo.notes; this.changement(); }
  basculerNotes() { this.notes.hidden = !this.notes.hidden; this.boutonNotes.classList.toggle("actif", !this.notes.hidden); requestAnimationFrame(() => this.ajuster()); }
  vue(v) {
    this.quitterEdition();
    this.trieuse.hidden = v !== "trieuse";
    this.centre.hidden = this.volet.hidden = v === "trieuse";
    this.boutonNormal.classList.toggle("actif", v !== "trieuse"); this.boutonTrieuse.classList.toggle("actif", v === "trieuse");
    if (v === "trieuse") this.dessinerTrieuse(); else requestAnimationFrame(() => { this.ajuster(); this.dessinerVolet(); });
  }

  /** Aperçu dans l'éditeur : la transition de la diapositive affichée. */
  jouerTransition() {
    const d = this.scene.firstElementChild;
    if (!d || !this.diapo || this.diapo.trans === "aucune") return;
    d.classList.remove(...TRANSITIONS.map(([k]) => "ad-tr-" + k));
    void d.offsetWidth;
    d.classList.add("ad-tr-" + this.diapo.trans);
  }
  /** Aperçu dans l'éditeur : les animations de la diapositive, dans l'ordre (ou celle d'un seul objet). */
  async jouerAnimations(seul) {
    const anims = this.diapo.objets.filter((x) => x.anim && (!seul || x.id === seul)).sort((a, b) => a.anim.ordre - b.anim.ordre);
    const jeton = (this.jetonApercu = (this.jetonApercu || 0) + 1);
    anims.forEach((o) => this.noeudObjet(o.id)?.classList.add("ad-a-venir"));
    for (const o of anims) {
      if (jeton !== this.jetonApercu) return;
      await attendre(o.anim.decl === "avec" ? 0 : 450);
      const n = this.noeudObjet(o.id);
      if (n) { n.classList.remove("ad-a-venir"); n.classList.add("ad-an-" + o.anim.e); setTimeout(() => n.classList.remove("ad-an-" + o.anim.e), 900); }
    }
  }

  // ======================================================================================================= Diaporama
  lancerDiaporama(depuis = 0) {
    if (this.diaporama) return;
    this.quitterEdition(); this.fermerMenus();
    const visibles = this.doc.diapos.map((d, i) => i).filter((i) => !this.doc.diapos[i].masquee);
    if (!visibles.length) { this.message("Toutes les diapositives sont masquées."); return; }
    const fond = el("div", { className: "ad-diaporama", role: "dialog", "aria-label": "Diaporama", tabIndex: 0 });
    const scene = el("div", { className: "ad-diaporama-scene" });
    const aide = el("div", { className: "ad-diaporama-aide" }, "Clic ou → : suivant · ← : précédent · Échap : quitter");
    const quitter = el("button", { type: "button", className: "ad-diaporama-quitter", title: "Quitter le diaporama (Échap)", "aria-label": "Quitter le diaporama" }, "✕");
    fond.append(scene, aide, quitter);
    document.body.append(fond);
    const etat = { liste: visibles, pos: Math.max(0, visibles.findIndex((i) => i >= depuis)), etape: 0, groupes: [], minuteur: null, fin: false };
    if (etat.pos < 0) etat.pos = 0;
    const echelle = () => Math.min(fond.clientWidth / L, fond.clientHeight / H);
    const afficher = (pos, avecTransition) => {
      clearTimeout(etat.minuteur);
      etat.fin = pos >= etat.liste.length;
      etat.pos = pos;
      if (etat.fin) { scene.replaceChildren(el("div", { className: "ad-diaporama-fin" }, "Fin du diaporama. Cliquez pour quitter.")); scene.style.transform = ""; return; }
      const d = this.doc.diapos[etat.liste[pos]];
      const n = this.dessinerDiapo(d, { anime: true });
      n.classList.add("ad-diapo-plein");
      scene.replaceChildren(n);
      scene.style.transform = `translate(-50%, -50%) scale(${echelle()})`;
      if (avecTransition && d.trans !== "aucune") n.classList.add("ad-tr-" + d.trans);
      // groupes d'animations : un clic lance un groupe (avec / après la précédente suivent dans le même groupe)
      const anims = d.objets.filter((o) => o.anim && (o.t === "image" || this.texteDe(o.html).trim())).sort((a, b) => a.anim.ordre - b.anim.ordre);
      etat.groupes = [];
      anims.forEach((o, i) => { if (i === 0 || o.anim.decl === "clic") etat.groupes.push([]); etat.groupes[etat.groupes.length - 1].push(o); });
      etat.etape = 0;
      if (anims.length && anims[0].anim.decl !== "clic") jouerGroupe(); // la première démarre seule
      else programmerAuto(d);
    };
    const programmerAuto = (d) => { if (d.auto > 0 && etat.etape >= etat.groupes.length) etat.minuteur = setTimeout(() => suivant(), d.auto * 1000); };
    const jouerGroupe = async () => {
      const groupe = etat.groupes[etat.etape++];
      const d = this.doc.diapos[etat.liste[etat.pos]];
      for (const o of groupe) {
        if (o.anim.decl === "apres") await attendre(mouvementReduit() ? 50 : 650);
        const n = scene.querySelector(`.ad-obj[data-id="${o.id}"]`);
        if (n) { n.classList.remove("ad-a-venir"); n.classList.add("ad-an-" + o.anim.e); }
      }
      programmerAuto(d);
    };
    const suivant = () => {
      if (etat.fin) { fermer(); return; }
      if (etat.etape < etat.groupes.length) { jouerGroupe(); return; }
      afficher(etat.pos + 1, true);
    };
    const precedent = () => { if (etat.pos > 0 || etat.fin) afficher(etat.fin ? etat.liste.length - 1 : etat.pos - 1, false); };
    const touche = (e) => {
      if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter", "n"].includes(e.key)) { e.preventDefault(); suivant(); }
      else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace", "p"].includes(e.key)) { e.preventDefault(); precedent(); }
      else if (e.key === "Escape") { e.preventDefault(); fermer(); }
      else if (e.key === "Home") { e.preventDefault(); afficher(0, false); }
    };
    const redim = () => { if (!etat.fin) scene.style.transform = `translate(-50%, -50%) scale(${echelle()})`; };
    const fermer = () => {
      clearTimeout(etat.minuteur);
      document.removeEventListener("keydown", touche, true);
      window.removeEventListener("resize", redim);
      fond.remove(); this.diaporama = null;
      if (!etat.fin && etat.liste[etat.pos] !== undefined) this.allerA(etat.liste[etat.pos]);
      this.noeud.focus({ preventScroll: true });
    };
    fond.addEventListener("click", (e) => { if (e.target === quitter) fermer(); else suivant(); });
    fond.addEventListener("contextmenu", (e) => { e.preventDefault(); precedent(); });
    document.addEventListener("keydown", touche, true);
    window.addEventListener("resize", redim);
    this.diaporama = { fermer, suivant, precedent, etat };
    fond.focus();
    afficher(etat.pos, true);
  }

  imprimer() {
    const zone = el("div", { className: "ad-impression" }, ...this.doc.diapos.filter((d) => !d.masquee).map((d) => el("div", { className: "ad-impression-page" }, this.dessinerDiapo(d))));
    document.body.append(zone);
    document.body.classList.add("ad-imprime");
    const fin = () => { document.body.classList.remove("ad-imprime"); zone.remove(); window.removeEventListener("afterprint", fin); };
    window.addEventListener("afterprint", fin);
    try { window.print(); } catch (e) { /* ignore */ }
    setTimeout(fin, 1500);
  }

  // ==================================================================================================== Menu contextuel
  menuContextuel(e, quoi) {
    this.fermerContextuel();
    const item = (txt, action, cmd = "") => this.b(txt, txt, () => { this.fermerContextuel(); action(); }, { className: "ad-menu-item", cmd });
    const items = quoi === "diapo" ? [
      item("🗔 Nouvelle diapositive", () => this.nouvelleDiapo("titre-contenu"), "ctx-nouvelle"),
      item("⧉ Dupliquer la diapositive", () => this.dupliquer(), "ctx-dupliquer"),
      item("🗑 Supprimer la diapositive", () => this.supprimerDiapo(), "ctx-supprimer"),
      item(this.diapo.masquee ? "👁 Afficher la diapositive" : "🚫 Masquer la diapositive", () => this.masquer(), "ctx-masquer"),
      item("▲ Monter", () => this.deplacerDiapo(this.courante, this.courante - 1), "ctx-monter"),
      item("▼ Descendre", () => this.deplacerDiapo(this.courante, this.courante + 1), "ctx-descendre"),
    ] : [
      item("✎ Modifier le texte", () => this.editer(this.choix), "ctx-modifier"),
      item("⬆ Mettre au premier plan", () => this.plan(1)),
      item("⬇ Mettre à l'arrière-plan", () => this.plan(-1)),
      item("🗑 Supprimer", () => this.supprimerObjet(), "ctx-supprimer-objet"),
    ];
    const m = el("div", { className: "ad-contextuel", role: "menu" }, ...items);
    this.noeud.append(m);
    const cadre = this.noeud.getBoundingClientRect();
    m.style.left = `${Math.max(4, Math.min(e.clientX - cadre.left, cadre.width - m.offsetWidth - 4))}px`;
    m.style.top = `${Math.max(4, Math.min(e.clientY - cadre.top, cadre.height - m.offsetHeight - 4))}px`;
    this.contextuel = m;
  }
  fermerContextuel() { if (this.contextuel) { this.contextuel.remove(); this.contextuel = null; } }

  message(t) { this.etatMessage.textContent = t; clearTimeout(this.minuteMessage); this.minuteMessage = setTimeout(() => { this.etatMessage.textContent = ""; }, 5000); }
  enregistrer() { this.onChange(true); this.message("Présentation enregistrée ✔"); this.titreDoc.textContent = `${this.nom} — AstroDiapo`; }

  // ======================================================================================================== État
  noeudCourant() {
    const s = getSelection();
    const zone = this.zoneEdition();
    if (zone && s.rangeCount) { const n = s.getRangeAt(0).startContainer; if (zone.contains(n)) return n.nodeType === 1 ? n : n.parentElement; }
    const o = this.objet();
    if (o && o.t !== "image") { const n = this.noeudObjet(o.id); return n && (n.querySelector(".ad-txt span, .ad-txt p") || n.querySelector(".ad-txt")); }
    return null;
  }
  majRuban() {
    if (!this.boutons) return;
    const n = this.noeudCourant();
    const enTexte = !!n;
    if (n) {
      const cs = getComputedStyle(n);
      const deco = (val) => { for (let x = n; x && !x.classList?.contains("ad-txt"); x = x.parentElement) if (getComputedStyle(x).textDecorationLine.includes(val)) return true; return false; };
      this.boutons.gras.classList.toggle("actif", Number(cs.fontWeight) >= 600);
      this.boutons.italique.classList.toggle("actif", cs.fontStyle === "italic");
      this.boutons.souligne.classList.toggle("actif", deco("underline"));
      this.boutons.barre.classList.toggle("actif", deco("line-through"));
      this.selPolice.value = policeDe(cs.fontFamily);
      if (document.activeElement !== this.selTaille) this.selTaille.value = String(Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2).replace(".", ",");
      const p = n.closest("p");
      const al = p ? ALIGN[getComputedStyle(p).textAlign] || "gauche" : "gauche";
      ["gauche", "centre", "droite", "justifie"].forEach((k) => this.boutons[k].classList.toggle("actif", k === al));
      this.boutons.puces.classList.toggle("actif", !!p && p.dataset.puce === "1");
    } else ["gras", "italique", "souligne", "barre", "gauche", "centre", "droite", "justifie", "puces"].forEach((k) => this.boutons[k].classList.remove("actif"));
    this.noeud.classList.toggle("ad-sans-texte", !enTexte);
    const d = this.diapo;
    if (d) {
      this.galerieTransitions.querySelectorAll(".ad-trans").forEach((x) => x.classList.toggle("actif", x.dataset.cmd === "trans-" + d.trans));
      this.caseAuto.checked = d.auto > 0; if (d.auto > 0) this.champAuto.value = d.auto;
      this.boutons.masquer.classList.toggle("actif", !!d.masquee);
    }
    this.galerieThemes.querySelectorAll(".ad-theme").forEach((x) => x.classList.toggle("actif", x.dataset.cmd === "theme-" + this.doc.theme));
    const o = this.objet(this.edition || this.choix);
    this.galerieEffets.querySelectorAll(".ad-effet").forEach((x) => x.classList.toggle("actif", !!o && (o.anim ? x.dataset.cmd === "anim-" + o.anim.e : x.dataset.cmd === "anim-aucune")));
    this.selDecl.value = o && o.anim ? o.anim.decl : "clic";
    this.selDecl.disabled = this.verrou || !(o && o.anim);
  }
  majEtat() { const n = this.doc.diapos.length; this.etatDiapo.textContent = n ? `Diapositive ${this.courante + 1} sur ${n}` : "Aucune diapositive"; }

  changement() {
    if (this.memoriserBientot) { this.memoriserBientot = false; this.memoriser(); }
    this.titreDoc.textContent = `${this.nom}* — AstroDiapo`;
    this.rafraichirMiniature();
    this.majEtat();
    this.onChange(false);
  }

  // ======================================================================================================= Historique
  instantane() { return JSON.stringify({ d: this.doc, c: this.courante }); }
  memoriser(initial) {
    const s = this.instantane();
    if (this.historique[this.historique.length - 1] === s) return;
    this.historique.push(s);
    if (this.historique.length > 80) this.historique.shift();
    if (!initial) this.futur = [];
  }
  revenir(depuis, vers) {
    this.quitterEdition();
    const actuel = this.instantane();
    let s = depuis.pop();
    if (s === actuel) s = depuis.pop();
    if (!s) return;
    vers.push(actuel);
    const o = JSON.parse(s);
    this.doc = o.d; this.courante = o.c; this.choix = null;
    this.dessinerTout();
    this.titreDoc.textContent = `${this.nom}* — AstroDiapo`;
    this.onChange(false);
  }
  annuler() { if (this.verrou) return; this.revenir(this.historique, this.futur); }
  retablir() { if (this.verrou) return; this.revenir(this.futur, this.historique); }

  // ================================================================================================ Lecture du modèle
  /** Modèle de la présentation envoyé au serveur (voir TheorieEngine.nettoyerDiaporama) : valeurs réelles affichées. */
  modele() {
    if (this.edition) { const o = this.objet(this.edition), txt = this.zoneEdition(); if (o && txt) { this.normaliser(txt, o); o.html = nettoyerHtml(txt.innerHTML); } }
    const t = this.theme;
    this.mesure.replaceChildren();
    const diapos = this.doc.diapos.map((d) => {
      const n = this.dessinerDiapo(d);
      this.mesure.replaceChildren(n);
      const objets = d.objets.map((o) => {
        const r = { t: o.t, role: o.role, x: o.x, y: o.y, l: o.l, h: o.h };
        if (o.anim) r.anim = { ...o.anim };
        if (o.t === "image") { r.src = o.src; return r; }
        if (o.t === "forme") { r.forme = o.forme; r.rempl = o.rempl || t.accent; }
        const noeud = n.querySelector(`.ad-obj[data-id="${o.id}"] .ad-txt`);
        r.paras = noeud ? [...noeud.querySelectorAll("p")].map((p) => ({ niv: Number(p.dataset.niv) || 0, puce: p.dataset.puce === "1" ? 1 : 0, al: ALIGN[getComputedStyle(p).textAlign] || "gauche", runs: this.runsDe(p) })) : [];
        return r;
      });
      return { disp: d.disp, fond: d.fond || t.fond, trans: d.trans, auto: d.auto || 0, masquee: d.masquee ? 1 : 0, notes: d.notes || "", objets };
    });
    this.mesure.replaceChildren();
    return { theme: this.doc.theme, diapos };
  }
  runsDe(p) {
    const runs = [];
    const marcheur = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    while (marcheur.nextNode()) {
      const n = marcheur.currentNode;
      if (!n.data) continue;
      const e = n.parentElement;
      const cs = getComputedStyle(e);
      const r = { x: n.data.replace(/ /g, " ") };
      if (Number(cs.fontWeight) >= 600) r.g = 1;
      if (cs.fontStyle === "italic") r.i = 1;
      for (let x = e; x; x = x.parentElement) {
        const dl = getComputedStyle(x).textDecorationLine;
        if (dl.includes("underline")) r.s = 1;
        if (dl.includes("line-through")) r.b = 1;
        if (x === p) break;
      }
      r.p = policeDe(cs.fontFamily);
      r.z = Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2;
      r.c = hex(cs.color) || "#000000";
      const prec = runs[runs.length - 1];
      if (prec && ["g", "i", "s", "b", "p", "z", "c"].every((k) => prec[k] === r[k])) prec.x += r.x; else runs.push(r);
    }
    return runs;
  }

  /** Reconstruit la présentation à partir d'un modèle (brouillon gardé sur le PC ou dans le classeur). */
  restaurer(m) {
    if (!m || typeof m !== "object" || !Array.isArray(m.diapos) || !m.diapos.length) return;
    const theme = THEMES[m.theme] ? m.theme : "neutre";
    const t = THEMES[theme];
    const taillesDefaut = { titre: 40, soustitre: 24, contenu: 28, libre: 18 };
    const span = (r, o, niv) => {
      const st = [];
      if (r.g) st.push("font-weight:bold"); else if (o.role === "titre" || o.t === "forme") st.push("font-weight:normal");
      if (r.i) st.push("font-style:italic");
      const deco = [r.s ? "underline" : "", r.b ? "line-through" : ""].filter(Boolean).join(" ");
      if (deco) st.push(`text-decoration:${deco}`);
      const policeDefaut = o.role === "titre" ? t.policeTitre : t.police;
      if (r.p && r.p !== policeDefaut && POLICES[r.p]) st.push(`font-family:${POLICES[r.p]}`);
      const zDefaut = o.role === "contenu" ? [28, 24, 20, 18, 18][niv] || 18 : taillesDefaut[o.role] || 18;
      if (r.z && Math.abs(r.z - zDefaut) > 0.25) st.push(`font-size:${r.z}pt`);
      const cDefaut = o.t === "forme" ? "#ffffff" : o.role === "titre" ? t.titre : t.texte;
      if (r.c && r.c !== cDefaut) st.push(`color:${r.c}`);
      const texte = echapper(r.x);
      return st.length ? `<span style="${st.join(";")}">${texte}</span>` : texte;
    };
    this.doc = { theme, diapos: m.diapos.map((d) => ({
      id: nouvelId(), disp: DISPOSITIONS[d.disp] ? d.disp : "vide", fond: d.fond && d.fond !== t.fond ? d.fond : "", trans: TRANSITIONS.some(([k]) => k === d.trans) ? d.trans : "aucune",
      auto: Number(d.auto) || 0, masquee: !!d.masquee, notes: String(d.notes || ""),
      objets: (d.objets || []).map((o) => ({ id: nouvelId(), t: o.t, role: o.role || "libre", x: o.x, y: o.y, l: o.l, h: o.h, src: o.src, forme: o.forme,
        rempl: o.t === "forme" && o.rempl && o.rempl !== t.accent ? o.rempl : "", anim: o.anim ? { ...o.anim } : null,
        html: (o.paras || []).filter((p) => p.runs && p.runs.length).map((p) => `<p${p.puce ? ` data-puce="1"` : ""}${p.puce || p.niv ? ` data-niv="${p.niv || 0}"` : ""}${p.al && p.al !== "gauche" ? ` style="text-align:${ALIGN_CSS[p.al]}"` : ""}>${p.runs.map((r) => span(r, o, p.niv || 0)).join("")}</p>`).join("") })),
    })) };
    // l'alignement par défaut des titres de diapositive de titre est centré : on ne le force pas
    this.courante = 0; this.choix = null; this.edition = null;
    this.dessinerTout();
    this.historique = []; this.futur = []; this.memoriser(true);
  }

  verrouiller(oui) {
    this.verrou = !!oui;
    this.quitterEdition();
    this.noeud.classList.toggle("ad-verrouille", !!oui);
    this.notes.readOnly = !!oui;
    this.noeud.querySelectorAll(".ad-ruban button, .ad-ruban select, .ad-ruban input, .ad-onglets button, .ad-barre-titre button").forEach((b) => { b.disabled = !!oui; });
    this.dessinerVolet();
  }
  detruire() {
    if (this.diaporama) this.diaporama.fermer();
    document.removeEventListener("selectionchange", this.selectionListener);
    document.removeEventListener("mousedown", this.clicDehors);
    window.removeEventListener("resize", this.redim);
    if (this.observateur) this.observateur.disconnect();
    this.noeud.remove();
  }
}

/** Activité « diaporama » (exercices, formatifs, sommatifs, défis) */
export function activiteDiaporama(t, opts) {
  const hote = el("div", { className: "activite-diaporama" });
  let p = null;
  const api = {
    noeud: hote,
    monter: async () => {
      if (p) return;
      p = new AstroDiapo(hote, { depart: t.depart || null, nom: t.nom || "Présentation1", onChange: () => opts.onChange() });
      api.astrodiapo = p;
      if (window.__astrodiapo === undefined || window.__astrodiapo === null) window.__astrodiapo = p; // tests navigateur
      requestAnimationFrame(() => p.ajuster());
    },
    valeur: () => (p ? p.modele() : null),
    restaurer: (v) => { if (p && v && typeof v === "object" && Array.isArray(v.diapos) && v.diapos.length) p.restaurer(v); },
    verrouiller: (oui) => { if (p) p.verrouiller(oui); },
    reinitialiser: () => { if (p) { p.doc = depuisPlan(t.depart || null); p.courante = 0; p.choix = null; p.dessinerTout(); p.historique = []; p.memoriser(true); } },
    detruire: () => { if (p) { if (window.__astrodiapo === p) window.__astrodiapo = null; p.detruire(); } },
  };
  return api;
}
