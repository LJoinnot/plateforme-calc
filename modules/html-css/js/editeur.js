/*
 * editeur.js — Éditeur de code « comme un vrai » pour le module HTML et CSS.
 *
 * Disposition d'un éditeur de code de bureau (thème sombre) : barre d'activité, explorateur de fichiers,
 * onglets, numéros de ligne, coloration, autocomplétion, soulignement des erreurs, panneau « Problèmes »,
 * barre d'état (ligne, colonne, langage). À droite : un aperçu « navigateur » qui se met à jour en direct.
 * Aucun nom de logiciel ou de marque réel n'est affiché.
 *
 * Utilisation :
 *   const ed = await EditeurWeb.creer(conteneur, { fichiers: { "index.html": "…", "style.css": "…" }, onChange });
 *   ed.valeurs()                → { html, css }
 *   await ed.taper("index.html", texte, { apres: "<body>" })   (démonstrations animées)
 */
import { el, chargerScript, chargerCss } from "../../../noyau/js/outils.js";

let chargement = null;
function chargerCodeMirror() {
  if (!chargement) chargement = Promise.all([chargerScript("vendor/codemirror/codemirror.js"), chargerScript("modules/html-css/js/moteur/web-engine.js"), chargerCss("modules/html-css/css/editeur.css")]).then(() => window.CodeMirrorBundle);
  return chargement;
}
export const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Textes de l'éditeur en français (recherche, autocomplétion, erreurs)
const PHRASES = {
  "Find": "Rechercher", "Replace": "Remplacer", "next": "suivant", "previous": "précédent", "all": "tout", "match case": "respecter la casse",
  "regexp": "expression régulière", "by word": "mot entier", "replace": "remplacer", "replace all": "tout remplacer", "close": "fermer",
  "Go to line": "Aller à la ligne", "go": "aller", "Folded lines": "Lignes repliées", "Unfolded lines": "Lignes dépliées", "to": "à",
  "folded code": "code replié", "unfold": "déplier", "Fold line": "Replier la ligne", "Unfold line": "Déplier la ligne",
  "Completions": "Suggestions", "Diagnostics": "Problèmes", "No diagnostics": "Aucun problème", "Selection deleted": "Sélection supprimée",
};

const ICONE_FICHIER = { html: "‹›", css: "#" };
const langue = (nom) => (nom.endsWith(".css") ? "css" : "html");

export class EditeurWeb {
  static async creer(conteneur, options = {}) {
    const CM = await chargerCodeMirror();
    const ed = new EditeurWeb(CM, conteneur, options);
    return ed;
  }

  constructor(CM, conteneur, { fichiers = {}, onChange = null, lectureSeule = false, apercu = true, titreDossier = "MON-SITE" } = {}) {
    this.CM = CM;
    this.onChange = onChange;
    this.noms = Object.keys(fichiers);
    this.actif = this.noms[0];
    this.etats = {};
    this.lectureSeule = lectureSeule;
    this.problemes = [];

    // --- Structure -----------------------------------------------------------
    this.ongletsZone = el("div", { className: "ec-onglets", role: "tablist" });
    this.zoneCode = el("div", { className: "ec-code" });
    this.fil = el("div", { className: "ec-fil" });
    this.barreEtat = el("div", { className: "ec-etat" });
    this.listeProblemes = el("ul", { className: "ec-problemes-liste" });
    this.titreProblemes = el("button", { type: "button", className: "ec-problemes-titre", onclick: () => this.racine.classList.toggle("problemes-replies") }, "PROBLÈMES");
    this.explorateur = el("ul", { className: "ec-fichiers" });
    this.iframe = el("iframe", { className: "ec-apercu-cadre", title: "Aperçu de la page", sandbox: "" });
    this.adresse = el("span", { className: "ec-adresse-texte" }, "mon-site/index.html");

    this.racine = el("div", { className: "editeur-code" + (apercu ? "" : " sans-apercu") },
      el("div", { className: "ec-fenetre" },
        el("nav", { className: "ec-activite", "aria-hidden": "true" }, el("span", { className: "actif", title: "Explorateur" }, "❐"), el("span", { title: "Rechercher" }, "⌕")),
        el("aside", { className: "ec-cote" }, el("div", { className: "ec-cote-titre" }, "EXPLORATEUR"), el("div", { className: "ec-dossier" }, "⌄ " + titreDossier), this.explorateur),
        el("section", { className: "ec-principal" }, this.ongletsZone, this.fil, this.zoneCode,
          el("div", { className: "ec-problemes" }, this.titreProblemes, this.listeProblemes)),
        apercu ? el("section", { className: "ec-apercu", "aria-label": "Aperçu dans le navigateur" },
          el("div", { className: "ec-navigateur" },
            el("span", { className: "ec-pastilles", "aria-hidden": "true" }, el("i"), el("i"), el("i")),
            el("button", { type: "button", className: "ec-recharger", title: "Recharger l'aperçu", onclick: () => this.rafraichirApercu(true) }, "↻"),
            el("span", { className: "ec-adresse" }, this.adresse)),
          this.iframe) : null),
      this.barreEtat);
    conteneur.append(this.racine);

    // --- Un état CodeMirror par fichier --------------------------------------
    const { EditorState, EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, dropCursor, highlightSpecialChars,
      history, defaultKeymap, historyKeymap, indentWithTab, searchKeymap, highlightSelectionMatches, autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap,
      foldGutter, foldKeymap, indentOnInput, bracketMatching, syntaxHighlighting, HighlightStyle, indentUnit, lintGutter, linter, lintKeymap, html, css, tags } = CM;
    const couleurs = HighlightStyle.define([
      { tag: [tags.tagName, tags.angleBracket], color: "#569cd6" }, { tag: tags.attributeName, color: "#9cdcfe" }, { tag: tags.attributeValue, color: "#ce9178" },
      { tag: tags.string, color: "#ce9178" }, { tag: tags.comment, color: "#6a9955", fontStyle: "italic" }, { tag: tags.propertyName, color: "#9cdcfe" },
      { tag: [tags.className, tags.labelName], color: "#d7ba7d" }, { tag: tags.number, color: "#b5cea8" }, { tag: [tags.unit, tags.keyword, tags.atom], color: "#ce9178" },
      { tag: tags.color, color: "#ce9178" }, { tag: tags.documentMeta, color: "#808080" }, { tag: tags.processingInstruction, color: "#569cd6" }, { tag: tags.content, color: "#d4d4d4" },
    ]);
    const theme = EditorView.theme({
      "&": { color: "#d4d4d4", backgroundColor: "#1e1e1e", height: "100%" },
      ".cm-content": { caretColor: "#aeafad", fontFamily: "var(--police-code)" },
      ".cm-gutters": { backgroundColor: "#1e1e1e", color: "#858585", border: "none" },
      ".cm-activeLine": { backgroundColor: "#ffffff0a" }, ".cm-activeLineGutter": { backgroundColor: "transparent", color: "#c6c6c6" },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "#264f78 !important" },
      ".cm-tooltip": { backgroundColor: "#252526", border: "1px solid #454545", color: "#cccccc" },
      ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "#04395e", color: "#ffffff" },
      ".cm-panels": { backgroundColor: "#252526", color: "#cccccc" }, ".cm-matchingBracket": { backgroundColor: "#0064001a", outline: "1px solid #888" },
    }, { dark: true });
    const verifier = (nom) => linter((vue) => {
      const prob = this.problemes.filter((p) => p.fichier === nom && p.ligne >= 1 && p.ligne <= vue.state.doc.lines);
      return prob.map((p) => { const l = vue.state.doc.line(p.ligne); const debut = l.from + (l.text.length - l.text.trimStart().length); return { from: debut, to: Math.max(debut, l.to), severity: p.gravite === "erreur" ? "error" : p.gravite === "conseil" ? "info" : "warning", message: p.message }; });
    }, { delay: 300 });
    const ecoute = EditorView.updateListener.of((u) => {
      if (u.docChanged) { this.fichiers[this.actif] = u.state.doc.toString(); this.planifier(); }
      if (u.selectionSet || u.docChanged) this.majEtat();
    });
    this.fichiers = { ...fichiers };
    this.noms.forEach((nom) => {
      this.etats[nom] = EditorState.create({
        doc: fichiers[nom] || "",
        extensions: [
          lineNumbers(), highlightActiveLineGutter(), highlightSpecialChars(), history(), foldGutter(), drawSelection(), dropCursor(), indentOnInput(),
          bracketMatching(), closeBrackets(), autocompletion(), highlightActiveLine(), highlightSelectionMatches(), lintGutter(), indentUnit.of("  "),
          EditorState.tabSize.of(2), EditorState.readOnly.of(lectureSeule), EditorState.phrases.of(PHRASES),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...foldKeymap, ...completionKeymap, ...lintKeymap, indentWithTab]),
          langue(nom) === "css" ? css() : html({ autoCloseTags: true }), syntaxHighlighting(couleurs), theme, verifier(nom), ecoute,
        ],
      });
    });
    this.vue = new EditorView({ state: this.etats[this.actif], parent: this.zoneCode });
    this.dessinerOnglets();
    this.analyser();
    this.rafraichirApercu();
    this.majEtat();
  }

  dessinerOnglets() {
    this.ongletsZone.innerHTML = ""; this.explorateur.innerHTML = "";
    this.noms.forEach((nom) => {
      const ext = langue(nom);
      const nbErr = this.problemes.filter((p) => p.fichier === nom && p.gravite === "erreur").length;
      this.ongletsZone.append(el("button", { type: "button", role: "tab", className: "ec-onglet" + (nom === this.actif ? " actif" : ""), "aria-selected": String(nom === this.actif), dataset: { fichier: nom }, onclick: () => this.ouvrir(nom) },
        el("span", { className: "ec-icone ec-icone-" + ext, "aria-hidden": "true" }, ICONE_FICHIER[ext]), el("span", { className: "ec-nom" + (nbErr ? " en-erreur" : "") }, nom)));
      this.explorateur.append(el("li", {}, el("button", { type: "button", className: nom === this.actif ? "actif" : "", onclick: () => this.ouvrir(nom) },
        el("span", { className: "ec-icone ec-icone-" + ext, "aria-hidden": "true" }, ICONE_FICHIER[ext]), el("span", { className: "ec-nom" + (nbErr ? " en-erreur" : "") }, nom), nbErr ? el("span", { className: "ec-compte" }, String(nbErr)) : null)));
    });
    this.fil.textContent = "mon-site › " + this.actif;
  }

  ouvrir(nom) {
    if (!this.etats[nom] || nom === this.actif) return;
    this.etats[this.actif] = this.vue.state;
    this.actif = nom;
    this.vue.setState(this.etats[nom]);
    this.dessinerOnglets();
    this.majEtat();
  }

  majEtat() {
    const st = this.vue.state, pos = st.selection.main.head, l = st.doc.lineAt(pos);
    const nbErr = this.problemes.filter((p) => p.gravite === "erreur").length, nbAv = this.problemes.length - nbErr;
    this.barreEtat.innerHTML = "";
    this.barreEtat.append(
      el("span", { className: "ec-etat-problemes", title: "Erreurs et avertissements" }, `⊗ ${nbErr}  ⚠ ${nbAv}`),
      el("span", { className: "ec-etat-droite" },
        el("span", {}, `Ln ${l.number}, Col ${pos - l.from + 1}`), el("span", {}, "Espaces : 2"), el("span", {}, "UTF-8"), el("span", {}, langue(this.actif) === "css" ? "CSS" : "HTML")));
  }

  valeurs() {
    this.etats[this.actif] = this.vue.state;
    return { html: this.fichiers["index.html"] || "", css: this.fichiers["style.css"] != null ? this.fichiers["style.css"] : null };
  }

  planifier() {
    clearTimeout(this.minuteur);
    this.minuteur = setTimeout(() => { this.analyser(); this.rafraichirApercu(); if (this.onChange) this.onChange(this.valeurs()); }, 350);
  }

  analyser() {
    this.problemes = window.WebEngine.diagnose(this.valeurs());
    this.listeProblemes.innerHTML = "";
    if (!this.problemes.length) this.listeProblemes.append(el("li", { className: "ec-aucun" }, "Aucun problème détecté."));
    this.problemes.forEach((p) => {
      const icone = p.gravite === "erreur" ? "⊗" : p.gravite === "conseil" ? "ⓘ" : "⚠";
      this.listeProblemes.append(el("li", {}, el("button", { type: "button", className: "ec-probleme ec-" + p.gravite, onclick: () => this.allerA(p.fichier, p.ligne) },
        el("span", { className: "ec-probleme-icone", "aria-hidden": "true" }, icone), el("span", { className: "ec-probleme-texte" }, p.message), el("span", { className: "ec-probleme-lieu" }, `${p.fichier} [Ln ${p.ligne}]`))));
    });
    this.titreProblemes.textContent = `PROBLÈMES ${this.problemes.length ? "(" + this.problemes.length + ")" : ""}`;
    this.dessinerOnglets();
    this.majEtat();
  }

  allerA(fichier, ligne) {
    if (this.etats[fichier]) this.ouvrir(fichier);
    const doc = this.vue.state.doc, l = doc.line(Math.max(1, Math.min(ligne, doc.lines)));
    this.vue.dispatch({ selection: { anchor: l.from }, scrollIntoView: true });
    this.vue.focus();
  }

  // Aperçu : la page de l'élève, avec style.css injecté à la place du <link> (aucun script exécuté : sandbox vide)
  rafraichirApercu(force) {
    if (!this.iframe.isConnected) return;
    const { html, css } = this.valeurs();
    let page = html;
    if (css != null) page = page.replace(/<link\b[^>]*href\s*=\s*["']?(\.\/)?style\.css["']?[^>]*>/gi, () => `<style>\n${css}\n</style>`);
    if (force || page !== this.dernierApercu) { this.iframe.srcdoc = page; this.dernierApercu = page; }
  }

  /** Démonstration animée : tape `texte` dans `fichier`, caractère par caractère (après le repère `apres`, ou à la fin). */
  async taper(fichier, texte, { apres = null, avant = null, vitesse = 35, signal = null } = {}) {
    this.ouvrir(fichier);
    const doc = () => this.vue.state.doc.toString();
    let pos = doc().length;
    if (apres != null) { const k = doc().indexOf(apres); if (k >= 0) pos = k + apres.length; }
    else if (avant != null) { const k = doc().indexOf(avant); if (k >= 0) pos = k; }
    for (const c of texte) {
      if (signal && signal.annule) return;
      this.vue.dispatch({ changes: { from: pos, insert: c }, selection: { anchor: pos + 1 }, scrollIntoView: true, userEvent: "input.type" });
      pos += c.length;
      await attendre(c === "\n" ? vitesse * 4 : vitesse);
    }
    this.analyser(); this.rafraichirApercu();
  }

  remplacerTout(fichiers) {
    Object.entries(fichiers).forEach(([nom, txt]) => {
      if (!this.etats[nom]) return;
      if (nom === this.actif) this.vue.dispatch({ changes: { from: 0, to: this.vue.state.doc.length, insert: txt } });
      else { this.etats[nom] = this.etats[nom].update({ changes: { from: 0, to: this.etats[nom].doc.length, insert: txt } }).state; this.fichiers[nom] = txt; }
    });
    this.analyser(); this.rafraichirApercu();
  }

  detruire() { clearTimeout(this.minuteur); this.vue.destroy(); this.racine.remove(); }
}
