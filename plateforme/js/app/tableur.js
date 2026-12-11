/*
 * tableur.js — Intègre le tableur Univer avec une couche « LibreOffice Calc en français ».
 *
 * Univer calcule avec des noms de fonctions anglais et la virgule comme séparateur.
 * Cette couche fait en sorte que l'élève ne voie et ne tape QUE du français :
 *   - une ligne de saisie maison (Zone de nom + ƒx) affiche les formules en français ;
 *   - une formule tapée dans une cellule (=SOMME(B2;B3)) est traduite à la validation ;
 *   - les nombres décimaux tapés avec une virgule (12,5) deviennent de vrais nombres ;
 *   - double-clic / F2 sur une formule : l'édition se fait dans la ligne de saisie.
 */
import { chargerScript, chargerCss, el } from "./outils.js";

const E = window.CalcEngine;
let chargement = null;

export function chargerUniver() {
  if (!chargement) {
    chargement = Promise.all([
      chargerCss("vendor/univer/univer.css"),
      chargerScript("vendor/univer/univer.js"),
    ]).then(() => window.UniverBundle);
  }
  return chargement;
}

const FORMATS = {
  monetaire: '#,##0.00 "€"',
  pourcent: "0%",
  decimal: "0.00",
};

export class Tableur {
  /**
   * @param {HTMLElement} hote  élément qui accueille le tableur
   * @param {object} options { titre, grille, origine, largeurs, cibles:[cellules], miseEnForme, lectureSeule }
   */
  constructor(hote, options) {
    this.hote = hote;
    this.options = options;
    this.ecouteurs = [];
    this.journal = { collages: 0 };
    this.surChangement = options.surChangement || (() => {});
  }

  async monter() {
    const U = await chargerUniver();
    this.hote.innerHTML = "";
    this.hote.classList.add("tableur");
    // Ligne de saisie (comme dans Calc : Zone de nom | Σ = | contenu)
    this.zoneNom = el("input", { className: "tableur-zone-nom", "aria-label": "Zone de nom", spellcheck: false, id: "zoneNom" });
    this.saisie = el("input", { className: "tableur-saisie", "aria-label": "Ligne de saisie", spellcheck: false, autocomplete: "off", id: "ligneSaisie" });
    const fx = el("span", { className: "tableur-fx", title: "Assistant fonctions" }, "ƒx");
    const somme = el("button", { className: "tableur-bouton-somme", title: "Sélectionner une fonction : Somme", type: "button" }, "Σ");
    const egal = el("button", { className: "tableur-bouton-egal", title: "Formule", type: "button" }, "=");
    this.barre = el("div", { className: "tableur-barre", id: "barreFormule" }, this.zoneNom, el("span", { className: "tableur-sep" }), fx, somme, egal, this.saisie);
    this.zone = el("div", { className: "tableur-univer", id: "zoneTableur" });
    this.hote.append(this.barre, this.zone);

    const { univer, univerAPI } = U.createUniver({
      locale: U.LocaleType.FR_FR,
      locales: { [U.LocaleType.FR_FR]: U.mergeLocales(U.frFR) },
      presets: [U.UniverSheetsCorePreset({ container: this.zone, formulaBar: false, footer: { menus: false }, ribbonType: "simple" })],
    });
    this.univer = univer;
    this.api = univerAPI;
    this.classeur = univerAPI.createWorkbook({ name: this.options.titre || "Classeur", sheetOrder: ["f1"], sheets: { f1: { id: "f1", name: "Feuille1", rowCount: 60, columnCount: 20 } } });
    try { this.classeur.setNumfmtLocal("fr"); } catch (e) { /* version sans numfmt */ }
    this.feuille = this.classeur.getActiveSheet();
    window.__tableurCourant = this; // utile pour les tests automatisés
    this.remplir();
    this.brancherEvenements(somme, egal);
    this.selectionner(this.options.cibles && this.options.cibles[0] || "A1");
    if (this.options.lectureSeule) this.verrouiller(true);
    return this;
  }

  remplir() {
    const { grille = [], origine = "A1", largeurs = {}, cibles = [], miseEnForme = {} } = this.options;
    const o = E.parseRef(origine);
    grille.forEach((ligne, r) => ligne.forEach((v, c) => {
      if (v === "" || v === null || v === undefined) return;
      const cell = this.feuille.getRange(o.row + r, o.col + c);
      if (typeof v === "string" && v.startsWith("=")) cell.setValue(E.frToEn(v));
      else if (v && typeof v === "object" && v.d) cell.setValue(E.dateToSerial(...v.d.split("-").map(Number))).setNumberFormat("DD/MM/YYYY");
      else cell.setValue(v);
    }));
    // En-têtes en gras (ligne 1 de la grille), largeurs de colonnes
    if (grille.length) this.feuille.getRange(o.row, o.col, 1, grille[0].length).setFontWeight("bold");
    Object.entries(largeurs).forEach(([col, w]) => this.feuille.setColumnWidth(E.parseRef(col + "1").col, w));
    (miseEnForme.gras || []).forEach((p) => this.feuille.getRange(p).setFontWeight("bold"));
    Object.keys(FORMATS).forEach((k) => (miseEnForme[k] || []).forEach((p) => this.feuille.getRange(p).setNumberFormat(FORMATS[k])));
    // Cellules à compléter : fond jaune pâle (repère visuel, comme un « surlignage » du professeur)
    cibles.forEach((c) => this.feuille.getRange(c).setBackgroundColor("#FFF5CE"));
  }

  brancherEvenements(somme, egal) {
    const api = this.api;
    const ev = api.Event;
    const on = (nom, fn) => this.ecouteurs.push(api.addEvent(nom, fn));

    on(ev.SelectionChanged, (p) => {
      const s = p.selections && p.selections[0];
      if (!s) return;
      this.cellule = E.refName(s.startRow, s.startColumn);
      const fin = E.refName(s.endRow, s.endColumn);
      this.zoneNom.value = fin !== this.cellule ? this.cellule + ":" + fin : this.cellule;
      if (document.activeElement !== this.saisie) this.saisie.value = this.contenuFr(this.cellule);
    });
    on(ev.SheetEditChanging, (p) => {
      try {
        const txt = p.value && (p.value.toPlainText ? p.value.toPlainText() : String(p.value.getData?.().body?.dataStream || "")).replace(/\r?\n$/, "");
        if (typeof txt === "string") this.saisie.value = txt.replace(/\r/g, "");
      } catch (e) { /* aperçu facultatif */ }
    });
    on(ev.BeforeSheetEditStart, (p) => {
      // Double-clic ou F2 sur une cellule qui contient une formule : on édite dans la ligne de saisie (en français)
      const ref = E.refName(p.row, p.column);
      const f = this.feuille.getRange(ref).getFormula();
      const viaClavierF2 = p.eventType === 4 && p.keycode === 113;
      if (f && (p.eventType === 3 || viaClavierF2)) {
        p.cancel = true;
        this.saisie.value = E.enToFr(f);
        this.saisie.focus();
        this.saisie.setSelectionRange(this.saisie.value.length, this.saisie.value.length);
      }
    });
    on(ev.SheetEditEnded, (p) => {
      if (p.isConfirm === false) return;
      setTimeout(() => this.normaliser(E.refName(p.row, p.column)), 0);
    });
    on(ev.SheetValueChanged, () => { if (!this.detruit) this.surChangement(); });
    if (ev.BeforeClipboardPaste) on(ev.BeforeClipboardPaste, () => { this.journal.collages++; });

    // Ligne de saisie
    this.saisie.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        this.ecrire(this.cellule, this.saisie.value);
        const p = E.parseRef(this.cellule);
        this.selectionner(e.key === "Enter" ? E.refName(p.row + 1, p.col) : E.refName(p.row, p.col + 1));
      } else if (e.key === "Escape") {
        this.saisie.value = this.contenuFr(this.cellule);
        this.saisie.blur();
      }
    });
    this.zoneNom.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const ref = this.zoneNom.value.trim().toUpperCase().split(":")[0];
      if (E.parseRef(ref)) this.selectionner(ref);
    });
    somme.addEventListener("click", () => { this.saisie.value = "=SOMME()"; this.saisie.focus(); this.saisie.setSelectionRange(7, 7); });
    egal.addEventListener("click", () => { this.saisie.value = "="; this.saisie.focus(); });
  }

  /** Contenu d'une cellule tel que l'élève doit le voir (formule en français ou valeur). */
  contenuFr(ref) {
    const r = this.feuille.getRange(ref);
    const f = r.getFormula();
    if (f) return E.enToFr(f);
    const v = r.getValue();
    if (v === null || v === undefined) return "";
    if (typeof v === "number") return String(v).replace(".", ",");
    return String(v);
  }

  /** Après une saisie dans la cellule : traduit la formule française ou convertit « 12,5 » en nombre. */
  normaliser(ref) {
    if (this.detruit) return;
    const r = this.feuille.getRange(ref);
    const f = r.getFormula();
    if (f) {
      const en = E.frToEn(f);
      if (en !== f) r.setValue(en);
    } else {
      const v = r.getValue();
      if (typeof v === "string" && /^-?\d+,\d+$/.test(v.trim())) r.setValue(Number(v.trim().replace(",", ".")));
    }
    if (ref === this.cellule) this.saisie.value = this.contenuFr(ref);
    this.surChangement();
  }

  /** Écrit un contenu tapé en français dans une cellule. */
  ecrire(ref, texte) {
    if (!ref) return;
    const t = String(texte);
    const r = this.feuille.getRange(ref);
    if (t.startsWith("=")) r.setValue(E.frToEn(t));
    else if (/^-?\d+(,\d+)?$/.test(t.trim())) r.setValue(Number(t.trim().replace(",", ".")));
    else r.setValue(t);
    this.surChangement();
  }

  selectionner(ref) {
    const p = E.parseRef(ref);
    if (!p) return;
    const r = this.feuille.getRange(ref);
    this.classeur.setActiveRange ? this.classeur.setActiveRange(r) : r.activate();
    this.cellule = ref;
    this.zoneNom.value = ref;
    this.saisie.value = this.contenuFr(ref);
  }

  /** Formules (en français) des cellules demandées, prêtes à être corrigées. */
  lireReponses(cellules) {
    const out = {};
    if (this.detruit) return out;
    cellules.forEach((c) => { out[c] = this.contenuFr(c); });
    return out;
  }

  /** Restaure des réponses (brouillon sauvegardé). */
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
    this.hote.classList.toggle("tableur-verrouille", !!oui);
  }

  // ---------------------------------------------------------------- démonstrations animées
  surligner(plage) {
    const r = this.feuille.getRange(plage);
    this.classeur.setActiveRange ? this.classeur.setActiveRange(r) : r.activate();
    this.zoneNom.value = plage;
  }

  async taperDansSaisie(texte, delai = 90) {
    this.saisie.classList.add("tableur-saisie-demo");
    for (const ch of texte) {
      this.saisie.value += ch;
      await attendre(delai);
    }
  }

  valider() {
    this.saisie.classList.remove("tableur-saisie-demo");
    this.ecrire(this.cellule, this.saisie.value);
    this.saisie.value = this.contenuFr(this.cellule);
  }

  async recopier(depuis, jusqua) {
    const source = this.feuille.getRange(depuis);
    const p = E.parseRef(depuis), q = E.parseRef(jusqua);
    const cible = this.feuille.getRange(E.refName(p.row, p.col) + ":" + E.refName(q.row, q.col));
    this.surligner(depuis + ":" + jusqua);
    await attendre(400);
    if (source.autoFill) await source.autoFill(cible, "COPY");
    else {
      const f = E.frToEn(this.contenuFr(depuis));
      for (let r = p.row + 1; r <= q.row; r++) this.feuille.getRange(r, p.col).setValue(f.replace(/([A-Z]+)(\d+)/g, (m, c, n) => c + (Number(n) + r - p.row)));
    }
  }

  detruire() {
    if (this.detruit) return;
    this.detruit = true;
    if (window.__tableurCourant === this) window.__tableurCourant = null;
    this.ecouteurs.forEach((d) => d && d.dispose && d.dispose());
    try { this.univer.dispose(); } catch (e) { /* ignore */ }
    this.hote.innerHTML = "";
  }
}

export function attendre(ms) { return new Promise((r) => setTimeout(r, ms)); }
