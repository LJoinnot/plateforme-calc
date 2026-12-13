/*
 * editeur.js — Éditeur de code « comme un vrai » pour le module HTML et CSS.
 *
 * Disposition d'un éditeur de code de bureau (thème sombre) : barre d'activité, explorateur avec dossiers,
 * onglets, numéros de ligne, coloration, autocomplétion, soulignement des erreurs, panneau « Problèmes »,
 * barre d'état (ligne, colonne, langage). À droite : un aperçu « navigateur » qui se met à jour en direct,
 * où l'on peut suivre les liens entre les pages du site (une page introuvable affiche une erreur 404).
 * Aucun nom de logiciel ou de marque réel n'est affiché.
 *
 * Utilisation :
 *   const ed = await EditeurWeb.creer(conteneur, {
 *     projet: { "index.html": "…", "css/style.css": "…", "images/chat.png": "" , "pages/": "" },
 *     medias: { "images/chat.png": "modules/html-css/contenu/medias/chat.svg" },   // vrais fichiers pour l'aperçu
 *     arborescence: true,                                   // l'élève peut créer / supprimer fichiers et dossiers
 *     onChange });
 *   ed.valeurs()                → { projet, page }   (à passer à WebEngine.gradeAll)
 *   await ed.taper("index.html", texte, { apres: "<body>" })   (démonstrations animées)
 */
import { el, chargerScript, chargerCss } from "../../../noyau/js/outils.js";
import { attendreDemo } from "../../../noyau/js/vitesse-demo.js";

let chargement = null;
function chargerCodeMirror() {
  if (!chargement) chargement = Promise.all([chargerScript("vendor/codemirror/codemirror.js"), chargerScript("modules/html-css/js/moteur/web-engine.js"), chargerCss("modules/html-css/css/editeur.css")]).then(() => window.CodeMirrorBundle);
  return chargement;
}
export const attendre = (ms) => attendreDemo(ms); // démonstrations : suit le réglage de vitesse

// Textes de l'éditeur en français (recherche, autocomplétion, erreurs)
const PHRASES = {
  "Find": "Rechercher", "Replace": "Remplacer", "next": "suivant", "previous": "précédent", "all": "tout", "match case": "respecter la casse",
  "regexp": "expression régulière", "by word": "mot entier", "replace": "remplacer", "replace all": "tout remplacer", "close": "fermer",
  "Go to line": "Aller à la ligne", "go": "aller", "Folded lines": "Lignes repliées", "Unfolded lines": "Lignes dépliées", "to": "à",
  "folded code": "code replié", "unfold": "déplier", "Fold line": "Replier la ligne", "Unfold line": "Déplier la ligne",
  "Completions": "Suggestions", "Diagnostics": "Problèmes", "No diagnostics": "Aucun problème", "Selection deleted": "Sélection supprimée",
};

const type = (nom) => (/\.css$/i.test(nom) ? "css" : /\.html?$/i.test(nom) ? "html" : /\.(png|jpe?g|gif|svg|webp)$/i.test(nom) ? "image" : "autre");
const ICONE = { html: "‹›", css: "#", image: "▣", autre: "≡" };
const estDossier = (c) => c.endsWith("/");
const nomCourt = (c) => (estDossier(c) ? c.slice(0, -1) : c).split("/").pop();
const parent = (c) => { const s = estDossier(c) ? c.slice(0, -1) : c; const k = s.lastIndexOf("/"); return k < 0 ? "" : s.slice(0, k + 1); };
const NOM_VALIDE = /^[a-zA-Z0-9][\w.-]*$/;

export class EditeurWeb {
  static async creer(conteneur, options = {}) {
    const CM = await chargerCodeMirror();
    return new EditeurWeb(CM, conteneur, options);
  }

  constructor(CM, conteneur, { projet = null, fichiers = null, medias = {}, onChange = null, lectureSeule = false, apercu = true, arborescence = false, titreDossier = "MON-SITE", page = "index.html" } = {}) {
    this.CM = CM;
    this.onChange = onChange;
    this.medias = medias;
    this.lectureSeule = lectureSeule;
    this.arborescence = arborescence && !lectureSeule;
    this.titreDossier = titreDossier;
    this.problemes = [];
    this.projet = { ...(projet || fichiers || {}) };
    this.etats = {};
    this.ouverts = [];
    this.replies = new Set();
    this.pageApercu = page;
    this.historique = [page];

    // --- Structure -----------------------------------------------------------
    this.ongletsZone = el("div", { className: "ec-onglets", role: "tablist" });
    this.zoneCode = el("div", { className: "ec-code" });
    this.zoneImage = el("div", { className: "ec-image", hidden: true });
    this.fil = el("div", { className: "ec-fil" });
    this.barreEtat = el("div", { className: "ec-etat" });
    this.listeProblemes = el("ul", { className: "ec-problemes-liste" });
    this.titreProblemes = el("button", { type: "button", className: "ec-problemes-titre", onclick: () => this.racine.classList.toggle("problemes-replies") }, "PROBLÈMES");
    this.explorateur = el("ul", { className: "ec-fichiers", role: "tree" });
    this.iframe = el("iframe", { className: "ec-apercu-cadre", title: "Aperçu de la page", sandbox: "allow-scripts" });
    this.adresse = el("span", { className: "ec-adresse-texte" });
    const outilsArbo = this.arborescence ? el("span", { className: "ec-outils-arbo" },
      el("button", { type: "button", title: "Nouveau fichier", "aria-label": "Nouveau fichier", onclick: () => this.demanderNom("fichier") }, "+🗎"),
      el("button", { type: "button", title: "Nouveau dossier", "aria-label": "Nouveau dossier", onclick: () => this.demanderNom("dossier") }, "+🗀"),
      el("button", { type: "button", title: "Supprimer l'élément sélectionné", "aria-label": "Supprimer", onclick: () => this.supprimerSelection() }, "🗑")) : null;

    this.racine = el("div", { className: "editeur-code" + (apercu ? "" : " sans-apercu") },
      el("div", { className: "ec-fenetre" },
        el("nav", { className: "ec-activite", "aria-hidden": "true" }, el("span", { className: "actif", title: "Explorateur" }, "❐"), el("span", { title: "Rechercher" }, "⌕")),
        el("aside", { className: "ec-cote" }, el("div", { className: "ec-cote-titre" }, "EXPLORATEUR"),
          el("div", { className: "ec-dossier" }, el("span", { className: "ec-dossier-nom" }, "⌄ " + titreDossier), outilsArbo), this.explorateur),
        el("section", { className: "ec-principal" }, this.ongletsZone, this.fil, this.zoneCode, this.zoneImage,
          el("div", { className: "ec-problemes" }, this.titreProblemes, this.listeProblemes)),
        apercu ? el("section", { className: "ec-apercu", "aria-label": "Aperçu dans le navigateur" },
          el("div", { className: "ec-navigateur" },
            el("span", { className: "ec-pastilles", "aria-hidden": "true" }, el("i"), el("i"), el("i")),
            el("button", { type: "button", className: "ec-nav-bouton", title: "Page précédente", "aria-label": "Page précédente", onclick: () => this.precedente() }, "←"),
            el("button", { type: "button", className: "ec-nav-bouton", title: "Recharger l'aperçu", "aria-label": "Recharger l'aperçu", onclick: () => this.rafraichirApercu(true) }, "↻"),
            el("span", { className: "ec-adresse" }, this.adresse)),
          this.iframe) : null),
      this.barreEtat);
    conteneur.append(this.racine);

    // Liens cliqués dans l'aperçu : la page envoie le chemin demandé (voir pageApercu)
    this.surMessage = (e) => {
      if (e.source !== this.iframe.contentWindow || !e.data || e.data.type !== "ec-lien") return;
      this.naviguer(e.data.href);
    };
    window.addEventListener("message", this.surMessage);

    // --- CodeMirror ----------------------------------------------------------
    const { EditorView, HighlightStyle, tags, linter } = CM;
    this.couleurs = HighlightStyle.define([
      { tag: [tags.tagName, tags.angleBracket], color: "#569cd6" }, { tag: tags.attributeName, color: "#9cdcfe" }, { tag: tags.attributeValue, color: "#ce9178" },
      { tag: tags.string, color: "#ce9178" }, { tag: tags.comment, color: "#6a9955", fontStyle: "italic" }, { tag: tags.propertyName, color: "#9cdcfe" },
      { tag: [tags.className, tags.labelName], color: "#d7ba7d" }, { tag: tags.number, color: "#b5cea8" }, { tag: [tags.unit, tags.keyword, tags.atom], color: "#ce9178" },
      { tag: tags.color, color: "#ce9178" }, { tag: tags.documentMeta, color: "#808080" }, { tag: tags.processingInstruction, color: "#569cd6" }, { tag: tags.content, color: "#d4d4d4" },
    ]);
    this.theme = EditorView.theme({
      "&": { color: "#d4d4d4", backgroundColor: "#1e1e1e", height: "100%" },
      ".cm-content": { caretColor: "#aeafad", fontFamily: "var(--police-code)" },
      ".cm-gutters": { backgroundColor: "#1e1e1e", color: "#858585", border: "none" },
      ".cm-activeLine": { backgroundColor: "#ffffff0a" }, ".cm-activeLineGutter": { backgroundColor: "transparent", color: "#c6c6c6" },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "#264f78 !important" },
      ".cm-tooltip": { backgroundColor: "#252526", border: "1px solid #454545", color: "#cccccc", maxWidth: "min(480px, 90vw)", whiteSpace: "normal" },
      ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "#04395e", color: "#ffffff" },
      ".cm-panels": { backgroundColor: "#252526", color: "#cccccc" }, ".cm-matchingBracket": { backgroundColor: "#0064001a", outline: "1px solid #888" },
    }, { dark: true });
    this.verifier = (nom) => linter((vue) => {
      const prob = this.problemes.filter((p) => p.fichier === nom && p.ligne >= 1 && p.ligne <= vue.state.doc.lines);
      return prob.map((p) => { const l = vue.state.doc.line(p.ligne); const debut = l.from + (l.text.length - l.text.trimStart().length); return { from: debut, to: Math.max(debut, l.to), severity: p.gravite === "erreur" ? "error" : p.gravite === "conseil" ? "info" : "warning", message: p.message }; });
    }, { delay: 300 });
    this.ecoute = EditorView.updateListener.of((u) => {
      if (u.docChanged && this.actif) { this.projet[this.actif] = u.state.doc.toString(); this.planifier(); }
      if (u.selectionSet || u.docChanged) this.majEtat();
    });

    const premier = this.projet[page] != null ? page : this.fichiersTexte()[0];
    this.vue = new EditorView({ parent: this.zoneCode });
    if (premier) this.ouvrir(premier);
    this.analyser();
    this.rafraichirApercu();
  }

  // --- Fichiers ----------------------------------------------------------------
  fichiersTexte() { return Object.keys(this.projet).filter((c) => !estDossier(c) && (type(c) === "html" || type(c) === "css")).sort(); }

  etatPour(nom) {
    if (this.etats[nom]) return this.etats[nom];
    const { EditorState, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, dropCursor, highlightSpecialChars,
      history, defaultKeymap, historyKeymap, indentWithTab, searchKeymap, highlightSelectionMatches, autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap,
      foldGutter, foldKeymap, indentOnInput, bracketMatching, syntaxHighlighting, indentUnit, lintGutter, lintKeymap, html, css } = this.CM;
    this.etats[nom] = EditorState.create({
      doc: this.projet[nom] || "",
      extensions: [
        lineNumbers(), highlightActiveLineGutter(), highlightSpecialChars(), history(), foldGutter(), drawSelection(), dropCursor(), indentOnInput(),
        bracketMatching(), closeBrackets(), autocompletion(), highlightActiveLine(), highlightSelectionMatches(), lintGutter(), indentUnit.of("  "),
        EditorState.tabSize.of(2), EditorState.readOnly.of(this.lectureSeule), EditorState.phrases.of(PHRASES),
        keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...foldKeymap, ...completionKeymap, ...lintKeymap, indentWithTab]),
        type(nom) === "css" ? css() : html({ autoCloseTags: true }), syntaxHighlighting(this.couleurs), this.theme, this.verifier(nom), this.ecoute,
      ],
    });
    return this.etats[nom];
  }

  ouvrir(nom) {
    if (this.projet[nom] == null || estDossier(nom)) return;
    this.selection = nom;
    if (this.actif && this.etats[this.actif]) this.etats[this.actif] = this.vue.state;
    if (!this.ouverts.includes(nom)) this.ouverts.push(nom);
    if (type(nom) === "image") {
      this.actif = null;
      this.zoneCode.hidden = true; this.zoneImage.hidden = false;
      this.zoneImage.innerHTML = "";
      this.zoneImage.append(this.medias[nom] ? el("img", { src: this.medias[nom], alt: "" }) : el("p", {}, "Image (aperçu indisponible)"), el("p", { className: "ec-image-nom" }, nom));
      this.imageActive = nom;
    } else {
      this.imageActive = null;
      this.zoneCode.hidden = false; this.zoneImage.hidden = true;
      this.actif = nom;
      this.vue.setState(this.etatPour(nom));
      if (type(nom) === "html" && this.pageApercu !== nom) { this.pageApercu = nom; this.historique.push(nom); this.rafraichirApercu(); }
    }
    this.dessiner();
    this.majEtat();
  }

  fermer(nom) {
    this.ouverts = this.ouverts.filter((x) => x !== nom);
    if (nom === this.actif || nom === this.imageActive) {
      const suivant = this.ouverts[this.ouverts.length - 1];
      if (this.actif && this.etats[this.actif]) this.etats[this.actif] = this.vue.state;
      this.actif = null; this.imageActive = null;
      if (suivant) this.ouvrir(suivant); else { this.zoneCode.hidden = true; this.zoneImage.hidden = true; }
    }
    this.dessiner(); this.majEtat();
  }

  // Arbre : dossiers (déduits des chemins ou déclarés « dossier/ ») puis fichiers, par ordre alphabétique
  arbre() {
    const noeuds = new Set();
    Object.keys(this.projet).forEach((c) => {
      const parts = c.split("/");
      for (let k = 1; k < parts.length; k++) noeuds.add(parts.slice(0, k).join("/") + "/");
      if (!estDossier(c)) noeuds.add(c);
    });
    const enfants = (dossier) => [...noeuds].filter((c) => parent(c) === dossier).sort((a, b) => (estDossier(b) - estDossier(a)) || a.localeCompare(b));
    return enfants;
  }

  dessiner() {
    // Onglets
    this.ongletsZone.innerHTML = "";
    this.ouverts.forEach((nom) => {
      const t = type(nom), actif = nom === this.actif || nom === this.imageActive;
      const nbErr = this.problemes.filter((p) => p.fichier === nom && p.gravite === "erreur").length;
      this.ongletsZone.append(el("div", { className: "ec-onglet" + (actif ? " actif" : ""), role: "tab", "aria-selected": String(actif), dataset: { fichier: nom } },
        el("button", { type: "button", className: "ec-onglet-ouvrir", title: nom, onclick: () => this.ouvrir(nom) },
          el("span", { className: "ec-icone ec-icone-" + t, "aria-hidden": "true" }, ICONE[t]), el("span", { className: "ec-nom" + (nbErr ? " en-erreur" : "") }, nomCourt(nom))),
        el("button", { type: "button", className: "ec-onglet-fermer", title: "Fermer", "aria-label": "Fermer " + nom, onclick: () => this.fermer(nom) }, "×")));
    });
    // Explorateur
    this.explorateur.innerHTML = "";
    const enfants = this.arbre();
    const dessinerNiveau = (dossier, profondeur) => {
      enfants(dossier).forEach((c) => {
        const d = estDossier(c), t = d ? "dossier" : type(c), replie = this.replies.has(c);
        const nbErr = this.problemes.filter((p) => (d ? p.fichier.startsWith(c) : p.fichier === c) && p.gravite === "erreur").length;
        this.explorateur.append(el("li", { role: "treeitem" }, el("button", {
          type: "button", className: (c === this.selection ? "actif" : "") + (d ? " ec-dossier-ligne" : ""), style: `padding-left:${10 + profondeur * 14}px`, dataset: { chemin: c },
          onclick: () => { this.selection = c; if (d) { replie ? this.replies.delete(c) : this.replies.add(c); this.dessiner(); } else this.ouvrir(c); },
        },
        d ? el("span", { className: "ec-fleche", "aria-hidden": "true" }, replie ? "›" : "⌄") : el("span", { className: "ec-icone ec-icone-" + t, "aria-hidden": "true" }, ICONE[t]),
        el("span", { className: "ec-nom" + (nbErr ? " en-erreur" : "") }, nomCourt(c)), nbErr ? el("span", { className: "ec-compte" }, String(nbErr)) : null)));
        if (d && !replie) dessinerNiveau(c, profondeur + 1);
        if (this.saisie && this.saisie.dossier === c && !replie) this.explorateur.append(this.saisie.ligne(profondeur + 1));
      });
    };
    dessinerNiveau("", 0);
    if (this.saisie && this.saisie.dossier === "") this.explorateur.append(this.saisie.ligne(0));
    this.fil.textContent = (this.actif || this.imageActive || "").split("/").reduce((acc, x) => acc + " › " + x, this.titreDossier.toLowerCase());
  }

  // Création d'un fichier ou d'un dossier : champ de saisie dans l'arbre, comme dans un vrai éditeur
  demanderNom(quoi) {
    const sel = this.selection || "";
    const dossier = estDossier(sel) ? sel : parent(sel);
    const champ = el("input", { type: "text", className: "ec-saisie", "aria-label": quoi === "dossier" ? "Nom du nouveau dossier" : "Nom du nouveau fichier", spellcheck: false });
    const erreur = el("div", { className: "ec-saisie-erreur", role: "alert" });
    const valider = () => {
      const nom = champ.value.trim();
      if (!nom) { this.saisie = null; this.dessiner(); return; }
      if (!NOM_VALIDE.test(nom)) { erreur.textContent = "Nom invalide : lettres, chiffres, - _ et . seulement, sans espace ni accent."; return; }
      const chemin = dossier + nom + (quoi === "dossier" ? "/" : "");
      if (this.projet[chemin] != null || this.arbre()(dossier).some((c) => nomCourt(c).toLowerCase() === nom.toLowerCase())) { erreur.textContent = "Ce nom existe déjà ici."; return; }
      if (quoi === "fichier" && type(nom) === "autre") { erreur.textContent = "Termine le nom par .html ou .css (par exemple contact.html)."; return; }
      this.saisie = null;
      this.projet[chemin] = "";
      this.replies.delete(dossier);
      if (quoi === "fichier") this.ouvrir(chemin); else { this.selection = chemin; this.dessiner(); }
      this.planifier();
    };
    champ.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); valider(); } if (e.key === "Escape") { this.saisie = null; this.dessiner(); } });
    champ.addEventListener("blur", () => setTimeout(() => { if (this.saisie && this.saisie.champ === champ) valider(); }, 150));
    this.saisie = { dossier, champ, ligne: (prof) => el("li", { className: "ec-saisie-ligne", style: `padding-left:${10 + prof * 14}px` },
      el("span", { className: "ec-icone", "aria-hidden": "true" }, quoi === "dossier" ? "🗀" : "🗎"), champ, erreur) };
    this.replies.delete(dossier);
    this.dessiner();
    champ.focus();
  }

  supprimerSelection() {
    const c = this.selection;
    if (!c || this.projet[c] === undefined && !estDossier(c)) return;
    if (!this.confirmationSuppression || this.confirmationSuppression !== c) {
      this.confirmationSuppression = c;
      this.notifierBarre(`Clique encore sur 🗑 pour supprimer « ${nomCourt(c)} »${estDossier(c) ? " et tout son contenu" : ""}.`);
      setTimeout(() => { if (this.confirmationSuppression === c) this.confirmationSuppression = null; }, 4000);
      return;
    }
    this.confirmationSuppression = null;
    Object.keys(this.projet).filter((x) => x === c || (estDossier(c) && x.startsWith(c))).forEach((x) => { delete this.projet[x]; delete this.etats[x]; this.ouverts = this.ouverts.filter((o) => o !== x); });
    if (this.actif && this.projet[this.actif] == null) { this.actif = null; this.zoneCode.hidden = true; }
    if (this.imageActive && this.projet[this.imageActive] == null) { this.imageActive = null; this.zoneImage.hidden = true; }
    // Le dossier parent reste visible même vide
    const p = parent(c); if (p && !Object.keys(this.projet).some((x) => x.startsWith(p))) this.projet[p] = "";
    this.selection = p || null;
    this.planifier(); this.dessiner(); this.majEtat();
  }

  notifierBarre(texte) { this.messageBarre = texte; this.majEtat(); clearTimeout(this.minuteurBarre); this.minuteurBarre = setTimeout(() => { this.messageBarre = null; this.majEtat(); }, 4000); }

  majEtat() {
    const nbErr = this.problemes.filter((p) => p.gravite === "erreur").length, nbAv = this.problemes.length - nbErr;
    this.barreEtat.innerHTML = "";
    const droite = el("span", { className: "ec-etat-droite" });
    if (this.actif) {
      const st = this.vue.state, pos = st.selection.main.head, l = st.doc.lineAt(pos);
      droite.append(el("span", {}, `Ln ${l.number}, Col ${pos - l.from + 1}`), el("span", {}, "Espaces : 2"), el("span", {}, "UTF-8"), el("span", {}, type(this.actif) === "css" ? "CSS" : "HTML"));
    }
    this.barreEtat.append(el("span", { className: "ec-etat-problemes", title: "Erreurs et avertissements" }, `⊗ ${nbErr}  ⚠ ${nbAv}`),
      this.messageBarre ? el("span", { className: "ec-etat-message" }, this.messageBarre) : null, droite);
  }

  valeurs() {
    if (this.actif && this.etats[this.actif]) this.etats[this.actif] = this.vue.state;
    return { projet: { ...this.projet }, page: "index.html" };
  }

  planifier() {
    clearTimeout(this.minuteur);
    this.minuteur = setTimeout(() => { this.analyser(); this.rafraichirApercu(); if (this.onChange) this.onChange(this.valeurs()); }, 350);
  }

  analyser() {
    this.problemes = window.WebEngine.diagnose({ projet: this.projet });
    this.listeProblemes.innerHTML = "";
    if (!this.problemes.length) this.listeProblemes.append(el("li", { className: "ec-aucun" }, "Aucun problème détecté."));
    this.problemes.forEach((p) => {
      const icone = p.gravite === "erreur" ? "⊗" : p.gravite === "conseil" ? "ⓘ" : "⚠";
      this.listeProblemes.append(el("li", {}, el("button", { type: "button", className: "ec-probleme ec-" + p.gravite, onclick: () => this.allerA(p.fichier, p.ligne) },
        el("span", { className: "ec-probleme-icone", "aria-hidden": "true" }, icone), el("span", { className: "ec-probleme-texte" }, p.message), el("span", { className: "ec-probleme-lieu" }, `${nomCourt(p.fichier)} [Ln ${p.ligne}]`))));
    });
    this.titreProblemes.textContent = `PROBLÈMES ${this.problemes.length ? "(" + this.problemes.length + ")" : ""}`;
    this.dessiner();
    this.majEtat();
  }

  allerA(fichier, ligne) {
    if (this.projet[fichier] == null) return;
    this.ouvrir(fichier);
    const doc = this.vue.state.doc, l = doc.line(Math.max(1, Math.min(ligne, doc.lines)));
    this.vue.dispatch({ selection: { anchor: l.from }, scrollIntoView: true });
    this.vue.focus();
  }

  // --- Aperçu « navigateur » ------------------------------------------------------
  naviguer(href) {
    const W = window.WebEngine;
    if (/^#/.test(href)) return;
    if (/^[a-z]+:/i.test(href)) { this.afficherErreur(href, "Cet aperçu n'ouvre que les pages de ton site (pas les sites extérieurs)."); return; }
    const cible = W.resoudre(this.pageApercu, href);
    const page = cible != null && this.projet[cible] != null ? cible : cible != null && this.projet[cible.replace(/\/?$/, "/") + "index.html"] != null ? cible.replace(/\/?$/, "/") + "index.html" : null;
    if (!page || type(page) !== "html") { this.afficherErreur(cible || href); return; }
    this.pageApercu = page; this.historique.push(page);
    this.rafraichirApercu(true);
  }
  precedente() { if (this.historique.length > 1) { this.historique.pop(); this.pageApercu = this.historique[this.historique.length - 1]; this.rafraichirApercu(true); } }

  afficherErreur(chemin, detail) {
    this.adresse.textContent = "mon-site/" + chemin;
    this.dernierApercu = null;
    this.iframe.srcdoc = `<!DOCTYPE html><meta charset="utf-8"><body style="font-family:system-ui,sans-serif;padding:2rem;color:#3c4043;overflow-wrap:anywhere"><h1 style="font-weight:400">404 — Page introuvable</h1><p>Le serveur n'a trouvé aucun fichier à l'adresse <code>${String(chemin).replace(/[<>&"]/g, "")}</code>.</p><p>${detail || "Vérifie le nom du fichier, les majuscules et le chemin (dossiers, ../)."}</p></body>`;
  }

  // La page de l'élève : CSS reliés injectés, images remplacées par les vrais fichiers, liens interceptés.
  rafraichirApercu(force) {
    if (!this.iframe.isConnected) return;
    const W = window.WebEngine;
    if (this.projet[this.pageApercu] == null) this.pageApercu = this.projet["index.html"] != null ? "index.html" : this.fichiersTexte().find((c) => type(c) === "html") || "index.html";
    const chemin = this.pageApercu;
    this.adresse.textContent = "mon-site/" + chemin;
    let page = this.projet[chemin] || "";
    const abs = (u) => new URL(u, document.baseURI).href;
    page = page.replace(/<link\b[^>]*>/gi, (balise) => {
      if (!/stylesheet/i.test(balise)) return balise;
      const m = /href\s*=\s*["']?([^"'\s>]+)/i.exec(balise); if (!m) return balise;
      const cible = W.resoudre(chemin, m[1]);
      return cible != null && this.projet[cible] != null ? `<style>\n${this.projet[cible]}\n</style>` : "";
    });
    page = page.replace(/(<img\b[^>]*\bsrc\s*=\s*["']?)([^"'\s>]+)/gi, (tout, debut, src) => {
      const cible = W.resoudre(chemin, src);
      return debut + (cible != null && this.medias[cible] && this.projet[cible] != null ? abs(this.medias[cible]) : /^https?:/i.test(src) ? "about:blank" : "about:blank#introuvable");
    });
    // Seul script de l'aperçu : il renvoie les clics sur les liens à l'éditeur (aucun script de l'élève n'est exécuté).
    page = page.replace(/<script\b[\s\S]*?<\/script>/gi, "");
    const relais = `<script>document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;e.preventDefault();parent.postMessage({type:"ec-lien",href:a.getAttribute("href")},"*");});<\/script>`;
    page = /<\/body>/i.test(page) ? page.replace(/<\/body>/i, relais + "</body>") : page + relais;
    if (force || page !== this.dernierApercu) { this.iframe.srcdoc = page; this.dernierApercu = page; }
  }

  /** Démonstration animée : tape `texte` dans `fichier`, caractère par caractère (après le repère `apres`, ou à la fin). */
  async taper(fichier, texte, { apres = null, avant = null, vitesse = 35, signal = null } = {}) {
    if (this.projet[fichier] == null) this.projet[fichier] = "";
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

  remplacerTout(projet) {
    this.projet = { ...projet };
    this.etats = {};
    this.ouverts = this.ouverts.filter((o) => this.projet[o] != null);
    const a = this.actif && this.projet[this.actif] != null ? this.actif : this.projet["index.html"] != null ? "index.html" : this.fichiersTexte()[0];
    this.actif = null;
    if (a) this.ouvrir(a);
    this.analyser(); this.rafraichirApercu(true);
  }

  // Épreuve terminée ou envoi en cours : plus aucune saisie possible (l'aperçu reste visible).
  verrouiller(oui) { this.racine.inert = !!oui; this.racine.classList.toggle("editeur-verrouille", !!oui); }
  detruire() { clearTimeout(this.minuteur); window.removeEventListener("message", this.surMessage); this.vue.destroy(); this.racine.remove(); }
}
