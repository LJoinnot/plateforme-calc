/*
 * tableur.js — Tableur Univer habillé et francisé « comme LibreOffice Calc ».
 *
 * Univer calcule avec des noms de fonctions anglais et la virgule comme séparateur.
 * Cette couche fait en sorte que l'élève ne voie et ne tape QUE du français :
 *   - ligne de saisie maison (Zone de nom | ƒx Σ = | contenu) placée sous la barre d'outils, comme dans Calc ;
 *   - formule tapée dans la cellule (=SOMME(B2;B3)) traduite à la validation ;
 *   - F2 / double-clic sur une formule : la cellule s'édite en français ;
 *   - suggestions de fonctions en français (dans la cellule et dans la ligne de saisie) + assistant ƒx ;
 *   - nombres affichés à la française (12,5), erreurs en français (#NOM?, #VALEUR!, #N/D : voir tools/vendor/franciser.js) ;
 *   - barre de menus, barre d'état (Moyenne ; Somme), police Liberation Sans 10, tailles de lignes/colonnes de Calc.
 */
import { chargerScript, chargerCss, el } from "../../../noyau/js/outils.js";
import { FONCTIONS, PAR_NOM, CATEGORIES } from "./fonctions-fr.js";
import * as F from "./tableur-format.js";
import { academie } from "../../../noyau/js/academie.js";
import { attendreDemo } from "../../../noyau/js/vitesse-demo.js";

const E = window.CalcEngine;
let chargement = null;

export function chargerUniver() {
  if (!chargement) {
    chargement = Promise.all([chargerCss("vendor/univer/univer.css"), chargerScript("vendor/univer/univer.js")]).then(() => window.UniverBundle);
  }
  return chargement;
}

const FORMAT_STANDARD = "[$-40C]General"; // « Standard » à la française : 12,5
const FORMATS = { monetaire: '#,##0.00 "€"', pourcent: "0%", decimal: "0.00" };
const NB_LIGNES = 100, NB_COLONNES = 26;
const nf = new Intl.NumberFormat("fr-BE", { maximumFractionDigits: 10 });
// Commandes qui déplaceraient les cellules (les réponses ne seraient plus aux cellules attendues) ou ajouteraient des feuilles
const COMMANDES_BLOQUEES = /insert-(row|col|range|multi)|remove-(row|col|range)|delete-range|insert-sheet|remove-sheet|copy-sheet|move-(rows|cols|range)|delete-worksheet|insert-worksheet/;

// Fonctions qui portent le même nom en français et en anglais (Univer les connaît déjà).
const MEME_NOM_QU_EN_ANGLAIS = new Set(["MIN", "MAX", "ABS", "MOD", "INDEX", "DATE", "CONCAT"]);
const TYPE_UNIVER = { "Mathématiques": 2, "Statistiques": 3, "Logique": 7, "Texte": 6, "Date et heure": 1, "Recherche": 4 };
const DETAILS_ARGUMENTS = [
  [/^Nombre/, "Nombre, cellule ou plage de cellules."],
  [/^Plage/, "Plage de cellules, par exemple B2:B9."],
  [/^Critère/, "Condition entre guillemets, par exemple \">10\" ou \"Nord\"."],
  [/^Texte/, "Texte entre guillemets ou cellule qui contient du texte."],
  [/^Test/, "Comparaison qui donne VRAI ou FAUX, par exemple B2>=10."],
  [/^Alors_valeur/, "Résultat affiché si le test est VRAI."],
  [/^Sinon_valeur/, "Résultat affiché si le test est FAUX."],
  [/^Valeur logique/, "Comparaison qui donne VRAI ou FAUX."],
  [/^Valeur si erreur/, "Résultat affiché si le calcul produit une erreur."],
  [/^Valeur/, "Valeur, cellule ou plage de cellules."],
  [/^Décimales/, "Nombre de chiffres après la virgule."],
  [/^Matrice|^Données|^Référence/, "Plage de cellules où chercher."],
  [/^Date/, "Date ou cellule qui contient une date."],
];

// Bulle d'erreur affichée quand on sélectionne une cellule en erreur : explication courte, pour un élève.
const MESSAGES_ERREURS = {
  divByZero: "#DIV/0! : division par zéro. Le diviseur est vide ou vaut 0.",
  name: "#NOM? : nom inconnu. Vérifie l'orthographe de la fonction et les guillemets autour du texte.",
  value: "#VALEUR! : un argument n'a pas le bon type (du texte au lieu d'un nombre ?).",
  num: "#NOMBRE! : calcul impossible avec ce nombre (racine d'un nombre négatif…).",
  na: "#N/D : valeur non disponible. La recherche n'a rien trouvé.",
  cycle: "Référence circulaire : la formule utilise sa propre cellule.",
  ref: "#REF! : la formule fait référence à une cellule qui n'existe pas.",
  spill: "#SPILL! : les cellules où le résultat doit s'étendre ne sont pas vides.",
  calc: "#CALC! : le calcul n'a pas pu aboutir.",
  error: "La formule contient une erreur.",
  connect: "Récupération des données…",
  null: "#NUL! : les deux plages ne se croisent pas (un espace à la place de « ; » ?).",
};

/** Textes français d'Univer + nos retouches (mergeLocales ne fusionne que le premier niveau). */
function localeFrancaise(U) {
  const base = U.mergeLocales(U.frFR, U.cfFR || {});
  const formules = base["sheets-formula-ui"] || {};
  return { ...base, "sheets-formula-ui": { ...formules, error: { ...(formules.error || {}), ...MESSAGES_ERREURS } } };
}

/** Découpe « B2;"a;b";C(1;2) » en arguments, sans couper dans les guillemets ni les parenthèses. */
function decouperArguments(texte) {
  const args = []; let courant = "", prof = 0, guillemets = false;
  for (const c of texte) {
    if (c === '"') guillemets = !guillemets;
    else if (!guillemets && c === "(") prof++;
    else if (!guillemets && c === ")") prof--;
    if (c === ";" && !guillemets && prof === 0) { args.push(courant); courant = ""; } else courant += c;
  }
  if (courant !== "" || args.length) args.push(courant);
  return args;
}

/** Description d'une fonction du catalogue au format attendu par Univer (suggestions + bulle d'aide). */
function descriptionUniver(f) {
  const noms = f.syntaxe.slice(f.syntaxe.indexOf("(") + 1, f.syntaxe.lastIndexOf(")")).split(";").map((x) => x.trim()).filter(Boolean);
  const repetable = noms[noms.length - 1] === "…";
  if (repetable) noms.pop();
  const exemples = decouperArguments(f.exemple.slice(f.exemple.indexOf("(") + 1, f.exemple.lastIndexOf(")")));
  const functionParameter = noms.map((nom, i) => {
    const dernier = i === noms.length - 1;
    const facultatif = repetable && dernier && i > 0 && /\s2$/.test(nom);
    const detail = (DETAILS_ARGUMENTS.find(([re]) => re.test(nom)) || [, ""])[1];
    return { name: nom, detail, example: exemples[i] ?? "", require: facultatif ? 0 : 1, repeat: repetable && dernier ? 1 : 0 };
  });
  return { functionName: f.nom, functionType: TYPE_UNIVER[f.categorie] ?? 2, description: f.description, abstract: f.description, functionParameter };
}

export class Tableur {
  /**
   * @param {HTMLElement} hote
   * @param {object} options { titre, fichier, grille, origine, largeurs, cibles, miseEnForme, lectureSeule, surChangement }
   */
  constructor(hote, options) {
    this.hote = hote;
    this.options = options;
    this.ecouteurs = [];
    this.journal = { collages: 0 };
    this.surChangement = options.surChangement || (() => {});
    this.enEditionFr = null;
  }

  async monter() {
    const U = await chargerUniver();
    this.hote.innerHTML = "";
    this.hote.classList.add("tableur");

    const nomFichier = (this.options.fichier || this.options.titre || "Sans nom 1").replace(/[\\/:*?"<>|]/g, "") + ".ods";
    this.titre = el("div", { className: "tableur-titre" }, el("span", { className: "tableur-titre-icone", "aria-hidden": "true" }, "▦"), `${nomFichier} — AstroTableur`);
    this.menus = this.construireMenus();
    this.barreOutils = F.construireOutils(this);
    this.barre = this.construireBarre();
    this.zone = el("div", { className: "tableur-univer", id: "zoneTableur", role: "region", "aria-label": "Feuille de calcul. Au clavier : Zone de nom pour aller à une cellule, Ligne de saisie pour écrire (voir Aide au clavier en bas de page)." });
    this.onglets = el("div", { className: "tableur-onglets", id: "ongletsFeuilles", role: "tablist", "aria-label": "Feuilles" },
      el("span", { className: "tableur-onglet actif", role: "tab", "aria-selected": "true" }, "Feuille1"));
    this.statut = el("div", { className: "tableur-statut", id: "barreEtat" },
      el("span", { id: "etatFeuille" }, "Feuille 1 sur 1"), el("span", {}, "Par défaut"), el("span", {}, "Français (Belgique)"),
      el("span", { id: "etatSelection", className: "tableur-statut-calcul" }, "Moyenne : ; Somme : 0"),
      this.construireZoom());
    this.hote.append(this.titre, this.menus, this.barreOutils, this.barre, this.zone, this.onglets, this.statut);
    this.hote.classList.add("barre-integree");

    const { univer, univerAPI } = U.createUniver({
      locale: U.LocaleType.FR_FR,
      locales: { [U.LocaleType.FR_FR]: localeFrancaise(U) },
      presets: [
        // Barre d'outils d'Univer masquée : la barre « Formatage » de Calc est reproduite dans tableur-format.js
        // Clic droit et barre des feuilles d'Univer remplacés par les nôtres (en français, sans insertion/suppression).
        U.UniverSheetsCorePreset({ container: this.zone, header: false, toolbar: false, formulaBar: false, contextMenu: false, footer: { menus: false, statisticBar: false, sheetBar: false, zoomSlider: false }, ribbonType: "simple" }),
        ...(U.UniverSheetsConditionalFormattingPreset ? [U.UniverSheetsConditionalFormattingPreset()] : []),
      ],
    });
    this.univer = univer;
    this.api = univerAPI;
    this.enregistrerFonctionsFr();
    this.appliquerGrille();
    this.classeur = univerAPI.createWorkbook({
      name: nomFichier, sheetOrder: ["f1"],
      sheets: { f1: { id: "f1", name: "Feuille1", rowCount: NB_LIGNES, columnCount: NB_COLONNES, defaultRowHeight: 18, defaultColumnWidth: 85, defaultStyle: { ff: "Liberation Sans", fs: 10 } } },
    });
    try { this.classeur.setNumfmtLocal("fr"); } catch (e) { /* facultatif */ }
    this.feuille = this.classeur.getActiveSheet();
    window.__tableurCourant = this; // utile pour les tests automatisés
    this.remplir();
    this.brancherEvenements();
    this.garderFenetresDansEcran();
    this.selectionner(this.options.cibles && this.options.cibles[0] || "A1");
    // La barre d'outils affiche dès l'ouverture la police de la cellule (Liberation Sans 10), comme Calc
    this.majOutils();
    setTimeout(() => { if (!this.detruit) this.majOutils(); }, 0);
    if (this.options.lectureSeule) this.verrouiller(true);
    return this;
  }

  // ------------------------------------------------------------------ thème AstroTableur
  // Grille sombre par défaut avec le thème spatial ; l'élève peut repasser en grille claire (menu Affichage).
  // Le choix est retenu sur ce PC. L'aperçu avant impression reste toujours une feuille blanche.
  grilleSombre() {
    if (!document.body.classList.contains("theme-astro")) return false;
    try { return localStorage.getItem("plateforme-calc:grille") !== "claire"; } catch (e) { return true; }
  }
  appliquerGrille() {
    const sombre = this.grilleSombre();
    this.hote.classList.toggle("grille-sombre", sombre);
    try { this.api.toggleDarkMode(sombre); } catch (e) { /* version d'Univer sans mode sombre */ }
  }
  basculerGrille() {
    const grille = this.grilleSombre() ? "claire" : "sombre";
    try { localStorage.setItem("plateforme-calc:grille", grille); } catch (e) { /* ignore */ }
    this.appliquerGrille();
    academie.regler({ grille }).catch(() => {}); // retenu dans le classeur (autre PC)
  }

  // ------------------------------------------------------------------ construction de l'interface
  construireMenus() {
    const action = (libelle, raccourci, fn) => ({ libelle, raccourci, fn });
    const grise = (libelle) => ({ libelle, grise: true });
    const menus = {
      "Fichier": [grise("Nouveau"), grise("Ouvrir…"), grise("Enregistrer"), action("Aperçu", "Ctrl+Maj+O", () => F.apercu(this)), action("Imprimer…", "Ctrl+P", () => F.apercu(this, true)), grise("Exporter au format PDF…")],
      "Édition": [action("Annuler", "Ctrl+Z", () => this.api.undo()), action("Rétablir", "Ctrl+Y", () => this.api.redo()), action("Couper", "Ctrl+X", () => this.presse("cut")), action("Copier", "Ctrl+C", () => this.presse("copy")), action("Coller", "Ctrl+V", () => this.presse("paste")), action("Supprimer le contenu", "Suppr", () => this.effacerSelection()), grise("Rechercher et remplacer…")],
      "Affichage": [action("Grille sombre ou claire", "", () => this.basculerGrille()), action("Zoom avant", "Ctrl+molette", () => this.changerZoom(+0.1)), action("Zoom arrière", "Ctrl+molette", () => this.changerZoom(-0.1)), action("Zoom 100 %", "", () => this.definirZoom(1)), grise("Barre d'outils"), grise("Ligne de saisie")],
      "Insertion": [action("Fonction…", "Ctrl+F2", () => this.ouvrirAssistant()), grise("Diagramme…"), grise("Image…"), grise("Commentaire")],
      "Format": [
        action("Cellules…", "Ctrl+1", () => F.dialogueFormatCellules(this)),
        action("Largeur de colonne…", "", () => F.dialogueLargeur(this)),
        action("Largeur optimale de colonne", "", () => F.largeurOptimale(this)),
        action("Hauteur de ligne…", "", () => F.dialogueHauteur(this)),
        action("Fusionner et centrer les cellules", "", () => { const b = document.getElementById("outilFusion"); b && b.click(); }),
        action("Conditionnel › Condition…", "", () => F.dialogueMfc(this)),
        action("Conditionnel › Gérer…", "", () => F.dialogueGererMfc(this)),
        action("Page…", "", () => F.dialoguePage(this)),
      ],
      "Styles": F.NOMS_STYLES.map((nom) => action(nom, nom === "Par défaut" ? "Ctrl+M" : "", () => { F.appliquerStyleCellule(this, nom); this.majOutils(); this.surChangement(); })),
      "Feuille": [grise("Insérer des lignes"), grise("Insérer des colonnes"), grise("Supprimer des lignes"), grise("Supprimer des colonnes"), grise("Insérer une feuille…")],
      "Données": [grise("Trier…"), grise("Filtre automatique"), grise("Validité…")],
      "Outils": [grise("Orthographe…"), grise("Options…")],
      "Fenêtre": [grise("Nouvelle fenêtre")],
      "Aide": [action("Aide sur les fonctions", "", () => this.ouvrirAssistant())],
    };
    const barre = el("nav", { className: "tableur-menus", id: "barreMenus", role: "menubar" });
    let ouvert = null;
    const fermer = () => { if (ouvert) { ouvert.remove(); ouvert = null; } barre.querySelectorAll(".actif").forEach((b) => b.classList.remove("actif")); };
    Object.entries(menus).forEach(([nom, items]) => {
      const bouton = el("button", { type: "button", className: "tableur-menu", role: "menuitem" }, nom);
      bouton.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const dejaOuvert = bouton.classList.contains("actif");
        fermer();
        if (dejaOuvert) return;
        bouton.classList.add("actif");
        const liste = el("div", { className: "tableur-sous-menu", role: "menu" });
        items.forEach((it) => {
          const b = el("button", { type: "button", role: "menuitem", disabled: !!it.grise, title: it.grise ? "Non disponible dans cet exercice" : "" },
            el("span", {}, it.libelle), el("span", { className: "raccourci" }, it.raccourci || ""));
          if (!it.grise) b.addEventListener("click", () => { fermer(); if (!this.hote.classList.contains("tableur-verrouille")) it.fn(); });
          liste.append(b);
        });
        const r = bouton.getBoundingClientRect(), h = this.hote.getBoundingClientRect();
        liste.style.left = (r.left - h.left) + "px";
        liste.style.top = (r.bottom - h.top) + "px";
        this.hote.append(liste);
        ouvert = liste;
      });
      barre.append(bouton);
    });
    this._fermerMenus = (e) => { if (ouvert && !ouvert.contains(e.target)) fermer(); };
    document.addEventListener("click", this._fermerMenus);
    return barre;
  }

  construireBarre() {
    this.zoneNom = el("input", { className: "tableur-zone-nom", "aria-label": "Zone de nom", spellcheck: false, id: "zoneNom" });
    this.saisie = el("input", { className: "tableur-saisie", "aria-label": "Ligne de saisie", spellcheck: false, autocomplete: "off", id: "ligneSaisie" });
    const fx = el("button", { className: "tableur-bouton", title: "Assistant Fonctions (Ctrl+F2)", type: "button", id: "boutonAssistant" }, el("i", {}, "ƒ"), el("small", {}, "x"));
    const somme = el("button", { className: "tableur-bouton", title: "Sélectionner une fonction : Somme", type: "button" }, "Σ");
    const egal = el("button", { className: "tableur-bouton", title: "Formule", type: "button" }, "=");
    this.suggestions = el("div", { className: "tableur-suggestions", id: "suggestionsFonctions", hidden: true });
    this.infobulle = el("div", { className: "tableur-infobulle", id: "infobulleSyntaxe", hidden: true });
    fx.addEventListener("click", () => this.ouvrirAssistant());
    somme.addEventListener("click", () => { this.saisie.value = "=SOMME()"; this.saisie.focus(); this.saisie.setSelectionRange(7, 7); this.majAide(); });
    egal.addEventListener("click", () => { if (!this.saisie.value.startsWith("=")) this.saisie.value = "="; this.saisie.focus(); });
    return el("div", { className: "tableur-barre", id: "barreFormule" },
      this.zoneNom, el("span", { className: "tableur-sep" }), fx, somme, egal,
      el("div", { className: "tableur-saisie-conteneur" }, this.saisie, this.suggestions, this.infobulle));
  }

  /**
   * Les fonctions françaises apparaissent dans les suggestions d'Univer pendant la saisie dans une cellule,
   * avec leur bulle d'aide en français (arguments séparés par « ; »). Les fonctions anglaises d'Univer
   * (SUM, SORT, MATCH…) n'y apparaissent plus : seul le catalogue de fonctions-fr.js est proposé.
   */
  enregistrerFonctionsFr() {
    try {
      const formule = this.api.getFormula();
      FONCTIONS.forEach((f) => {
        if (MEME_NOM_QU_EN_ANGLAIS.has(f.nom)) return; // déjà connue d'Univer
        // Fonction « fantôme » : seulement pour que le nom soit reconnu pendant la frappe
        // (la formule est traduite en anglais à la validation par CalcEngine.frToEn).
        this.ecouteurs.push(formule.registerFunction(f.nom, () => 0, f.description));
      });
    } catch (e) { /* suggestions en français facultatives */ }
    try {
      const descriptions = this.univer.__getInjector().get(window.UniverBundle.IDescriptionService);
      this.ecouteurs.push(descriptions.registerDescriptions(FONCTIONS.map(descriptionUniver)));
      const francaise = (item) => !!PAR_NOM[String(item.name || "").toUpperCase()];
      const tri = (a, b) => a.name.localeCompare(b.name, "fr");
      for (const m of ["getSearchListByNameFirstLetter", "getSearchListByName", "getSearchListByType"]) {
        const origine = descriptions[m].bind(descriptions);
        descriptions[m] = (...args) => origine(...args).filter(francaise).sort(tri);
      }
      const infoOrigine = descriptions.getFunctionInfo.bind(descriptions);
      descriptions.getFunctionInfo = (nom) => (PAR_NOM[String(nom || "").toUpperCase()] ? infoOrigine(nom) : undefined);
    } catch (e) { /* bulle d'aide en français facultative */ }
  }

  /**
   * Les fenêtres d'Univer (bulle d'erreur à droite de la cellule, suggestions, aide) sont placées sans
   * tenir compte du bord de l'écran : une cellule proche du bord droit ferait sortir la bulle.
   * On la ramène à l'intérieur dès qu'Univer la positionne.
   */
  garderFenetresDansEcran() {
    const MARGE = 8;
    const recaler = (s) => {
      if (!s.isConnected || s.tagName !== "SECTION" || !s.classList.contains("univer-fixed")) return;
      const r = s.getBoundingClientRect();
      if (!r.width) return;
      const max = Math.max(MARGE, window.innerWidth - r.width - MARGE);
      if (r.left > max || r.left < 0) s.style.left = Math.min(Math.max(r.left, MARGE), max) + "px";
    };
    const obs = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "attributes") recaler(m.target);
        else m.addedNodes.forEach((n) => { if (n.nodeType === 1) { recaler(n); n.querySelectorAll && n.querySelectorAll("section.univer-fixed").forEach(recaler); } });
      }
    });
    obs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
    this.ecouteurs.push({ dispose: () => obs.disconnect() });
  }

  remplir() {
    const { grille = [], origine = "A1", largeurs = {}, cibles = [], miseEnForme = {} } = this.options;
    try { this.feuille.getRange(0, 0, NB_LIGNES, NB_COLONNES).setNumberFormat(FORMAT_STANDARD); } catch (e) { /* ignore */ }
    const o = E.parseRef(origine);
    grille.forEach((ligne, r) => ligne.forEach((v, c) => {
      if (v === "" || v === null || v === undefined) return;
      const cell = this.feuille.getRange(o.row + r, o.col + c);
      if (typeof v === "string" && v.startsWith("=")) cell.setValue(E.frToEn(v));
      else if (v && typeof v === "object" && v.d) cell.setValue(E.dateToSerial(...v.d.split("-").map(Number))).setNumberFormat("DD/MM/YYYY");
      else cell.setValue(v);
    }));
    if (grille.length && !miseEnForme.gras) this.feuille.getRange(o.row, o.col, 1, grille[0].length).setFontWeight("bold");
    Object.entries(largeurs).forEach(([col, w]) => this.feuille.setColumnWidth(E.parseRef(col + "1").col, w));
    (miseEnForme.gras || []).forEach((p) => this.feuille.getRange(p).setFontWeight("bold"));
    Object.keys(FORMATS).forEach((k) => (miseEnForme[k] || []).forEach((p) => this.feuille.getRange(p).setNumberFormat(FORMATS[k])));
    cibles.forEach((c) => this.feuille.getRange(c).setBackgroundColor("#FFF5CE"));
  }

  // ------------------------------------------------------------------ événements
  brancherEvenements() {
    const api = this.api, ev = api.Event;
    const on = (nom, fn) => { if (nom) this.ecouteurs.push(api.addEvent(nom, fn)); };

    on(ev.SelectionChanged, (p) => {
      const s = p.selections && p.selections[0];
      if (!s || this.detruit) return;
      this.cellule = E.refName(s.startRow, s.startColumn);
      const fin = E.refName(s.endRow, s.endColumn);
      this.zoneNom.value = fin !== this.cellule ? this.cellule + ":" + fin : this.cellule;
      // Pendant une démonstration, la formule en cours de frappe ne doit pas être effacée par la sélection d'une plage
      if (document.activeElement !== this.saisie && !this.saisie.classList.contains("tableur-saisie-demo")) this.saisie.value = this.contenuFr(this.cellule);
      this.majEtat(s);
      this.majOutils();
    });
    on(ev.SheetEditChanging, (p) => {
      try {
        const txt = p.value && p.value.toPlainText ? p.value.toPlainText() : null;
        if (typeof txt === "string") this.saisie.value = txt.replace(/\r?\n$/, "").replace(/\r/g, "");
      } catch (e) { /* aperçu facultatif */ }
    });
    if (ev.SheetZoomChanged) on(ev.SheetZoomChanged, (p) => {
      const r = Math.round(((p && p.zoom) || 1) * 10) / 10;
      if (r !== this.zoom) { this.zoom = r; if (this.curseurZoom) { this.curseurZoom.value = String(Math.round(r * 100)); this.libelleZoom.textContent = Math.round(r * 100) + " %"; } }
    });
    on(ev.SheetEditStarted, (p) => { this.enEdition = E.refName(p.row, p.column); });
    on(ev.BeforeSheetEditStart, (p) => {
      // F2 ou double-clic sur une formule : on met la formule en français dans la cellule avant l'ouverture
      // de l'éditeur, pour que l'élève la modifie en français (elle est retraduite à la validation).
      const ref = E.refName(p.row, p.column);
      const f = this.feuille.getRange(ref).getFormula();
      const edition = p.eventType === 3 || (p.eventType === 4 && p.keycode === 113);
      if (f && edition) {
        const fr = E.enToFr(f);
        if (fr !== f) { this.enEditionFr = ref; this.ecrireBrut(ref, fr); }
      }
    });
    on(ev.SheetEditEnded, (p) => {
      this.enEdition = null;
      const ref = E.refName(p.row, p.column);
      setTimeout(() => this.normaliser(ref), 0);
      if (this.enEditionFr && this.enEditionFr !== ref) setTimeout(() => this.normaliser(this.enEditionFr), 0);
      this.enEditionFr = null;
    });
    on(ev.SheetValueChanged, () => { if (!this.detruit) this.surChangement(); });
    on(ev.BeforeClipboardPaste, () => { this.journal.collages++; });
    on(ev.BeforeCommandExecute, (p) => {
      if (p && COMMANDES_BLOQUEES.test(String(p.id))) { p.cancel = true; this.avertir("Insérer ou supprimer des lignes, des colonnes ou des feuilles est désactivé dans les exercices : tes réponses doivent rester dans les cellules prévues."); }
    });
    // Après Annuler / Rétablir : une formule revenue en français est retraduite (sans nouvelle entrée d'historique)
    on(ev.Undo, () => setTimeout(() => this.normaliserTout(), 0));
    on(ev.Redo, () => setTimeout(() => this.normaliserTout(), 0));
    this.zone.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); this.menuContextuel(e); }, true);

    this.saisie.addEventListener("keydown", (e) => {
      if (!this.suggestions.hidden && ["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(e.key)) {
        const items = [...this.suggestions.children];
        let i = items.findIndex((x) => x.classList.contains("choisi"));
        if (e.key === "Escape") { this.suggestions.hidden = true; e.preventDefault(); return; }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          if (i >= 0) items[i].classList.remove("choisi");
          i = (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
          items[i].classList.add("choisi");
          return;
        }
        if (i >= 0) { e.preventDefault(); this.insererFonction(items[i].dataset.nom); return; }
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        this.suggestions.hidden = true; this.infobulle.hidden = true;
        this.ecrire(this.cellule, this.saisie.value);
        const q = E.parseRef(this.cellule);
        this.selectionner(e.key === "Enter" ? E.refName(q.row + 1, q.col) : E.refName(q.row, q.col + 1));
      } else if (e.key === "Escape") {
        this.saisie.value = this.contenuFr(this.cellule);
        this.suggestions.hidden = true; this.infobulle.hidden = true;
        this.saisie.blur();
      } else if (e.key === "F2" && e.ctrlKey) {
        e.preventDefault(); this.ouvrirAssistant();
      } else if (e.key === "F4" && !e.ctrlKey && !e.altKey) {
        // Maj+F4 (Calc) ou F4 (autres tableurs) : $ sur la référence sous le curseur
        e.preventDefault();
        const r = E.basculerAbsolu(this.saisie.value, this.saisie.selectionStart);
        if (r) { this.saisie.value = r.texte; this.saisie.setSelectionRange(r.pos, r.pos); this.majAide(); }
      }
    });
    this.saisie.addEventListener("input", () => this.majAide());
    this.saisie.addEventListener("click", () => this.majAide());
    this.saisie.addEventListener("blur", () => setTimeout(() => { this.suggestions.hidden = true; this.infobulle.hidden = true; }, 150));
    this.zoneNom.addEventListener("focus", () => this.zoneNom.select());
    this.zoneNom.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const ref = this.zoneNom.value.trim().toUpperCase().split(":")[0];
      if (E.parseRef(ref)) this.selectionner(ref);
    });
    this.zone.addEventListener("wheel", (e) => {
      if (!(e.ctrlKey || e.metaKey) || this.hote.classList.contains("tableur-verrouille")) return;
      e.preventDefault(); e.stopPropagation();
      this.changerZoom(e.deltaY < 0 ? 0.1 : -0.1);
    }, { capture: true, passive: false });
    this._raccourcis = (e) => {
      // Maj+F4 pendant la saisie DANS la cellule : la formule passe dans la ligne de saisie avec les $ ajoutés
      if (e.key === "F4" && !e.ctrlKey && !e.altKey && this.enEdition && this.zone.contains(document.activeElement)) {
        e.preventDefault(); e.stopPropagation();
        this.basculerAbsoluEnCellule();
        return;
      }
      if (e.ctrlKey && e.key === "F2" && this.hote.contains(document.activeElement || document.body)) { e.preventDefault(); this.ouvrirAssistant(); }
      // Ctrl+P / Ctrl+Maj+O : aperçu de la feuille (et non impression de toute la page web)
      if ((e.ctrlKey || e.metaKey) && !e.altKey && this.hote.contains(document.activeElement) && !this.hote.classList.contains("tableur-verrouille")) {
        const k = e.key.toLowerCase();
        if (k === "p" || (k === "o" && e.shiftKey)) { e.preventDefault(); e.stopPropagation(); F.apercu(this, k === "p"); return; }
        if (k === "m" && !e.shiftKey && document.activeElement !== this.saisie) { e.preventDefault(); e.stopPropagation(); F.appliquerStyleCellule(this, "Par défaut"); this.majOutils(); this.surChangement(); return; }
      }
      // Raccourcis de mise en forme de Calc quand le tableur a le focus (hors ligne de saisie)
      if ((e.ctrlKey || e.metaKey) && !e.altKey && this.zone.contains(document.activeElement) && document.activeElement !== this.saisie) {
        const k = e.key.toLowerCase();
        const cible = { b: "outilGras", i: "outilItalique", u: "outilSouligne" }[k];
        if (cible) { e.preventDefault(); e.stopPropagation(); document.getElementById(cible).click(); }
        if (k === "1") { e.preventDefault(); F.dialogueFormatCellules(this); }
      }
    };
    document.addEventListener("keydown", this._raccourcis, true);
  }

  // ------------------------------------------------------------------ zoom (barre d'état, menu Affichage, Ctrl+molette)
  construireZoom() {
    const moins = el("button", { type: "button", className: "tableur-zoom-bouton", id: "zoomMoins", title: "Zoom arrière", "aria-label": "Zoom arrière" }, "−");
    const plus = el("button", { type: "button", className: "tableur-zoom-bouton", id: "zoomPlus", title: "Zoom avant", "aria-label": "Zoom avant" }, "+");
    this.curseurZoom = el("input", { type: "range", min: "50", max: "200", step: "10", value: "100", id: "curseurZoom", className: "tableur-zoom-curseur", "aria-label": "Facteur de zoom" });
    this.libelleZoom = el("button", { type: "button", className: "tableur-zoom-valeur", id: "valeurZoom", title: "Revenir à 100 %" }, "100 %");
    moins.addEventListener("click", () => this.changerZoom(-0.1));
    plus.addEventListener("click", () => this.changerZoom(+0.1));
    this.curseurZoom.addEventListener("input", () => this.definirZoom(Number(this.curseurZoom.value) / 100));
    this.libelleZoom.addEventListener("click", () => this.definirZoom(1));
    return el("span", { className: "tableur-zoom", id: "barreZoom" }, moins, this.curseurZoom, plus, this.libelleZoom);
  }
  lireZoom() { return this.zoom || 1; }
  definirZoom(ratio) {
    const r = Math.min(2, Math.max(0.5, Math.round(ratio * 10) / 10));
    this.zoom = r;
    try { this.feuille.zoom(r); } catch (e) { /* version d'Univer sans zoom */ }
    if (this.curseurZoom) this.curseurZoom.value = String(Math.round(r * 100));
    if (this.libelleZoom) this.libelleZoom.textContent = Math.round(r * 100) + " %";
  }
  changerZoom(delta) { this.definirZoom(this.lireZoom() + delta); }

  // Maj+F4 pendant l'édition dans la cellule : la saisie continue dans la ligne de saisie, référence basculée
  basculerAbsoluEnCellule() {
    const ref = this.enEdition, texte = this.saisie.value;
    const r = E.basculerAbsolu(texte, texte.length);
    if (!r) return;
    try { this.classeur.abortEditingAsync(); } catch (e) { /* ignore */ }
    this.enEdition = null;
    setTimeout(() => {
      if (this.detruit) return;
      if (ref && ref !== this.cellule) this.selectionner(ref);
      this.saisie.value = r.texte;
      this.saisie.focus();
      this.saisie.setSelectionRange(r.pos, r.pos);
      this.majAide();
    }, 30);
  }

  // ------------------------------------------------------------------ aide à la saisie (ligne de saisie)
  majAide() {
    const v = this.saisie.value, pos = this.saisie.selectionStart || v.length;
    if (!v.startsWith("=")) { this.suggestions.hidden = true; this.infobulle.hidden = true; return; }
    const avant = v.slice(0, pos);
    const mot = /([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9.]*)$/.exec(avant);
    const dansRef = mot && /^[A-Z]{1,3}[0-9]+$/i.test(mot[1]);
    const dansTexte = (avant.split('"').length - 1) % 2 === 1;
    if (mot && !dansRef && !dansTexte) {
      const debut = mot[1].toUpperCase();
      const liste = FONCTIONS.filter((f) => f.nom.startsWith(debut) && f.nom !== debut).slice(0, 8);
      this.suggestions.innerHTML = "";
      liste.forEach((f, i) => this.suggestions.append(el("div", { className: "suggestion" + (i === 0 ? " choisi" : ""), dataset: { nom: f.nom },
        onmousedown: (e) => { e.preventDefault(); this.insererFonction(f.nom); } }, el("strong", {}, f.nom), el("span", {}, f.description))));
      this.suggestions.hidden = liste.length === 0;
    } else this.suggestions.hidden = true;
    // Infobulle de syntaxe : fonction dont on est en train d'écrire les arguments
    let profondeur = 0, nom = null;
    for (let i = avant.length - 1; i >= 0; i--) {
      const c = avant[i];
      if (c === ")") profondeur++;
      else if (c === "(") {
        if (profondeur === 0) { const m = /([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9.]*)\s*$/.exec(avant.slice(0, i)); nom = m && m[1].toUpperCase(); break; }
        profondeur--;
      }
    }
    if (nom && PAR_NOM[nom]) { this.infobulle.textContent = PAR_NOM[nom].syntaxe; this.infobulle.hidden = false; }
    else this.infobulle.hidden = true;
  }

  insererFonction(nom) {
    const v = this.saisie.value, pos = this.saisie.selectionStart || v.length;
    let avant = v.slice(0, pos);
    const apres = v.slice(pos);
    avant = avant.replace(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9.]*$/, "");
    if (!avant.startsWith("=")) avant = "=" + avant;
    const nv = avant + nom + "(" + (apres.startsWith(")") ? "" : ")") + apres;
    this.saisie.value = nv;
    const c = (avant + nom + "(").length;
    this.saisie.focus();
    this.saisie.setSelectionRange(c, c);
    this.suggestions.hidden = true;
    this.majAide();
  }

  ouvrirAssistant() {
    const fond = el("div", { className: "modale-fond" });
    const recherche = el("input", { className: "champ", placeholder: "Rechercher", id: "assistantRecherche" });
    const categorie = el("select", { className: "champ", id: "assistantCategorie" }, el("option", { value: "" }, "Toutes"), ...CATEGORIES.map((c) => el("option", { value: c }, c)));
    const liste = el("div", { className: "assistant-liste", id: "assistantListe", role: "listbox" });
    const detail = el("div", { className: "assistant-detail", id: "assistantDetail" });
    let choisie = null;
    const fermer = () => fond.remove();
    const choisir = (f) => {
      choisie = f;
      liste.querySelectorAll(".choisi").forEach((x) => x.classList.remove("choisi"));
      const n = liste.querySelector(`[data-nom="${f.nom}"]`); if (n) n.classList.add("choisi");
      detail.innerHTML = "";
      detail.append(el("h4", {}, f.nom), el("p", { className: "assistant-syntaxe" }, el("code", {}, f.syntaxe)), el("p", {}, f.description), el("p", {}, "Exemple : ", el("code", {}, f.exemple)));
    };
    const remplirListe = () => {
      liste.innerHTML = "";
      const q = recherche.value.trim().toUpperCase();
      FONCTIONS.filter((f) => (!categorie.value || f.categorie === categorie.value) && (!q || f.nom.includes(q) || f.description.toUpperCase().includes(q)))
        .sort((a, b) => a.nom.localeCompare(b.nom))
        .forEach((f) => liste.append(el("div", { className: "assistant-item", dataset: { nom: f.nom }, role: "option", onclick: () => choisir(f), ondblclick: () => inserer(f) }, f.nom)));
      const premier = liste.firstChild && PAR_NOM[liste.firstChild.dataset.nom];
      if (premier) choisir(premier);
    };
    const inserer = (f) => {
      if (!f) return;
      fermer();
      if (!this.saisie.value.startsWith("=")) this.saisie.value = "=";
      this.saisie.focus();
      this.saisie.setSelectionRange(this.saisie.value.length, this.saisie.value.length);
      this.insererFonction(f.nom);
    };
    recherche.addEventListener("input", remplirListe);
    categorie.addEventListener("change", remplirListe);
    fond.append(el("div", { className: "modale assistant", role: "dialog", "aria-modal": "true", id: "assistantFonctions" },
      el("h3", {}, "Assistant Fonctions"),
      el("div", { className: "assistant-filtres" }, recherche, categorie),
      el("div", { className: "assistant-corps" }, liste, detail),
      el("div", { className: "actions" },
        el("button", { className: "bouton secondaire", type: "button", onclick: fermer }, "Annuler"),
        el("button", { className: "bouton principal", type: "button", id: "assistantInserer", onclick: () => inserer(choisie) }, "Insérer"))));
    fond.addEventListener("keydown", (e) => { if (e.key === "Escape") fermer(); });
    document.body.append(fond);
    remplirListe();
    recherche.focus();
  }

  // ------------------------------------------------------------------ barre d'état (comme Calc : Moyenne ; Somme)
  majEtat(s) {
    try {
      const nbL = s.endRow - s.startRow + 1, nbC = s.endColumn - s.startColumn + 1;
      const valeurs = this.feuille.getRange(s.startRow, s.startColumn, nbL, nbC).getValues().flat();
      const nombres = valeurs.filter((v) => typeof v === "number");
      const somme = nombres.reduce((a, b) => a + b, 0);
      const moyenne = nombres.length ? nf.format(somme / nombres.length) : "";
      const nbVal = valeurs.filter((v) => v !== null && v !== undefined && v !== "").length;
      document.getElementById("etatSelection") && (this.statut.querySelector("#etatSelection").textContent =
        `Moyenne : ${moyenne} ; Somme : ${nf.format(somme)}` + (nbL * nbC > 1 ? ` ; Nombre : ${nbVal}` : ""));
    } catch (e) { /* ignore */ }
  }

  // ------------------------------------------------------------------ lecture / écriture
  /** Contenu d'une cellule tel que l'élève doit le voir (formule en français ou valeur). */
  contenuFr(ref) {
    if (this.detruit) return "";
    const r = this.feuille.getRange(ref);
    const f = r.getFormula();
    if (f) return E.enToFr(f);
    const v = r.getValue();
    if (v === null || v === undefined) return "";
    if (typeof v === "number") return String(v).replace(".", ",");
    if (typeof v === "boolean") return v ? "VRAI" : "FAUX";
    return String(v);
  }

  /** Après une saisie dans la cellule : traduit la formule française ou convertit « 12,5 » en nombre. */
  normaliser(ref) {
    if (this.detruit) return;
    const r = this.feuille.getRange(ref);
    const f = r.getFormula();
    if (f) {
      const en = E.frToEn(f);
      if (en !== f) this.ecrireBrut(ref, en);
    } else {
      const v = r.getValue();
      if (typeof v === "string" && /^-?\d+,\d+$/.test(v.trim())) this.ecrireBrut(ref, Number(v.trim().replace(",", ".")));
    }
    if (ref === this.cellule) this.saisie.value = this.contenuFr(ref);
    this.surChangement();
  }

  /**
   * Écrit dans une cellule SANS créer d'entrée dans l'historique d'annulation (mutation directe) :
   * la traduction français ↔ anglais ne doit pas demander un Ctrl+Z de plus.
   */
  ecrireBrut(ref, contenu) {
    const q = E.parseRef(ref);
    const cell = typeof contenu === "string" && contenu.startsWith("=") ? { f: contenu, v: null, si: null } : { v: contenu, f: null, si: null };
    try {
      const ok = this.api.syncExecuteCommand("sheet.mutation.set-range-values", { unitId: this.classeur.getId(), subUnitId: this.feuille.getSheetId(), cellValue: { [q.row]: { [q.col]: cell } } });
      if (ok === false) throw new Error("mutation refusée");
    } catch (e) { this.feuille.getRange(ref).setValue(contenu); }
  }

  normaliserTout() {
    if (this.detruit) return;
    const refs = new Set([...(this.options.cibles || []), this.cellule].filter(Boolean));
    refs.forEach((ref) => { const f = this.feuille.getRange(ref).getFormula(); if (f && E.frToEn(f) !== f) this.ecrireBrut(ref, E.frToEn(f)); });
    if (this.cellule) this.saisie.value = this.contenuFr(this.cellule);
    this.surChangement();
  }

  /** Couper / copier / coller par les commandes d'Univer (le navigateur peut demander l'accès au presse-papiers). */
  presse(quoi) {
    const id = { cut: "univer.command.cut", copy: "univer.command.copy", paste: "univer.command.paste" }[quoi];
    Promise.resolve(this.api.executeCommand(id)).then((ok) => {
      if (ok === false && quoi === "paste") this.avertir("Le navigateur refuse l'accès au presse-papiers depuis le menu : utilise Ctrl+V.");
    }).catch(() => this.avertir(quoi === "paste" ? "Le navigateur refuse l'accès au presse-papiers depuis le menu : utilise Ctrl+V." : "Utilise Ctrl+C / Ctrl+X."));
  }

  effacerSelection() {
    try { this.api.executeCommand("sheet.command.clear-selection-content"); } catch (e) { /* ignore */ }
  }

  avertir(message) {
    if (this._avertissement) this._avertissement.remove();
    const bulle = el("div", { className: "tableur-avertissement", role: "status" }, message);
    this.hote.append(bulle);
    this._avertissement = bulle;
    setTimeout(() => { if (bulle.isConnected) bulle.remove(); }, 4500);
  }

  /** Clic droit « à la Calc », limité aux commandes utiles dans un exercice. */
  menuContextuel(e) {
    if (this.hote.classList.contains("tableur-verrouille") || this.hote.classList.contains("tableur-demo")) return;
    F.fermerFlottant(this);
    const action = (libelle, raccourci, fn) => {
      const b = el("button", { type: "button", role: "menuitem" }, el("span", {}, libelle), el("span", { className: "raccourci" }, raccourci));
      b.addEventListener("click", () => { F.fermerFlottant(this); fn(); });
      return b;
    };
    const grise = (libelle) => el("button", { type: "button", role: "menuitem", disabled: true, title: "Non disponible dans les exercices" }, el("span", {}, libelle), el("span", { className: "raccourci" }, ""));
    const liste = el("div", { className: "tableur-sous-menu tableur-contextuel", role: "menu", id: "menuContextuel" },
      action("Couper", "Ctrl+X", () => this.presse("cut")), action("Copier", "Ctrl+C", () => this.presse("copy")), action("Coller", "Ctrl+V", () => this.presse("paste")),
      el("hr"),
      action("Supprimer le contenu", "Suppr", () => this.effacerSelection()),
      grise("Insérer des lignes au-dessus"), grise("Supprimer des lignes"),
      el("hr"),
      action("Formater les cellules…", "Ctrl+1", () => F.dialogueFormatCellules(this)),
      action("Largeur de colonne…", "", () => F.dialogueLargeur(this)),
      action("Hauteur de ligne…", "", () => F.dialogueHauteur(this)),
      action("Mise en forme conditionnelle…", "", () => F.dialogueMfc(this)));
    const h = this.hote.getBoundingClientRect();
    this.hote.append(liste);
    // Le menu reste dans le cadre du tableur
    const x = Math.min(e.clientX - h.left, h.width - liste.offsetWidth - 4), y = Math.min(e.clientY - h.top, h.height - liste.offsetHeight - 4);
    liste.style.left = Math.max(0, x) + "px"; liste.style.top = Math.max(0, y) + "px";
    F.ouvrirFlottant(this, liste);
  }

  /** Écrit un contenu tapé en français dans une cellule. */
  ecrire(ref, texte) {
    if (!ref || this.detruit) return;
    const t = String(texte);
    const r = this.feuille.getRange(ref);
    if (t.startsWith("=")) r.setValue(E.frToEn(t));
    else if (/^-?\d+(,\d+)?$/.test(t.trim())) r.setValue(Number(t.trim().replace(",", ".")));
    else r.setValue(t);
    this.surChangement();
  }

  selectionner(ref) {
    if (!E.parseRef(ref) || this.detruit) return;
    const r = this.feuille.getRange(ref);
    this.classeur.setActiveRange ? this.classeur.setActiveRange(r) : r.activate();
    this.cellule = ref;
    this.zoneNom.value = ref;
    this.saisie.value = this.contenuFr(ref);
  }

  lireReponses(cellules) {
    const out = {};
    if (this.detruit) return out;
    cellules.forEach((c) => { out[c] = this.contenuFr(c); });
    return out;
  }

  restaurer(reponses) {
    Object.entries(reponses || {}).forEach(([c, v]) => { if (v !== "" && v !== null && v !== undefined) this.ecrire(c, v); });
  }

  marquer(ref, etat) {
    const couleurs = { ok: "#D9F2D0", faux: "#FAD4D4", neutre: "#FFF5CE" };
    this.feuille.getRange(ref).setBackgroundColor(couleurs[etat] || couleurs.neutre);
  }

  verrouiller(oui) {
    try { this.classeur.setEditable(!oui); } catch (e) { /* version sans permission */ }
    this.saisie.disabled = !!oui;
    if (this.barreOutils) this.barreOutils.querySelectorAll("button,select").forEach((b) => { b.disabled = !!oui; });
    this.hote.classList.toggle("tableur-verrouille", !!oui);
  }

  // ------------------------------------------------------------------ mise en forme (correction automatique)
  majOutils() { F.majOutils(this); }
  lireMiseEnForme() { return F.lireMiseEnForme(this); }
  appliquerMiseEnForme(m) { F.appliquerMiseEnForme(this, m); }

  // ------------------------------------------------------------------ démonstrations animées
  surligner(plage) {
    const r = this.feuille.getRange(plage);
    this.classeur.setActiveRange ? this.classeur.setActiveRange(r) : r.activate();
    this.zoneNom.value = plage;
  }

  async taperDansSaisie(texte, delai = 90) {
    this.saisie.classList.add("tableur-saisie-demo");
    for (const ch of texte) {
      if (this.detruit) return;
      this.saisie.value += ch;
      this.saisie.setSelectionRange(this.saisie.value.length, this.saisie.value.length);
      this.majAide();
      await attendre(delai);
    }
  }

  valider() {
    this.saisie.classList.remove("tableur-saisie-demo");
    this.suggestions.hidden = true; this.infobulle.hidden = true;
    this.ecrire(this.cellule, this.saisie.value);
    this.saisie.value = this.contenuFr(this.cellule);
  }

  /** Démonstration : sélectionne une plage puis « clique » sur un bouton de la barre d'outils (et un choix du menu). */
  async demoOutil(plage, idOutil, choix) {
    this.surligner(plage);
    await attendre(700);
    const verrou = this.hote.classList.contains("tableur-verrouille");
    if (verrou) this.verrouiller(false);
    const b = document.getElementById(idOutil);
    if (b) { b.classList.add("demo-clic"); b.click(); setTimeout(() => b.classList.remove("demo-clic"), 600); }
    if (choix) {
      await attendre(700);
      const item = [...this.hote.querySelectorAll(".tableur-flottant button")].find((x) => x.textContent.trim() === choix);
      if (item) item.click();
    }
    if (verrou) this.verrouiller(true);
  }

  /**
   * Démonstration de la mise en forme conditionnelle par le vrai chemin de l'interface : sélection de la plage,
   * menu Format › Conditionnel › Condition…, réglages de la boîte de dialogue, OK. dire(texte) affiche chaque étape.
   */
  async demoMfc(plage, condition, valeurs, style, direLegende = () => {}) {
    // L'étape s'affiche dans la légende et, quand la boîte de dialogue la recouvre, dans une bulle en haut de la boîte
    const dire = (texte) => {
      direLegende(texte);
      const boite = document.getElementById("dialogueMfc");
      if (!boite) return;
      let bulle = boite.querySelector(".demo-bulle");
      if (!bulle) { bulle = el("p", { className: "demo-bulle", "aria-live": "polite" }); boite.insertBefore(bulle, boite.children[1] || null); }
      bulle.textContent = texte;
    };
    const verrou = this.hote.classList.contains("tableur-verrouille");
    if (verrou) this.verrouiller(false);
    const montrer = async (n, ms = 1000) => { if (!n) return; n.classList.add("demo-pointe"); await attendre(ms); n.classList.remove("demo-pointe"); };
    const taper = async (champ, texte) => { champ.value = ""; for (const c of String(texte)) { champ.value += c; await attendre(160); } };
    try {
      dire(`1. Sélectionne les cellules ${plage}.`);
      this.surligner(plage);
      await attendre(1600);
      if (this.detruit) return;
      const menu = [...this.hote.querySelectorAll(".tableur-menu")].find((b) => b.textContent.trim() === "Format");
      dire("2. Ouvre le menu Format.");
      await montrer(menu, 1100);
      if (menu) menu.click();
      await attendre(900);
      const item = [...this.hote.querySelectorAll(".tableur-sous-menu button")].find((b) => b.textContent.includes("Conditionnel › Condition"));
      dire("3. Choisis Conditionnel › Condition…");
      await montrer(item, 1400);
      if (this.detruit) return;
      if (item) item.click(); else F.dialogueMfc(this);
      await attendre(900);
      const d = document.getElementById("dialogueMfc");
      if (!d) { F.ajouterMfc(this, plage, condition, valeurs.map(String), F.STYLES_CALC[style] || F.STYLES_CALC.Bon); return; }
      d.querySelector("#mfcPlage").value = plage;
      const cond = d.querySelector("#mfcCondition");
      cond.value = condition; cond.dispatchEvent(new Event("change"));
      const libelle = cond.selectedOptions[0] ? cond.selectedOptions[0].textContent : condition;
      dire(`4. Condition : la valeur de la cellule est « ${libelle} ».`);
      await montrer(cond, 1800);
      const champs = [d.querySelector("#mfcValeur"), d.querySelector("#mfcValeur2")].filter((c) => c && !c.hidden);
      if (champs.length && valeurs.length) {
        dire(`5. Tape la valeur : ${valeurs.slice(0, champs.length).join(" et ")}.`);
        for (let i = 0; i < champs.length && i < valeurs.length; i++) { champs[i].classList.add("demo-pointe"); await taper(champs[i], valeurs[i]); await attendre(500); champs[i].classList.remove("demo-pointe"); }
        await attendre(600);
      }
      const choixStyle = d.querySelector("#mfcStyle");
      if (F.STYLES_CALC[style]) { choixStyle.value = style; choixStyle.dispatchEvent(new Event("change")); }
      dire(`6. Choisis le style « ${choixStyle.value} » : l'aperçu montre le résultat.`);
      await montrer(choixStyle, 1300);
      await montrer(d.querySelector("#mfcApercu"), 1100);
      if (this.detruit) { d.closest(".modale-fond").remove(); return; }
      const ok = d.querySelector("#dialogueMfcOk");
      dire("7. Clique sur OK : les cellules qui respectent la condition changent de couleur.");
      await montrer(ok, 1100);
      if (this.detruit) { d.closest(".modale-fond").remove(); return; }
      ok.click();
    } finally { if (verrou && !this.detruit) this.verrouiller(true); }
  }

  async recopier(depuis, jusqua) {
    const source = this.feuille.getRange(depuis);
    const p = E.parseRef(depuis), q = E.parseRef(jusqua);
    const cible = this.feuille.getRange(E.refName(p.row, p.col) + ":" + E.refName(q.row, q.col));
    this.surligner(depuis + ":" + jusqua);
    await attendre(400);
    if (source.autoFill) await source.autoFill(cible, "COPY");
  }

  detruire() {
    if (this.detruit) return;
    this.detruit = true;
    if (window.__tableurCourant === this) window.__tableurCourant = null;
    document.removeEventListener("click", this._fermerMenus);
    document.removeEventListener("keydown", this._raccourcis, true);
    F.fermerFlottant(this);
    // Démonstration interrompue : ne pas laisser sa boîte de dialogue ouverte sur la page suivante
    if (this.hote.classList.contains("tableur-demo")) document.querySelectorAll(".modale-fond > .dialogue-calc").forEach((m) => m.parentNode.remove());
    this.ecouteurs.forEach((d) => d && d.dispose && d.dispose());
    try { this.univer.dispose(); } catch (e) { /* ignore */ }
    this.hote.innerHTML = "";
  }
}

/** Pause des démonstrations : suit le réglage de vitesse (noyau/js/vitesse-demo.js). */
export function attendre(ms) { return attendreDemo(ms); }
