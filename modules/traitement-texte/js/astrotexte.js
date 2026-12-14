// astrotexte.js — « AstroTexte », le traitement de texte du module Traitement de texte.
// Interface d'un vrai traitement de texte : barre de titre et accès rapide, ruban à onglets (Fichier, Accueil, Insertion,
// Mise en page, Affichage, onglets contextuels Tableau et Image), règle, page A4 avec marges, en-tête et pied de page,
// barre d'état (pages, mots, langue, zoom). Raccourcis usuels (Ctrl+B ou Ctrl+G, Ctrl+I, Ctrl+U, Ctrl+E/L/R/J, Ctrl+Z/Y,
// Ctrl+Entrée, Ctrl+F, Ctrl+S), reproduction de la mise en forme, rechercher et remplacer, caractères spéciaux.
//   const d = new AstroTexte(hote, { depart: "<p>…</p>", page: { orientation, marges }, onChange, nom: "Lettre" });
//   d.modele() → modèle du document (corrigé par TheorieEngine.verifierDocument) ; d.restaurer(modele)
// Aucun nom réel de logiciel ni de police n'est affiché (règle de la plateforme) : les polices portent des noms inventés.
import { el } from "../../../noyau/js/outils.js";

// Polices : nom affiché → pile CSS (polices présentes sur les PC, jamais affichées)
export const POLICES = {
  "Helvète": "Arial, 'Liberation Sans', Helvetica, sans-serif",
  "Moderne": "'Segoe UI', Calibri, Carlito, 'DejaVu Sans', sans-serif",
  "Romaine": "'Times New Roman', 'Liberation Serif', Times, serif",
  "Garamonde": "Georgia, 'DejaVu Serif', serif",
  "Machine": "'Courier New', 'Liberation Mono', monospace",
  "Ronde": "'Comic Sans MS', 'Comic Neue', 'Chalkboard SE', cursive",
  "Affiche": "Impact, 'Arial Black', 'DejaVu Sans', sans-serif",
};
const PREMIERE = Object.fromEntries(Object.entries(POLICES).map(([n, pile]) => [pile.split(",")[0].replace(/['"]/g, "").trim().toLowerCase(), n]));
const TAILLES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];
// Couleurs : nuancier comme dans un vrai traitement de texte (valeurs hexadécimales vérifiées par le serveur)
export const COULEURS = [
  ["#000000", "Noir"], ["#ffffff", "Blanc"], ["#7f7f7f", "Gris"], ["#1f3864", "Bleu marine"], ["#2e75b6", "Bleu"], ["#c00000", "Rouge foncé"],
  ["#ff0000", "Rouge"], ["#ffc000", "Orange"], ["#ffff00", "Jaune"], ["#92d050", "Vert clair"], ["#00b050", "Vert"], ["#00b0f0", "Bleu clair"], ["#7030a0", "Violet"],
];
export const SURLIGNAGES = [["#ffff00", "Jaune"], ["#00ff00", "Vert vif"], ["#00ffff", "Turquoise"], ["#ff00ff", "Rose"], ["#ffc000", "Orange"], ["#d9d9d9", "Gris clair"]];
const NOM_COULEUR = Object.fromEntries(COULEURS.concat(SURLIGNAGES).map(([h, n]) => [h, n]));
export const nomCouleur = (h) => NOM_COULEUR[h] || h;
const STYLES = [["p", "Normal"], ["h1", "Titre 1"], ["h2", "Titre 2"], ["h3", "Titre 3"]];
const DEFAUTS = { // mise en forme par défaut de chaque style (le reste est de la mise en forme « directe »)
  p: { p: "Helvète", z: 11, c: "#000000", g: 0 }, li: { p: "Helvète", z: 11, c: "#000000", g: 0 },
  h1: { p: "Helvète", z: 16, c: "#1f3864", g: 1 }, h2: { p: "Helvète", z: 13, c: "#2e75b6", g: 1 }, h3: { p: "Helvète", z: 12, c: "#1f3864", g: 1 },
  td: { p: "Helvète", z: 11, c: "#000000", g: 0 },
};
const MARGES = { normales: { nom: "Normales", h: 2.5, b: 2.5, g: 2.5, d: 2.5 }, etroites: { nom: "Étroites", h: 1.27, b: 1.27, g: 1.27, d: 1.27 }, larges: { nom: "Larges", h: 2.5, b: 2.5, g: 5, d: 5 }, moyennes: { nom: "Moyennes", h: 2, b: 2, g: 2, d: 2 } };
const INTERLIGNES = [1, 1.15, 1.5, 2, 2.5, 3];
const SPECIAUX = "€ © ® ™ ° ± × ÷ « » … – — • ← → ↑ ↓ ✓ ★ ♥ ☺ É È Ê À Ç Ù Œ œ æ ¼ ½ ¾ ² ³ µ § ¶".split(" ");
export const IMAGES = [["fusee", "Fusée"], ["planete", "Planète"], ["ordinateur", "Ordinateur"], ["livre", "Livre"], ["ecole", "École"], ["soleil", "Soleil"], ["chat", "Chat"], ["ballon", "Ballon"]];
const CM = 37.795; // pixels CSS par centimètre

const ALIGN = { left: "gauche", start: "gauche", center: "centre", right: "droite", end: "droite", justify: "justifie" };
const ALIGN_CSS = { gauche: "left", centre: "center", droite: "right", justifie: "justify" };
function hex(couleurCss) {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(couleurCss || "");
  if (!m || (m[4] !== undefined && Number(m[4]) === 0)) return "";
  return "#" + [m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, "0")).join("");
}
const policeDe = (famille) => PREMIERE[String(famille || "").split(",")[0].replace(/['"]/g, "").trim().toLowerCase()] || "Helvète";
const echapper = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** HTML de départ (auteurs) ou collé : on ne garde que les balises et styles connus. */
function nettoyerHtml(html) {
  const tpl = document.createElement("template");
  tpl.innerHTML = String(html || "");
  const permis = new Set(["P", "H1", "H2", "H3", "UL", "OL", "LI", "B", "STRONG", "I", "EM", "U", "S", "SPAN", "BR", "TABLE", "TBODY", "TR", "TD", "TH", "IMG", "DIV"]);
  const styles = ["font-weight", "font-style", "text-decoration", "text-decoration-line", "color", "background-color", "font-size", "font-family", "text-align", "line-height", "margin-left", "width"];
  const nettoyer = (n) => {
    [...n.childNodes].forEach((c) => {
      if (c.nodeType === 8) { c.remove(); return; }
      if (c.nodeType !== 1) return;
      if (!permis.has(c.tagName)) { if (["SCRIPT", "STYLE", "IFRAME", "OBJECT"].includes(c.tagName)) c.remove(); else { nettoyer(c); c.replaceWith(...c.childNodes); } return; }
      [...c.attributes].forEach((a) => {
        if (a.name === "style") {
          const garde = styles.map((p) => (c.style.getPropertyValue(p) ? `${p}:${c.style.getPropertyValue(p)}` : "")).filter(Boolean).join(";");
          if (garde) c.setAttribute("style", garde); else c.removeAttribute("style");
        } else if (!(c.tagName === "IMG" && (a.name === "src" || a.name === "alt")) && !(a.name === "class" && /^at-/.test(a.value)) && !(a.name === "data-image")) c.removeAttribute(a.name);
      });
      if (c.tagName === "IMG" && !/^modules\/traitement-texte\/contenu\/medias\/images\/[a-z-]+\.svg$/.test(c.getAttribute("src") || "")) { c.remove(); return; }
      nettoyer(c);
    });
  };
  nettoyer(tpl.content);
  return tpl.innerHTML;
}

export class AstroTexte {
  constructor(hote, { depart = "", page = {}, onChange = () => {}, nom = "Document1", hauteur = null, demo = false } = {}) {
    this.hote = hote;
    this.onChange = onChange;
    this.nom = nom;
    this.verrou = false;
    this.page = { orientation: "portrait", marges: { h: 2.5, b: 2.5, g: 2.5, d: 2.5 }, entete: "", pied: "", numeros: false, ...page, marges: { ...{ h: 2.5, b: 2.5, g: 2.5, d: 2.5 }, ...(page.marges || {}) } };
    this.zoom = 1;
    this.marques = false;
    this.regle = true;
    this.historique = []; this.futur = [];
    this.pinceau = null;
    this.plage = null;
    this.construire(hauteur, demo);
    this.chargerHtml(depart);
    this.memoriser(true);
  }

  // ======================================================================================== Construction de l'interface
  construire(hauteur, demo) {
    const b = (texte, titre, action, extra = {}) => {
      const bouton = el("button", { type: "button", className: "at-btn " + (extra.className || ""), title: titre, "aria-label": titre, dataset: { cmd: extra.cmd || "" } }, ...[].concat(texte));
      bouton.addEventListener("mousedown", (e) => e.preventDefault()); // garder la sélection dans la page
      bouton.addEventListener("click", (e) => { if (this.verrou) return; action(e, bouton); });
      return bouton;
    };
    this.b = b;
    const groupe = (titre, ...enfants) => el("div", { className: "at-groupe" }, el("div", { className: "at-groupe-corps" }, ...enfants), el("div", { className: "at-groupe-titre" }, titre));

    // --- Barre de titre et accès rapide
    this.titreDoc = el("span", { className: "at-titre-doc" }, `${this.nom} — AstroTexte`);
    const barreTitre = el("div", { className: "at-barre-titre" },
      el("span", { className: "at-logo", "aria-hidden": "true" }, "A"),
      b("💾", "Enregistrer (Ctrl+S)", () => this.enregistrer(), { className: "at-rapide" }),
      b("↶", "Annuler (Ctrl+Z)", () => this.annuler(), { className: "at-rapide", cmd: "annuler" }),
      b("↷", "Rétablir (Ctrl+Y)", () => this.retablir(), { className: "at-rapide", cmd: "retablir" }),
      this.titreDoc);

    // --- Accueil
    this.selPolice = el("select", { className: "at-select at-police", "aria-label": "Police", title: "Police" }, ...Object.keys(POLICES).map((n) => el("option", { value: n, style: `font-family:${POLICES[n]}` }, n)));
    this.selTaille = el("input", { className: "at-select at-taille", "aria-label": "Taille de police", title: "Taille de police", list: "at-tailles-" + Math.random().toString(36).slice(2, 7), inputMode: "decimal" });
    const listeTailles = el("datalist", { id: this.selTaille.getAttribute("list") }, ...TAILLES.map((t) => el("option", { value: String(t) })));
    this.selPolice.addEventListener("change", () => { this.restaurerSelection(); this.police(this.selPolice.value); });
    this.selTaille.addEventListener("change", () => { this.restaurerSelection(); this.taille(Number(String(this.selTaille.value).replace(",", "."))); });
    this.selTaille.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); this.selTaille.dispatchEvent(new Event("change")); } });
    this.boutons = {};
    const bt = (cle, ...args) => (this.boutons[cle] = b(...args));
    this.menuCouleur = this.nuancier("Couleur de police", COULEURS, (h) => this.couleur(h), "Automatique", () => this.couleur("#000000"));
    this.menuSurlignage = this.nuancier("Surlignage", SURLIGNAGES, (h) => this.surligner(h), "Aucune couleur", () => this.surligner(null));
    const accueil = el("div", { className: "at-panneau", dataset: { onglet: "accueil" } },
      groupe("Presse-papiers",
        b([el("span", { className: "at-ico-grand" }, "📋"), el("span", {}, "Coller")], "Coller (Ctrl+V)", () => this.message("Pour coller, utilise Ctrl+V (le texte est collé sans sa mise en forme)."), { className: "at-grand" }),
        el("div", { className: "at-pile" },
          b("✂ Couper", "Couper (Ctrl+X)", () => { this.restaurerSelection(); document.execCommand("cut"); }),
          b("⧉ Copier", "Copier (Ctrl+C)", () => { this.restaurerSelection(); document.execCommand("copy"); }),
          bt("pinceau", "🖌 Reproduire", "Reproduire la mise en forme : clique ici, puis sélectionne le texte à mettre en forme", () => this.prendrePinceau()))),
      groupe("Police",
        el("div", { className: "at-ligne" }, this.selPolice, this.selTaille, listeTailles,
          b("A⁺", "Augmenter la taille", () => this.taille(this.tailleSuivante(1))), b("A⁻", "Réduire la taille", () => this.taille(this.tailleSuivante(-1))),
          b("Aa✕", "Effacer toute la mise en forme", () => this.effacerFormat())),
        el("div", { className: "at-ligne" },
          bt("gras", el("b", {}, "G"), "Gras (Ctrl+G ou Ctrl+B)", () => this.cmd("bold"), { cmd: "gras" }),
          bt("italique", el("i", {}, "I"), "Italique (Ctrl+I)", () => this.cmd("italic"), { cmd: "italique" }),
          bt("souligne", el("u", {}, "S"), "Souligné (Ctrl+U)", () => this.cmd("underline"), { cmd: "souligne" }),
          bt("barre", el("s", {}, "abc"), "Barré", () => this.cmd("strikeThrough"), { cmd: "barre" }),
          this.menuSurlignage.noeud, this.menuCouleur.noeud)),
      groupe("Paragraphe",
        el("div", { className: "at-ligne" },
          bt("puces", "• ≡", "Puces", () => this.cmd("insertUnorderedList"), { cmd: "puces" }),
          bt("numeros", "1. ≡", "Numérotation", () => this.cmd("insertOrderedList"), { cmd: "numeros" }),
          b("⇤", "Diminuer le retrait", () => this.retrait(-1.25)), b("⇥", "Augmenter le retrait", () => this.retrait(1.25)),
          bt("marques", "¶", "Afficher tout (marques de paragraphe)", () => this.basculerMarques(), { cmd: "marques" })),
        el("div", { className: "at-ligne" },
          bt("gauche", "⫷", "Aligner à gauche (Ctrl+L)", () => this.aligner("gauche"), { cmd: "gauche", className: "at-al at-al-gauche" }),
          bt("centre", "≡", "Centrer (Ctrl+E)", () => this.aligner("centre"), { cmd: "centre", className: "at-al at-al-centre" }),
          bt("droite", "⫸", "Aligner à droite (Ctrl+R)", () => this.aligner("droite"), { cmd: "droite", className: "at-al at-al-droite" }),
          bt("justifie", "☰", "Justifier (Ctrl+J)", () => this.aligner("justifie"), { cmd: "justifie", className: "at-al at-al-justifie" }),
          this.menuDeroulant("↕", "Interligne", INTERLIGNES.map((v) => [String(v).replace(".", ","), () => this.interligne(v)])).noeud)),
      groupe("Styles", this.galerieStyles = el("div", { className: "at-styles" }, ...STYLES.map(([t, n]) => {
        const s = b(el("span", { className: "at-style-apercu at-style-" + t }, n), `Style ${n}`, () => this.style(t), { cmd: "style-" + t, className: "at-style" });
        return s;
      }))),
      groupe("Modification", el("div", { className: "at-pile" },
        b("🔍 Rechercher", "Rechercher (Ctrl+F)", () => this.ouvrirRecherche(false)),
        b("⇄ Remplacer", "Remplacer (Ctrl+H)", () => this.ouvrirRecherche(true)),
        b("▭ Tout sélectionner", "Sélectionner tout (Ctrl+A)", () => this.toutSelectionner()))));

    // --- Insertion
    this.grilleTableau = this.choixTableau();
    this.menuImages = this.menuDeroulant([el("span", { className: "at-ico-grand" }, "🖼"), el("span", {}, "Image")], "Insérer une image",
      IMAGES.map(([id, nom]) => [el("span", { className: "at-img-choix" }, el("img", { src: `modules/traitement-texte/contenu/medias/images/${id}.svg`, alt: "" }), nom), () => this.insererImage(id)]), true);
    this.menuSpeciaux = this.menuDeroulant([el("span", { className: "at-ico-grand" }, "Ω"), el("span", {}, "Symbole")], "Insérer un caractère spécial",
      null, true, el("div", { className: "at-speciaux" }, ...SPECIAUX.map((c) => b(c, `Insérer ${c}`, () => { this.restaurerSelection(); this.inserer(c); this.fermerMenus(); }))));
    const insertion = el("div", { className: "at-panneau", dataset: { onglet: "insertion" }, hidden: true },
      groupe("Pages", b([el("span", { className: "at-ico-grand" }, "⤓"), el("span", {}, "Saut de page")], "Saut de page (Ctrl+Entrée)", () => this.sautDePage(), { className: "at-grand", cmd: "saut" })),
      groupe("Tableaux", this.grilleTableau.noeud),
      groupe("Illustrations", this.menuImages.noeud),
      groupe("En-tête et pied de page",
        b([el("span", { className: "at-ico-grand" }, "▔"), el("span", {}, "En-tête")], "Modifier l'en-tête", () => this.editerZone("entete"), { className: "at-grand", cmd: "entete" }),
        b([el("span", { className: "at-ico-grand" }, "▁"), el("span", {}, "Pied de page")], "Modifier le pied de page", () => this.editerZone("pied"), { className: "at-grand", cmd: "pied" }),
        b([el("span", { className: "at-ico-grand" }, "#"), el("span", {}, "Numéro de page")], "Numéroter les pages (en bas)", () => this.numeroter(), { className: "at-grand", cmd: "numeros" })),
      groupe("Symboles", this.menuSpeciaux.noeud));

    // --- Mise en page
    const misePage = el("div", { className: "at-panneau", dataset: { onglet: "page" }, hidden: true },
      groupe("Mise en page",
        this.menuDeroulant([el("span", { className: "at-ico-grand" }, "⊡"), el("span", {}, "Marges")], "Marges", Object.entries(MARGES).map(([k, m]) =>
          [el("span", { className: "at-menu-ligne" }, el("strong", {}, m.nom), el("small", {}, `Haut ${String(m.h).replace(".", ",")} cm · Gauche ${String(m.g).replace(".", ",")} cm`)), () => this.marges(m)]), true).noeud,
        this.menuDeroulant([el("span", { className: "at-ico-grand" }, "⇅"), el("span", {}, "Orientation")], "Orientation", [["▯ Portrait", () => this.orientation("portrait")], ["▭ Paysage", () => this.orientation("paysage")]], true).noeud,
        this.menuDeroulant([el("span", { className: "at-ico-grand" }, "▯"), el("span", {}, "Taille")], "Taille du papier", [["A4 (21 × 29,7 cm)", () => this.message("La page est au format A4, le format habituel en Belgique.")]], true).noeud),
      groupe("Marges personnalisées", this.margesPerso = el("div", { className: "at-marges" })));
    this.dessinerMargesPerso();

    // --- Affichage
    this.caseRegle = el("input", { type: "checkbox", checked: true });
    this.caseRegle.addEventListener("change", () => { this.regle = this.caseRegle.checked; this.regleNoeud.hidden = !this.regle; });
    const affichage = el("div", { className: "at-panneau", dataset: { onglet: "affichage" }, hidden: true },
      groupe("Afficher", el("label", { className: "at-case" }, this.caseRegle, " Règle"),
        b("¶ Marques de paragraphe", "Afficher les marques de paragraphe", () => this.basculerMarques())),
      groupe("Zoom", el("div", { className: "at-ligne" }, b("100 %", "Zoom 100 %", () => this.regler(1)), b("Une page", "Voir toute la largeur de la page", () => this.ajuster()), b("75 %", "Zoom 75 %", () => this.regler(0.75)))),
      groupe("Imprimer", b([el("span", { className: "at-ico-grand" }, "👁"), el("span", {}, "Aperçu")], "Aperçu avant impression", () => this.apercu(), { className: "at-grand" })));

    // --- Onglets contextuels : Tableau et Image
    this.menuTrame = this.nuancier("Trame de fond de la cellule", COULEURS.concat([["#deeaf6", "Bleu pâle"], ["#e2efd9", "Vert pâle"], ["#fff2cc", "Jaune pâle"]]), (h) => this.trame(h), "Aucune couleur", () => this.trame(null), "▦");
    const tableauP = el("div", { className: "at-panneau", dataset: { onglet: "tableau" }, hidden: true },
      groupe("Lignes et colonnes",
        el("div", { className: "at-pile" }, b("⬒ Insérer au-dessus", "Insérer une ligne au-dessus", () => this.ligne(-1)), b("⬓ Insérer en dessous", "Insérer une ligne en dessous", () => this.ligne(1))),
        el("div", { className: "at-pile" }, b("◧ Insérer à gauche", "Insérer une colonne à gauche", () => this.colonne(-1)), b("◨ Insérer à droite", "Insérer une colonne à droite", () => this.colonne(1)))),
      groupe("Supprimer", el("div", { className: "at-pile" }, b("Supprimer la ligne", "Supprimer la ligne", () => this.supprimerLigne()), b("Supprimer la colonne", "Supprimer la colonne", () => this.supprimerColonne()), b("Supprimer le tableau", "Supprimer le tableau", () => this.supprimerTableau()))),
      groupe("Styles du tableau", this.menuTrame.noeud));
    const imageP = el("div", { className: "at-panneau", dataset: { onglet: "image" }, hidden: true },
      groupe("Taille", el("div", { className: "at-ligne" }, b("Petite (4 cm)", "Largeur 4 cm", () => this.tailleImage(4)), b("Moyenne (8 cm)", "Largeur 8 cm", () => this.tailleImage(8)), b("Grande (12 cm)", "Largeur 12 cm", () => this.tailleImage(12)))),
      groupe("Position", el("div", { className: "at-ligne" }, b("⫷", "Image à gauche", () => this.aligner("gauche")), b("≡", "Image centrée", () => this.aligner("centre")), b("⫸", "Image à droite", () => this.aligner("droite")))),
      groupe("Supprimer", b("🗑 Supprimer l'image", "Supprimer l'image", () => this.supprimerImage())));
    this.panneaux = [accueil, insertion, misePage, affichage, tableauP, imageP];

    // --- Onglets du ruban
    this.onglets = {};
    const onglet = (id, nom, ctx) => {
      const o = el("button", { type: "button", className: "at-onglet" + (ctx ? " at-contextuel" : ""), role: "tab", dataset: { onglet: id }, hidden: !!ctx }, nom);
      o.addEventListener("mousedown", (e) => e.preventDefault());
      o.addEventListener("click", () => this.ongletActif(id));
      return (this.onglets[id] = o);
    };
    const fichier = el("button", { type: "button", className: "at-onglet at-fichier" }, "Fichier");
    fichier.addEventListener("click", () => this.menuFichier());
    const barreOnglets = el("div", { className: "at-onglets", role: "tablist" }, fichier, onglet("accueil", "Accueil"), onglet("insertion", "Insertion"), onglet("page", "Mise en page"), onglet("affichage", "Affichage"),
      onglet("tableau", "Tableau", true), onglet("image", "Image", true));
    this.ruban = el("div", { className: "at-ruban" }, ...this.panneaux);

    // --- Règle, page, barre d'état
    this.regleNoeud = el("div", { className: "at-regle", "aria-hidden": "true" });
    this.entete = el("div", { className: "at-entete", contentEditable: "false", dataset: { vide: "En-tête (double-clic pour écrire)" } });
    this.pied = el("div", { className: "at-pied", contentEditable: "false", dataset: { vide: "Pied de page (double-clic pour écrire)" } });
    this.corps = el("div", { className: "at-corps", contentEditable: "true", spellcheck: true, role: "textbox", "aria-multiline": "true", "aria-label": "Page du document" });
    this.corps.setAttribute("lang", "fr-BE");
    this.reperes = el("div", { className: "at-reperes", "aria-hidden": "true" });
    this.feuille = el("div", { className: "at-page" }, this.entete, this.corps, this.pied, this.reperes);
    this.zonePage = el("div", { className: "at-zone" }, el("div", { className: "at-zoom" }, this.feuille));
    // La règle suit le défilement horizontal de la page (page large, paysage ou petit écran)
    this.zonePage.addEventListener("scroll", () => { if (this.regleNoeud) this.regleNoeud.scrollLeft = this.zonePage.scrollLeft; });
    this.etatPages = el("span", {}); this.etatMots = el("span", {});
    this.etatZoom = el("span", { className: "at-zoom-valeur" }, "100 %");
    const curseur = this.curseurZoom = el("input", { type: "range", min: 50, max: 150, step: 5, value: 100, "aria-label": "Zoom" });
    curseur.addEventListener("input", () => this.regler(curseur.value / 100));
    this.etatMessage = el("span", { className: "at-message", "aria-live": "polite" });
    const etat = el("div", { className: "at-etat" }, this.etatPages, this.etatMots, el("span", {}, "Français (Belgique)"), this.etatMessage, el("span", { className: "at-etat-droite" },
      b("−", "Zoom arrière", () => this.regler(this.zoom - 0.1), { className: "at-mini" }), curseur, b("+", "Zoom avant", () => this.regler(this.zoom + 0.1), { className: "at-mini" }), this.etatZoom));
    this.recherche = el("div", { className: "at-recherche", hidden: true });
    this.noeud = el("div", { className: "astrotexte" + (demo ? " at-demo" : ""), style: hauteur ? `--at-hauteur:${hauteur}` : "" }, barreTitre, barreOnglets, this.ruban, this.regleNoeud, this.recherche, this.zonePage, etat);
    this.hote.append(this.noeud);
    this.ongletActif("accueil");
    this.brancher();
    this.appliquerPage();
  }

  nuancier(titre, couleurs, choisir, libelleAucune, aucune, icone = null) {
    const barre = el("span", { className: "at-barre-couleur" });
    let courante = couleurs[titre === "Surlignage" ? 0 : 6][0];
    const dessiner = () => { barre.style.background = courante; };
    const principal = this.b(el("span", { className: "at-ico-couleur" }, icone || (titre === "Surlignage" ? "🖍" : "A"), barre), titre, () => { this.restaurerSelection(); choisir(courante); });
    const grille = el("div", { className: "at-nuancier" },
      ...couleurs.map(([h, n]) => this.b(el("span", { className: "at-pastille", style: `background:${h}` }), n, () => { courante = h; dessiner(); this.restaurerSelection(); choisir(h); this.fermerMenus(); }, { className: "at-nuance" })),
      this.b(libelleAucune, libelleAucune, () => { this.restaurerSelection(); aucune(); this.fermerMenus(); }, { className: "at-nuance-aucune" }));
    const fleche = this.b("▾", titre + " : choisir la couleur", (e) => this.ouvrirMenu(grille, fleche), { className: "at-fleche" });
    dessiner();
    return { noeud: el("span", { className: "at-scinde" }, principal, fleche, grille) };
  }

  menuDeroulant(contenu, titre, choix, grand = false, corpsMenu = null) {
    const menu = corpsMenu ? el("div", { className: "at-menu" }, corpsMenu) : el("div", { className: "at-menu", role: "menu" },
      ...choix.map(([lib, action]) => this.b(lib, typeof lib === "string" ? lib : titre, () => { this.restaurerSelection(); action(); this.fermerMenus(); }, { className: "at-menu-item" })));
    const bouton = this.b([].concat(contenu, grand ? [] : [" ▾"]), titre, () => this.ouvrirMenu(menu, bouton), { className: grand ? "at-grand" : "" });
    return { noeud: el("span", { className: "at-deroulant" }, bouton, menu) };
  }

  ouvrirMenu(menu, ancre) {
    const ouvert = menu.classList.contains("ouvert");
    this.fermerMenus();
    if (ouvert) return;
    menu.classList.add("ouvert");
    // Le menu ne doit jamais sortir de l'éditeur : on le décale vers la gauche si besoin
    menu.style.left = "0px";
    const r = menu.getBoundingClientRect(), cadre = this.noeud.getBoundingClientRect();
    if (r.right > cadre.right - 4) menu.style.left = `${Math.min(0, cadre.right - 4 - r.right)}px`;
  }
  fermerMenus() { this.noeud.querySelectorAll(".at-menu.ouvert, .at-nuancier.ouvert, .at-fichier-menu.ouvert").forEach((m) => m.classList.remove("ouvert")); }

  choixTableau() {
    const cases = [];
    const info = el("div", { className: "at-grille-info" }, "Tableau");
    const grille = el("div", { className: "at-grille" });
    for (let l = 1; l <= 8; l++) for (let c = 1; c <= 8; c++) {
      const k = this.b("", `Tableau de ${l} ligne(s) et ${c} colonne(s)`, () => { this.restaurerSelection(); this.insererTableau(l, c); this.fermerMenus(); }, { className: "at-grille-case" });
      k.dataset.l = l; k.dataset.c = c;
      k.addEventListener("mouseenter", () => { info.textContent = `Tableau ${c} × ${l}`; cases.forEach((x) => x.classList.toggle("on", Number(x.dataset.l) <= l && Number(x.dataset.c) <= c)); });
      cases.push(k); grille.append(k);
    }
    const menu = el("div", { className: "at-menu at-menu-tableau" }, info, grille);
    const bouton = this.b([el("span", { className: "at-ico-grand" }, "▦"), el("span", {}, "Tableau")], "Insérer un tableau", () => this.ouvrirMenu(menu, bouton), { className: "at-grand", cmd: "tableau" });
    return { noeud: el("span", { className: "at-deroulant" }, bouton, menu) };
  }

  dessinerMargesPerso() {
    const champ = (k, nom) => {
      const i = el("input", { type: "number", min: 0, max: 8, step: 0.25, value: this.page.marges[k], "aria-label": `Marge ${nom} (cm)` });
      i.addEventListener("change", () => { if (this.verrou) return; const v = Math.max(0, Math.min(8, Number(String(i.value).replace(",", ".")) || 0)); this.marges({ ...this.page.marges, [k]: v }); });
      return el("label", {}, nom, i, " cm");
    };
    this.margesPerso.replaceChildren(champ("h", "Haut"), champ("b", "Bas"), champ("g", "Gauche"), champ("d", "Droite"));
  }

  ongletActif(id) {
    this.fermerMenus();
    Object.entries(this.onglets).forEach(([k, o]) => { o.classList.toggle("actif", k === id); o.setAttribute("aria-selected", String(k === id)); });
    this.panneaux.forEach((p) => { p.hidden = p.dataset.onglet !== id; });
    this.ongletCourant = id;
  }

  menuFichier() {
    let m = this.noeud.querySelector(".at-fichier-menu");
    if (!m) {
      m = el("div", { className: "at-fichier-menu" },
        this.b("💾 Enregistrer", "Enregistrer", () => { this.enregistrer(); this.fermerMenus(); }, { className: "at-menu-item" }),
        this.b("👁 Aperçu avant impression", "Aperçu avant impression", () => { this.fermerMenus(); this.apercu(); }, { className: "at-menu-item" }),
        this.b("🖨 Imprimer ou exporter en PDF", "Imprimer (choisis « Enregistrer au format PDF » pour un PDF)", () => { this.fermerMenus(); this.imprimer(); }, { className: "at-menu-item" }),
        el("p", { className: "at-fichier-note" }, "Ton document est enregistré automatiquement sur la plateforme."));
      this.noeud.querySelector(".at-onglets").append(m);
    }
    this.ouvrirMenu(m);
  }

  // ======================================================================================================= Événements
  brancher() {
    try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) { /* ignore */ }
    const c = this.corps;
    c.addEventListener("input", () => { this.normaliser(); this.changement(); });
    c.addEventListener("keydown", (e) => this.touches(e));
    c.addEventListener("paste", (e) => {
      e.preventDefault();
      if (this.verrou) return;
      const t = (e.clipboardData || window.clipboardData).getData("text/plain");
      this.memoriser();
      document.execCommand("insertText", false, t);
      this.collages = (this.collages || 0) + 1;
    });
    c.addEventListener("drop", (e) => e.preventDefault());
    c.addEventListener("mouseup", () => { if (this.pinceau) setTimeout(() => this.poserPinceau(), 0); });
    c.addEventListener("click", (e) => {
      const img = e.target.closest && e.target.closest("img");
      this.corps.querySelectorAll("img.at-img-choisie").forEach((i) => i.classList.remove("at-img-choisie"));
      if (img) { img.classList.add("at-img-choisie"); this.imageChoisie = img; const r = document.createRange(); r.selectNode(img); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
      else this.imageChoisie = null;
      this.majContexte();
    });
    c.addEventListener("contextmenu", (e) => { if (this.verrou) return; e.preventDefault(); this.menuContextuel(e); });
    this.selectionListener = () => {
      const s = getSelection();
      if (!s.rangeCount) return;
      const r = s.getRangeAt(0);
      if (this.corps.contains(r.commonAncestorContainer) || this.corps === r.commonAncestorContainer) { this.plage = r.cloneRange(); this.majRuban(); }
    };
    document.addEventListener("selectionchange", this.selectionListener);
    this.clicDehors = (e) => { if (!e.target.closest || !e.target.closest(".at-deroulant, .at-scinde, .at-fichier, .at-fichier-menu")) this.fermerMenus(); if (this.contextuel && !this.contextuel.contains(e.target)) this.fermerContextuel(); };
    document.addEventListener("mousedown", this.clicDehors);
    [this.entete, this.pied].forEach((z) => {
      z.addEventListener("dblclick", () => this.editerZone(z === this.entete ? "entete" : "pied"));
      z.addEventListener("input", () => { this.page[z === this.entete ? "entete" : "pied"] = this.texteZone(z); this.changement(); });
      z.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); z.contentEditable = "false"; z.classList.remove("at-edition"); this.corps.focus(); } });
      z.addEventListener("blur", () => { z.contentEditable = "false"; z.classList.remove("at-edition"); });
    });
    this.redim = () => this.mettreEnPage();
    window.addEventListener("resize", this.redim);
  }

  touches(e) {
    if (this.verrou) { e.preventDefault(); return; }
    const k = e.key.toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && !e.altKey) {
      const actions = { b: () => this.cmd("bold"), g: () => this.cmd("bold"), i: () => this.cmd("italic"), u: () => this.cmd("underline"), e: () => this.aligner("centre"), l: () => this.aligner("gauche"),
        r: () => this.aligner("droite"), j: () => this.aligner("justifie"), z: () => this.annuler(), y: () => this.retablir(), s: () => this.enregistrer(), f: () => this.ouvrirRecherche(false),
        h: () => this.ouvrirRecherche(true), p: () => this.apercu(), enter: () => this.sautDePage(), a: () => this.toutSelectionner() };
      if (e.shiftKey && k === "z") { e.preventDefault(); this.retablir(); return; }
      if (actions[k]) { e.preventDefault(); actions[k](); return; }
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const td = this.celluleCourante();
      if (td) { // Tab passe à la cellule suivante (et ajoute une ligne à la fin), comme dans un vrai tableau
        const cellules = [...td.closest("table").querySelectorAll("td, th")];
        let i = cellules.indexOf(td) + (e.shiftKey ? -1 : 1);
        if (i >= cellules.length) { this.ligne(1); i = cellules.length; }
        const cible = td.closest("table").querySelectorAll("td, th")[Math.max(0, i)];
        if (cible) this.placerDans(cible, true);
        return;
      }
      if (this.blocCourant() && this.blocCourant().tagName === "LI") { this.retrait(e.shiftKey ? -1.25 : 1.25); return; }
      this.inserer("\t");
      return;
    }
    if ((e.key === "Delete" || e.key === "Backspace") && this.imageChoisie) { e.preventDefault(); this.supprimerImage(); return; }
    if (e.key === "Enter" && !ctrl) this.memoriser();
    if (e.key === " " || e.key === "Enter" || e.key === "Backspace" || e.key === "Delete") this.memoriserBientot = true;
  }

  // ======================================================================================================== Sélection
  restaurerSelection() {
    if (!this.plage) { this.placerDans(this.corps.lastElementChild || this.corps, false); return; }
    const s = getSelection(); s.removeAllRanges(); s.addRange(this.plage);
    this.corps.focus({ preventScroll: true });
    s.removeAllRanges(); s.addRange(this.plage);
  }
  placerDans(noeud, debut) {
    const r = document.createRange();
    r.selectNodeContents(noeud); r.collapse(!!debut);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    this.corps.focus({ preventScroll: true });
    s.removeAllRanges(); s.addRange(r);
    this.plage = r.cloneRange();
  }
  noeudCourant() { const s = getSelection(); if (!s.rangeCount) return null; const n = s.getRangeAt(0).startContainer; return this.corps.contains(n) ? (n.nodeType === 1 ? n : n.parentElement) : null; }
  blocCourant() { const n = this.noeudCourant(); return n ? n.closest("p, h1, h2, h3, li, td, th") : null; }
  celluleCourante() { const n = this.noeudCourant(); return n ? n.closest("td, th") : null; }
  blocsSelection() {
    const s = getSelection();
    if (!s.rangeCount) return [];
    const r = s.getRangeAt(0);
    const tous = [...this.corps.querySelectorAll("p, h1, h2, h3, li")].filter((b) => !b.querySelector("p, h1, h2, h3, li"));
    const choisis = tous.filter((b) => r.intersectsNode(b));
    if (!choisis.length) { const b = this.blocCourant(); return b ? [b] : []; }
    return choisis;
  }
  /** Sélectionne du début du premier texte à la fin du dernier, puis en fait une liste (démonstrations). */
  listeDe(textes, type = "puces") {
    if (!this.selectionner(textes[0])) return;
    const debut = this.plage.cloneRange();
    if (!this.selectionner(textes[textes.length - 1])) return;
    const r = document.createRange(); r.setStart(debut.startContainer, debut.startOffset); r.setEnd(this.plage.endContainer, this.plage.endOffset);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r); this.plage = r.cloneRange();
    this.cmd(type === "numeros" ? "insertOrderedList" : "insertUnorderedList");
  }
  toutSelectionner() { const r = document.createRange(); r.selectNodeContents(this.corps); const s = getSelection(); s.removeAllRanges(); s.addRange(r); this.plage = r.cloneRange(); }
  /** Sélectionne la première occurrence d'un texte (démonstrations, tests). */
  selectionner(texte) {
    const cible = String(texte).toLowerCase();
    const marcheur = document.createTreeWalker(this.corps, NodeFilter.SHOW_TEXT);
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

  // ======================================================================================================== Commandes
  cmd(nom, valeur = null) {
    if (this.verrou) return;
    this.restaurerSelection();
    this.memoriser();
    try { document.execCommand("styleWithCSS", false, nom !== "insertUnorderedList" && nom !== "insertOrderedList"); } catch (e) { /* ignore */ }
    document.execCommand(nom, false, valeur);
    this.normaliser();
    this.changement(true);
  }
  inserer(texte) { this.memoriser(); document.execCommand("insertText", false, texte); this.changement(true); }
  police(nom) { if (!POLICES[nom]) return; this.cmd("fontName", POLICES[nom]); }
  taille(pt) {
    if (!isFinite(pt) || pt < 1 || pt > 200) { this.message("Choisis une taille entre 1 et 200."); return; }
    this.restaurerSelection(); this.memoriser();
    try { document.execCommand("styleWithCSS", false, true); } catch (e) { /* ignore */ }
    document.execCommand("fontSize", false, "7");
    this.corps.querySelectorAll("span, font").forEach((s) => {
      if (s.style.fontSize === "xxx-large" || s.style.fontSize === "-webkit-xxx-large" || s.getAttribute("size") === "7") { s.style.fontSize = `${pt}pt`; s.removeAttribute("size"); }
    });
    this.normaliser(); this.changement(true);
  }
  tailleSuivante(sens) {
    const n = this.noeudCourant();
    const actuelle = n ? Math.round(parseFloat(getComputedStyle(n).fontSize) * 0.75) : 11;
    return sens > 0 ? (TAILLES.find((t) => t > actuelle) || actuelle + 2) : ([...TAILLES].reverse().find((t) => t < actuelle) || Math.max(1, actuelle - 1));
  }
  couleur(h) { this.cmd("foreColor", h); }
  surligner(h) { this.cmd("hiliteColor", h || "transparent"); if (!h) this.nettoyerFonds(); }
  nettoyerFonds() { this.corps.querySelectorAll("[style*='background']").forEach((s) => { if (!hex(getComputedStyle(s).backgroundColor) && s.tagName === "SPAN") s.style.backgroundColor = ""; }); this.normaliser(); }
  effacerFormat() { this.cmd("removeFormat"); this.blocsSelection().forEach((b) => { b.querySelectorAll("span").forEach((s) => s.removeAttribute("style")); }); this.normaliser(); this.changement(true); }
  aligner(sens) {
    if (this.verrou) return;
    this.restaurerSelection(); this.memoriser();
    const cell = this.celluleCourante();
    const blocs = this.imageChoisie ? [this.imageChoisie.closest("p")] : this.blocsSelection();
    if (cell && !blocs.some((b) => !cell.contains(b))) cell.style.textAlign = ALIGN_CSS[sens];
    blocs.filter(Boolean).forEach((b) => { b.style.textAlign = ALIGN_CSS[sens]; });
    this.changement(true);
  }
  interligne(v) { this.restaurerSelection(); this.memoriser(); this.blocsSelection().forEach((b) => { b.style.lineHeight = String(v); }); this.changement(true); }
  retrait(cm) {
    this.restaurerSelection(); this.memoriser();
    this.blocsSelection().forEach((b) => { const a = parseFloat(b.style.marginLeft) || 0; const n = Math.max(0, Math.round((a + cm) * 100) / 100); b.style.marginLeft = n ? `${n}cm` : ""; });
    this.changement(true);
  }
  style(tag) {
    this.restaurerSelection();
    const blocs = this.blocsSelection();
    if (blocs.some((b) => b.tagName === "LI") && tag !== "p") { this.message("Enlève d'abord les puces pour appliquer un style de titre."); return; }
    this.memoriser();
    document.execCommand("formatBlock", false, tag);
    this.normaliser(); this.changement(true);
  }

  prendrePinceau() {
    const n = this.noeudCourant();
    if (!n) { this.message("Place d'abord le curseur dans le texte dont tu veux copier la mise en forme."); return; }
    const cs = getComputedStyle(n);
    const deco = (val) => { for (let x = n; x && x !== this.corps; x = x.parentElement) if (getComputedStyle(x).textDecorationLine.includes(val)) return true; return false; };
    let fond = "";
    for (let x = n; x && x !== this.corps && !/^(P|H1|H2|H3|LI|TD|TH)$/.test(x.tagName); x = x.parentElement) { fond = hex(getComputedStyle(x).backgroundColor); if (fond) break; }
    this.pinceau = { gras: Number(cs.fontWeight) >= 600, italique: cs.fontStyle === "italic", souligne: deco("underline"), barre: deco("line-through"), police: policeDe(cs.fontFamily), taille: Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2, couleur: hex(cs.color) || "#000000", fond };
    this.boutons.pinceau.classList.add("actif");
    this.corps.classList.add("at-curseur-pinceau");
    this.message("Sélectionne maintenant le texte à mettre en forme.");
  }
  poserPinceau() {
    const s = getSelection();
    if (!this.pinceau || !s.rangeCount || s.isCollapsed) return;
    const p = this.pinceau; this.pinceau = null;
    this.plage = s.getRangeAt(0).cloneRange();
    this.memoriser();
    const etat = (c) => document.queryCommandState(c);
    if (etat("bold") !== p.gras) this.cmd("bold");
    if (etat("italic") !== p.italique) this.cmd("italic");
    if (etat("underline") !== p.souligne) this.cmd("underline");
    if (etat("strikeThrough") !== p.barre) this.cmd("strikeThrough");
    this.police(p.police); this.taille(p.taille); this.couleur(p.couleur);
    this.surligner(p.fond || null);
    this.boutons.pinceau.classList.remove("actif");
    this.corps.classList.remove("at-curseur-pinceau");
    this.message("Mise en forme reproduite.");
  }

  // ---------------------------------------------------------------------------------------------------- Insertion
  insererBloc(html) {
    this.restaurerSelection(); this.memoriser();
    const bloc = this.blocCourant();
    const tpl = document.createElement("template"); tpl.innerHTML = html;
    const noeuds = [...tpl.content.childNodes];
    const apres = bloc && !bloc.closest("td, th") ? bloc.closest("ul, ol") || bloc : this.corps.lastElementChild;
    if (apres && apres.parentNode === this.corps) apres.after(...noeuds); else this.corps.append(...noeuds);
    let suite = noeuds[noeuds.length - 1];
    if (!suite.nextElementSibling) { const p = el("p", {}, el("br")); suite.after(p); suite = p; } else suite = suite.nextElementSibling;
    this.placerDans(suite, true);
    this.normaliser(); this.changement(true);
  }
  sautDePage() { this.insererBloc('<div class="at-saut" contenteditable="false">Saut de page</div>'); }
  insererTableau(l, c) {
    const ligne = () => `<tr>${"<td><br></td>".repeat(c)}</tr>`;
    this.insererBloc(`<table class="at-tableau"><tbody>${Array.from({ length: l }, ligne).join("")}</tbody></table>`);
    const t = [...this.corps.querySelectorAll("table")].pop();
    if (t) this.placerDans(t.querySelector("td"), true);
  }
  insererImage(id) { this.insererBloc(`<p class="at-p-image"><img src="modules/traitement-texte/contenu/medias/images/${id}.svg" alt="${echapper(id)}" style="width:6cm"></p>`); }
  tailleImage(cm) { if (!this.imageChoisie) { this.message("Clique d'abord sur une image."); return; } this.memoriser(); this.imageChoisie.style.width = `${cm}cm`; this.changement(true); }
  supprimerImage() { if (!this.imageChoisie) return; this.memoriser(); const p = this.imageChoisie.closest("p"); this.imageChoisie.remove(); if (p && !p.textContent.trim() && !p.querySelector("img")) p.innerHTML = "<br>"; this.imageChoisie = null; this.majContexte(); this.changement(true); }

  // ----------------------------------------------------------------------------------------------------- Tableaux
  ligne(sens) {
    const td = this.celluleCourante(); if (!td) return;
    this.memoriser();
    const tr = td.closest("tr"); const n = tr.children.length;
    const nouvelle = el("tr", {}, ...Array.from({ length: n }, () => el("td", {}, el("br"))));
    if (sens < 0) tr.before(nouvelle); else tr.after(nouvelle);
    this.changement(true);
  }
  colonne(sens) {
    const td = this.celluleCourante(); if (!td) return;
    this.memoriser();
    const i = [...td.parentNode.children].indexOf(td);
    td.closest("table").querySelectorAll("tr").forEach((tr) => { const ref = tr.children[i]; const n = el("td", {}, el("br")); if (!ref) tr.append(n); else if (sens < 0) ref.before(n); else ref.after(n); });
    this.changement(true);
  }
  supprimerLigne() { const td = this.celluleCourante(); if (!td) return; this.memoriser(); const t = td.closest("table"); td.closest("tr").remove(); if (!t.querySelector("tr")) t.remove(); this.majContexte(); this.changement(true); }
  supprimerColonne() {
    const td = this.celluleCourante(); if (!td) return; this.memoriser();
    const i = [...td.parentNode.children].indexOf(td), t = td.closest("table");
    t.querySelectorAll("tr").forEach((tr) => { if (tr.children[i]) tr.children[i].remove(); });
    if (!t.querySelector("td, th")) t.remove();
    this.majContexte(); this.changement(true);
  }
  supprimerTableau() { const td = this.celluleCourante(); if (!td) return; this.memoriser(); td.closest("table").remove(); this.majContexte(); this.changement(true); }
  trame(h) {
    this.restaurerSelection();
    const td = this.celluleCourante(); if (!td) { this.message("Place le curseur dans une cellule du tableau."); return; }
    this.memoriser();
    const s = getSelection(), r = s.rangeCount ? s.getRangeAt(0) : null;
    const cellules = [...td.closest("table").querySelectorAll("td, th")].filter((c) => c === td || (r && !r.collapsed && r.intersectsNode(c)));
    cellules.forEach((c) => { c.style.backgroundColor = h || ""; });
    this.changement(true);
  }

  // ------------------------------------------------------------------------------------------------- Mise en page
  marges(m) { this.memoriser(); this.page.marges = { h: m.h, b: m.b, g: m.g, d: m.d }; this.appliquerPage(); this.dessinerMargesPerso(); this.changement(true); }
  orientation(o) { this.memoriser(); this.page.orientation = o; this.appliquerPage(); this.changement(true); }
  appliquerPage() {
    const p = this.page, large = p.orientation === "paysage";
    this.largeurCm = large ? 29.7 : 21; this.hauteurCm = large ? 21 : 29.7;
    Object.assign(this.feuille.style, { width: `${this.largeurCm}cm`, paddingTop: `${p.marges.h}cm`, paddingBottom: `${p.marges.b}cm`, paddingLeft: `${p.marges.g}cm`, paddingRight: `${p.marges.d}cm` });
    this.entete.style.top = `${Math.max(0.4, p.marges.h / 2 - 0.3)}cm`;
    this.pied.style.bottom = `${Math.max(0.4, p.marges.b / 2 - 0.3)}cm`;
    [this.entete, this.pied].forEach((z) => { z.style.left = `${p.marges.g}cm`; z.style.right = `${p.marges.d}cm`; });
    this.dessinerZone(this.entete, p.entete, false);
    this.dessinerZone(this.pied, p.pied, p.numeros);
    this.dessinerRegle();
    this.mettreEnPage();
  }
  dessinerZone(z, texte, numeros) {
    if (z.classList.contains("at-edition")) return;
    z.replaceChildren(document.createTextNode(texte || ""));
    if (numeros) z.append(el("span", { className: "at-num", contentEditable: "false" }, (texte ? " " : "") + "Page 1"));
    z.classList.toggle("at-zone-vide", !texte && !numeros);
  }
  texteZone(z) { return [...z.childNodes].filter((n) => !(n.classList && n.classList.contains("at-num"))).map((n) => n.textContent).join("").trim(); }
  editerZone(quoi) {
    if (this.verrou) return;
    const z = quoi === "entete" ? this.entete : this.pied;
    z.contentEditable = "true"; z.classList.add("at-edition"); z.classList.remove("at-zone-vide");
    z.focus();
    const r = document.createRange(); r.selectNodeContents(z); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    this.message(`Écris ${quoi === "entete" ? "l'en-tête" : "le pied de page"}, puis appuie sur Entrée.`);
  }
  numeroter() { this.memoriser(); this.page.numeros = !this.page.numeros; this.appliquerPage(); this.changement(true); this.message(this.page.numeros ? "Numéros de page ajoutés en bas de chaque page." : "Numéros de page retirés."); }
  dessinerRegle() {
    const r = this.regleNoeud, p = this.page;
    r.replaceChildren();
    const regle = el("div", { className: "at-regle-bande", style: `width:${this.largeurCm}cm` },
      el("span", { className: "at-regle-marge", style: `left:0;width:${p.marges.g}cm` }), el("span", { className: "at-regle-marge", style: `right:0;width:${p.marges.d}cm` }));
    for (let cm = 1; cm < this.largeurCm - p.marges.g; cm++) regle.append(el("span", { className: "at-regle-cm", style: `left:${p.marges.g + cm}cm` }, String(cm)));
    this.repereRetrait = el("span", { className: "at-regle-retrait", style: `left:${p.marges.g}cm`, title: "Retrait" });
    regle.append(this.repereRetrait);
    r.append(el("div", { className: "at-zoom-regle" }, regle));
    r.firstChild.style.zoom = this.zoom;
  }
  /** Sauts de page et repères de pages (une longue feuille, découpée par des repères). */
  mettreEnPage() {
    if (!this.feuille.isConnected) return;
    const utile = (this.hauteurCm - this.page.marges.h - this.page.marges.b) * CM;
    this.corps.querySelectorAll(".at-saut").forEach((s) => { s.style.height = ""; });
    this.corps.querySelectorAll(".at-saut").forEach((s) => {
      const y = s.offsetTop; // la page du corps est son parent positionné
      const reste = utile - (y % utile);
      s.style.height = `${Math.max(24, reste)}px`;
    });
    const total = Math.max(1, Math.ceil((this.corps.scrollHeight - 2) / utile));
    this.feuille.style.minHeight = `${this.hauteurCm * total}cm`;
    this.corps.style.minHeight = `${utile * total}px`;
    this.reperes.replaceChildren(...Array.from({ length: total - 1 }, (_, i) => el("span", { className: "at-repere", style: `top:${(i + 1) * this.hauteurCm}cm` }, `Page ${i + 2}`)));
    this.pages = total;
    this.majEtat();
  }

  // ----------------------------------------------------------------------------------------------------- Affichage
  basculerMarques() { this.marques = !this.marques; this.corps.classList.toggle("at-marques", this.marques); this.boutons.marques.classList.toggle("actif", this.marques); }
  regler(z) {
    this.zoom = Math.max(0.5, Math.min(1.5, Math.round(z * 100) / 100));
    this.zonePage.firstChild.style.zoom = this.zoom;
    if (this.regleNoeud.firstChild) this.regleNoeud.firstChild.style.zoom = this.zoom;
    this.etatZoom.textContent = `${Math.round(this.zoom * 100)} %`;
    this.curseurZoom.value = String(Math.round(this.zoom * 100));
  }
  ajuster() { const l = this.zonePage.clientWidth - 32; if (l > 100) this.regler(Math.min(1, l / (this.largeurCm * CM))); }
  apercu() {
    const fond = el("div", { className: "at-apercu", role: "dialog", "aria-label": "Aperçu avant impression" });
    const copie = this.feuille.cloneNode(true);
    copie.querySelectorAll("[contenteditable]").forEach((n) => n.removeAttribute("contenteditable"));
    copie.querySelector(".at-corps").classList.remove("at-marques");
    const fermer = el("button", { type: "button", className: "bouton principal" }, "Fermer l'aperçu");
    fond.append(el("div", { className: "at-apercu-barre" }, el("strong", {}, "Aperçu avant impression"), el("span", { className: "petit" }, `${this.pages || 1} page(s)`), fermer), el("div", { className: "at-apercu-zone" }, copie));
    fermer.addEventListener("click", () => fond.remove());
    fond.addEventListener("keydown", (e) => { if (e.key === "Escape") fond.remove(); });
    this.noeud.append(fond);
    fermer.focus();
  }
  imprimer() {
    document.body.classList.add("at-impression");
    this.noeud.classList.add("at-a-imprimer");
    const fin = () => { document.body.classList.remove("at-impression"); this.noeud.classList.remove("at-a-imprimer"); window.removeEventListener("afterprint", fin); };
    window.addEventListener("afterprint", fin);
    window.print();
    setTimeout(fin, 1000);
  }
  ouvrirRecherche(remplacer) {
    const champ = el("input", { type: "search", placeholder: "Rechercher…", "aria-label": "Texte à rechercher" });
    const par = el("input", { type: "text", placeholder: "Remplacer par…", "aria-label": "Remplacer par" });
    const res = el("span", { className: "petit", "aria-live": "polite" });
    const suivant = el("button", { type: "button", className: "at-btn" }, "Suivant");
    const tout = el("button", { type: "button", className: "at-btn" }, "Remplacer tout");
    const fermer = el("button", { type: "button", className: "at-btn", "aria-label": "Fermer" }, "✕");
    let dernier = -1;
    suivant.addEventListener("click", () => {
      const occ = this.occurrences(champ.value); res.textContent = `${occ.length} résultat(s)`;
      if (!occ.length) return;
      dernier = (dernier + 1) % occ.length;
      const s = getSelection(); s.removeAllRanges(); s.addRange(occ[dernier]); this.plage = occ[dernier].cloneRange();
      occ[dernier].startContainer.parentElement.scrollIntoView({ block: "nearest" });
    });
    tout.addEventListener("click", () => {
      if (this.verrou || !champ.value) return;
      const occ = this.occurrences(champ.value);
      if (!occ.length) { res.textContent = "Aucun résultat."; return; }
      this.memoriser();
      occ.reverse().forEach((r) => { r.deleteContents(); r.insertNode(document.createTextNode(par.value)); });
      this.corps.normalize();
      res.textContent = `${occ.length} remplacement(s) effectué(s).`;
      this.changement(true);
    });
    champ.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); suivant.click(); } });
    fermer.addEventListener("click", () => { this.recherche.hidden = true; });
    this.recherche.replaceChildren(el("strong", {}, remplacer ? "Remplacer" : "Rechercher"), champ, remplacer ? par : null, suivant, remplacer ? tout : null, res, fermer);
    this.recherche.hidden = false;
    champ.focus();
  }
  occurrences(texte) {
    if (!texte) return [];
    const res = [], cible = texte.toLowerCase();
    const marcheur = document.createTreeWalker(this.corps, NodeFilter.SHOW_TEXT);
    while (marcheur.nextNode()) {
      const n = marcheur.currentNode, t = n.data.toLowerCase();
      let i = t.indexOf(cible);
      while (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + texte.length); res.push(r); i = t.indexOf(cible, i + texte.length); }
    }
    return res;
  }
  menuContextuel(e) {
    this.fermerContextuel();
    const cadre = this.noeud.getBoundingClientRect();
    const m = el("div", { className: "at-contexte", role: "menu" },
      this.b("✂ Couper", "Couper", () => { this.restaurerSelection(); document.execCommand("cut"); this.fermerContextuel(); }, { className: "at-menu-item" }),
      this.b("⧉ Copier", "Copier", () => { this.restaurerSelection(); document.execCommand("copy"); this.fermerContextuel(); }, { className: "at-menu-item" }),
      this.b("📋 Coller", "Coller", () => { this.message("Pour coller, utilise Ctrl+V."); this.fermerContextuel(); }, { className: "at-menu-item" }),
      this.b("A Police…", "Police", () => { this.fermerContextuel(); this.ongletActif("accueil"); this.selPolice.focus(); }, { className: "at-menu-item" }),
      this.b("≡ Paragraphe : centrer", "Centrer", () => { this.aligner("centre"); this.fermerContextuel(); }, { className: "at-menu-item" }),
      this.celluleCourante() ? this.b("▦ Insérer une ligne en dessous", "Insérer une ligne", () => { this.ligne(1); this.fermerContextuel(); }, { className: "at-menu-item" }) : null);
    this.noeud.append(m);
    const l = Math.min(e.clientX - cadre.left, cadre.width - 230), h = Math.min(e.clientY - cadre.top, cadre.height - 220);
    m.style.left = `${Math.max(4, l)}px`; m.style.top = `${Math.max(4, h)}px`;
    this.contextuel = m;
  }
  fermerContextuel() { if (this.contextuel) { this.contextuel.remove(); this.contextuel = null; } }
  message(t) { this.etatMessage.textContent = t; clearTimeout(this.minuteMessage); this.minuteMessage = setTimeout(() => { this.etatMessage.textContent = ""; }, 5000); }
  enregistrer() { this.onChange(true); this.message("Document enregistré ✔"); this.titreDoc.textContent = `${this.nom} — AstroTexte`; }

  // ======================================================================================================== État
  majRuban() {
    const q = (c) => { try { return document.queryCommandState(c); } catch (e) { return false; } };
    const n = this.noeudCourant();
    if (!n) return;
    const cs = getComputedStyle(n);
    const deco = (val) => { for (let x = n; x && x !== this.corps; x = x.parentElement) if (getComputedStyle(x).textDecorationLine.includes(val)) return true; return false; };
    this.boutons.gras.classList.toggle("actif", Number(cs.fontWeight) >= 600);
    this.boutons.italique.classList.toggle("actif", cs.fontStyle === "italic");
    this.boutons.souligne.classList.toggle("actif", deco("underline"));
    this.boutons.barre.classList.toggle("actif", deco("line-through"));
    this.boutons.puces.classList.toggle("actif", !!n.closest("ul"));
    this.boutons.numeros.classList.toggle("actif", !!n.closest("ol"));
    if (document.activeElement !== this.selPolice) this.selPolice.value = policeDe(cs.fontFamily);
    if (document.activeElement !== this.selTaille) this.selTaille.value = String(Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2).replace(".", ",");
    const bloc = this.blocCourant();
    const al = bloc ? ALIGN[getComputedStyle(bloc).textAlign] || "gauche" : "gauche";
    ["gauche", "centre", "droite", "justifie"].forEach((k) => this.boutons[k].classList.toggle("actif", k === al));
    const tag = bloc ? bloc.tagName.toLowerCase() : "p";
    this.galerieStyles.querySelectorAll(".at-style").forEach((s) => s.classList.toggle("actif", s.dataset.cmd === "style-" + tag));
    if (this.repereRetrait && bloc) this.repereRetrait.style.left = `${this.page.marges.g + (parseFloat(bloc.style.marginLeft) || 0)}cm`;
    void q;
    this.majContexte();
  }
  majContexte() {
    const dansTableau = !!this.celluleCourante();
    const image = !!this.imageChoisie;
    this.onglets.tableau.hidden = !dansTableau;
    this.onglets.image.hidden = !image;
    if (!dansTableau && this.ongletCourant === "tableau") this.ongletActif("accueil");
    if (!image && this.ongletCourant === "image") this.ongletActif("accueil");
    if (image && this.ongletCourant !== "image") this.ongletActif("image");
  }
  majEtat() {
    const mots = (this.corps.innerText.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
    this.etatPages.textContent = `Page ${this.pageCourante()} sur ${this.pages || 1}`;
    this.etatMots.textContent = `${mots} mot${mots > 1 ? "s" : ""}`;
  }
  pageCourante() {
    const b = this.blocCourant();
    if (!b) return 1;
    const utile = (this.hauteurCm - this.page.marges.h - this.page.marges.b) * CM;
    const td = b.closest("table");
    return Math.max(1, Math.min(this.pages || 1, 1 + Math.floor(((td || b).offsetTop) / utile)));
  }

  /** Remet le contenu en forme propre : <p> au lieu de <div>, jamais de page vide, polices remplacées par des styles. */
  normaliser() {
    const c = this.corps;
    [...c.childNodes].forEach((n) => {
      if (n.nodeType === 3) { if (n.data.trim()) { const p = el("p"); n.replaceWith(p); p.append(n); } else n.remove(); }
      else if (n.nodeType === 1 && n.tagName === "DIV" && !n.classList.contains("at-saut")) { const p = el("p"); [...n.attributes].forEach((a) => { if (a.name === "style") p.setAttribute("style", a.value); }); p.append(...n.childNodes); n.replaceWith(p); }
      else if (n.nodeType === 1 && n.tagName === "BR") { const p = el("p", {}, el("br")); n.replaceWith(p); }
    });
    c.querySelectorAll("font").forEach((f) => {
      const s = el("span");
      if (f.getAttribute("face")) s.style.fontFamily = f.getAttribute("face");
      if (f.getAttribute("color")) s.style.color = f.getAttribute("color");
      if (f.style.cssText) s.style.cssText += f.style.cssText;
      s.append(...f.childNodes); f.replaceWith(s);
    });
    c.querySelectorAll("b, strong").forEach((x) => { const s = el("span", { style: "font-weight:bold" }); s.append(...x.childNodes); x.replaceWith(s); });
    c.querySelectorAll("i, em").forEach((x) => { const s = el("span", { style: "font-style:italic" }); s.append(...x.childNodes); x.replaceWith(s); });
    c.querySelectorAll("u").forEach((x) => { const s = el("span", { style: "text-decoration:underline" }); s.append(...x.childNodes); x.replaceWith(s); });
    c.querySelectorAll("s, strike").forEach((x) => { const s = el("span", { style: "text-decoration:line-through" }); s.append(...x.childNodes); x.replaceWith(s); });
    c.querySelectorAll("th").forEach((x) => { const td = el("td"); td.setAttribute("style", (x.getAttribute("style") || "") + ";font-weight:bold"); td.append(...x.childNodes); x.replaceWith(td); });
    c.querySelectorAll("div:not(.at-saut)").forEach((d) => { if (d.closest("td")) { const p = el("span"); p.append(...d.childNodes, el("br")); d.replaceWith(p); } });
    if (!c.firstElementChild) c.append(el("p", {}, el("br")));
    const dernier = c.lastElementChild;
    if (dernier && (dernier.tagName === "TABLE" || dernier.classList.contains("at-saut"))) c.append(el("p", {}, el("br")));
  }

  changement(tout) {
    if (this.memoriserBientot) { this.memoriserBientot = false; this.memoriser(); }
    clearTimeout(this.minutePage);
    this.minutePage = setTimeout(() => this.mettreEnPage(), tout ? 0 : 250);
    this.titreDoc.textContent = `${this.nom}* — AstroTexte`;
    this.majEtat();
    this.onChange(false);
  }

  // ======================================================================================================= Historique
  instantane() { return JSON.stringify({ h: this.corps.innerHTML, p: this.page }); }
  memoriser(initial) {
    const s = this.instantane();
    if (this.historique[this.historique.length - 1] === s) return;
    this.historique.push(s);
    if (this.historique.length > 80) this.historique.shift();
    if (!initial) this.futur = [];
  }
  revenir(depuis, vers) {
    const actuel = this.instantane();
    let s = depuis.pop();
    if (s === actuel) s = depuis.pop();
    if (!s) return;
    vers.push(actuel);
    const o = JSON.parse(s);
    this.corps.innerHTML = o.h; this.page = o.p;
    this.appliquerPage(); this.dessinerMargesPerso();
    this.imageChoisie = null; this.majContexte();
    this.changement(true);
  }
  annuler() { if (this.verrou) return; this.revenir(this.historique, this.futur); }
  retablir() { if (this.verrou) return; this.revenir(this.futur, this.historique); }

  // ================================================================================================ Lecture du modèle
  chargerHtml(html) {
    this.corps.innerHTML = nettoyerHtml(html);
    this.normaliser();
    this.mettreEnPage();
  }

  /** Modèle du document envoyé au serveur (voir TheorieEngine.nettoyerDocument). */
  modele() {
    const blocs = [];
    const runsDe = (racine, bloc) => {
      const runs = [];
      const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
        acceptNode: (n) => (n.nodeType === 1 && (n.tagName === "IMG" || n.tagName === "BR") ? NodeFilter.FILTER_ACCEPT : n.nodeType === 1 ? NodeFilter.FILTER_SKIP : NodeFilter.FILTER_ACCEPT),
      });
      while (marcheur.nextNode()) {
        const n = marcheur.currentNode;
        if (n.nodeType === 1) { if (n.tagName === "BR" && n.nextSibling) runs.push({ x: "\n" }); continue; }
        if (!n.data) continue;
        const e = n.parentElement;
        if (racine.tagName === "LI" && e.closest("li") !== racine) continue; // texte d'une sous-liste : lu avec elle
        const cs = getComputedStyle(e);
        const r = { x: n.data.replace(/ /g, " ") };
        if (Number(cs.fontWeight) >= 600) r.g = 1;
        if (cs.fontStyle === "italic") r.i = 1;
        for (let x = e; x && x !== bloc.parentElement; x = x.parentElement) {
          const d = getComputedStyle(x).textDecorationLine;
          if (d.includes("underline")) r.s = 1;
          if (d.includes("line-through")) r.b = 1;
          if (x === bloc) break;
        }
        r.p = policeDe(cs.fontFamily);
        r.z = Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2;
        r.c = hex(cs.color) || "#000000";
        for (let x = e; x && x !== bloc && x !== racine; x = x.parentElement) { const f = hex(getComputedStyle(x).backgroundColor); if (f) { r.f = f; break; } }
        const prec = runs[runs.length - 1];
        if (prec && ["g", "i", "s", "b", "p", "z", "c", "f"].every((k) => prec[k] === r[k])) prec.x += r.x; else runs.push(r);
      }
      return runs;
    };
    const attrs = (b) => {
      const cs = getComputedStyle(b);
      return { al: ALIGN[cs.textAlign] || "gauche", il: Number(b.style.lineHeight) || 1.15, ret: Math.round((parseFloat(b.style.marginLeft) || 0) * 100) / 100 };
    };
    const lire = (n, profondeur = 0) => {
      if (n.nodeType !== 1) return;
      const tag = n.tagName;
      if (n.classList.contains("at-saut")) { blocs.push({ t: "saut" }); return; }
      if (tag === "UL" || tag === "OL") {
        [...n.children].forEach((li) => {
          if (li.tagName !== "LI") return lire(li, profondeur + 1);
          const sous = [...li.children].filter((x) => x.tagName === "UL" || x.tagName === "OL");
          const a = attrs(li);
          blocs.push({ t: "li", liste: tag === "OL" ? "numeros" : "puces", al: a.al, il: a.il, ret: Math.round((a.ret + profondeur * 1.25) * 100) / 100, runs: runsDe(li, li) });
          sous.forEach((x) => lire(x, profondeur + 1));
        });
        return;
      }
      if (tag === "TABLE") {
        blocs.push({ t: "tableau", lignes: [...n.querySelectorAll("tr")].map((tr) => [...tr.children].map((td) => {
          const c = { runs: runsDe(td, td) };
          const f = hex(getComputedStyle(td).backgroundColor); if (f) c.fond = f;
          const premier = td.querySelector("p, h1, h2, h3") || td;
          c.al = ALIGN[getComputedStyle(premier).textAlign] || "gauche";
          return c;
        })) });
        return;
      }
      if (/^(P|H1|H2|H3)$/.test(tag)) {
        const a = attrs(n);
        n.querySelectorAll("img").forEach((img) => blocs.push({ t: "image", src: (img.getAttribute("src") || "").split("/").pop(), l: Math.round((parseFloat(img.style.width) || img.getBoundingClientRect().width / CM / (this.zoom || 1)) * 10) / 10, al: a.al }));
        const runs = runsDe(n, n);
        if (!n.querySelector("img") || runs.some((r) => r.x.trim())) blocs.push({ t: tag === "P" ? "p" : tag.toLowerCase(), al: a.al, il: a.il, ret: a.ret, runs });
      }
    };
    [...this.corps.children].forEach((n) => lire(n));
    return { blocs, page: { orientation: this.page.orientation, marges: { ...this.page.marges }, entete: this.page.entete || "", pied: this.page.pied || "", numeros: !!this.page.numeros } };
  }

  /** Reconstruit le document à partir d'un modèle (brouillon gardé sur le PC ou dans le classeur). */
  restaurer(m) {
    if (!m || typeof m !== "object" || !Array.isArray(m.blocs)) return;
    const span = (r, defaut) => {
      const st = [];
      const d = defaut || DEFAUTS.p;
      if (!!r.g !== !!d.g) st.push(`font-weight:${r.g ? "bold" : "normal"}`);
      if (r.i) st.push("font-style:italic");
      const deco = [r.s ? "underline" : "", r.b ? "line-through" : ""].filter(Boolean).join(" ");
      if (deco) st.push(`text-decoration:${deco}`);
      if (r.p && r.p !== d.p && POLICES[r.p]) st.push(`font-family:${POLICES[r.p]}`);
      if (r.z && r.z !== d.z) st.push(`font-size:${r.z}pt`);
      if (r.c && r.c !== d.c) st.push(`color:${r.c}`);
      if (r.f) st.push(`background-color:${r.f}`);
      const texte = echapper(r.x).replace(/\n/g, "<br>");
      return st.length ? `<span style="${st.join(";")}">${texte}</span>` : texte;
    };
    const runs = (rs, d) => (rs && rs.length ? rs.map((r) => span(r, d)).join("") : "<br>");
    const stylePara = (b) => [b.al && b.al !== "gauche" ? `text-align:${ALIGN_CSS[b.al]}` : "", b.il && Math.abs(b.il - 1.15) > 0.01 ? `line-height:${b.il}` : "", b.ret ? `margin-left:${b.ret}cm` : ""].filter(Boolean).join(";");
    let html = "", liste = null;
    const fermer = () => { if (liste) { html += `</${liste}>`; liste = null; } };
    m.blocs.forEach((b) => {
      if (b.t === "li") {
        const tag = b.liste === "numeros" ? "ol" : "ul";
        if (liste !== tag) { fermer(); html += `<${tag}>`; liste = tag; }
        const st = stylePara(b); html += `<li${st ? ` style="${st}"` : ""}>${runs(b.runs, DEFAUTS.li)}</li>`;
        return;
      }
      fermer();
      if (b.t === "saut") html += '<div class="at-saut" contenteditable="false">Saut de page</div>';
      else if (b.t === "image") html += `<p class="at-p-image"${b.al && b.al !== "gauche" ? ` style="text-align:${ALIGN_CSS[b.al]}"` : ""}><img src="modules/traitement-texte/contenu/medias/images/${echapper(String(b.src || "").replace(/[^a-z-]/g, "").replace(/svg$/, ""))}.svg" alt="" style="width:${Number(b.l) || 6}cm"></p>`;
      else if (b.t === "tableau") html += `<table class="at-tableau"><tbody>${(b.lignes || []).map((l) => `<tr>${l.map((c) => `<td style="${[c.fond ? `background-color:${c.fond}` : "", c.al && c.al !== "gauche" ? `text-align:${ALIGN_CSS[c.al]}` : ""].filter(Boolean).join(";")}">${runs(c.runs, DEFAUTS.td)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      else { const tag = ["h1", "h2", "h3"].includes(b.t) ? b.t : "p"; const st = stylePara(b); html += `<${tag}${st ? ` style="${st}"` : ""}>${runs(b.runs, DEFAUTS[tag])}</${tag}>`; }
    });
    fermer();
    this.corps.innerHTML = html;
    if (m.page) { this.page = { ...this.page, ...m.page, marges: { ...this.page.marges, ...(m.page.marges || {}) } }; this.appliquerPage(); this.dessinerMargesPerso(); }
    this.normaliser(); this.mettreEnPage();
    this.historique = []; this.futur = []; this.memoriser(true);
  }

  verrouiller(oui) {
    this.verrou = !!oui;
    this.corps.contentEditable = oui ? "false" : "true";
    this.noeud.classList.toggle("at-verrouille", !!oui);
    this.noeud.querySelectorAll(".at-ruban button, .at-ruban select, .at-ruban input, .at-onglets button").forEach((b) => { b.disabled = !!oui; });
  }
  detruire() {
    document.removeEventListener("selectionchange", this.selectionListener);
    document.removeEventListener("mousedown", this.clicDehors);
    window.removeEventListener("resize", this.redim);
    this.noeud.remove();
  }
}

/** Activité « document » (exercices, formatifs, sommatifs, défis) */
export function activiteDocument(t, opts) {
  const hote = el("div", { className: "activite-document" });
  let doc = null;
  const api = {
    noeud: hote,
    monter: async () => {
      if (doc) return;
      doc = new AstroTexte(hote, { depart: t.depart || "", page: t.page || {}, nom: t.nom || "Document1", onChange: () => opts.onChange() });
      api.astrotexte = doc;
      if (window.__astrotexte === undefined || window.__astrotexte === null) window.__astrotexte = doc; // tests navigateur
      requestAnimationFrame(() => doc.ajuster());
    },
    valeur: () => (doc ? doc.modele() : null),
    restaurer: (v) => { if (doc && v && typeof v === "object" && Array.isArray(v.blocs) && v.blocs.length) doc.restaurer(v); },
    verrouiller: (oui) => { if (doc) doc.verrouiller(oui); },
    reinitialiser: () => { if (doc) { doc.chargerHtml(t.depart || ""); doc.page = { ...doc.page, ...(t.page || {}) }; doc.appliquerPage(); } },
    detruire: () => { if (doc) { if (window.__astrotexte === doc) window.__astrotexte = null; doc.detruire(); } },
  };
  return api;
}
