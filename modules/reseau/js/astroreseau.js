// astroreseau.js — AstroRéseau : atelier de simulation de réseau (galaxie des 6e, planète « Réseau »).
// L'élève pose des appareils (PC, portable, serveur, switch, hub, point d'accès, routeur), les relie avec le bon câble,
// règle les adresses (IP, masque, passerelle, DNS, DHCP) puis teste dans la console (ping, ipconfig, tracert, nslookup) :
// le paquet voyage sur le plan. Tout le calcul est fait par le moteur partagé AstroReseau (moteur/astro-reseau.js),
// le même que celui qui corrige sur le serveur.
// Utilisé par les activités « reseau » (exercices) et par les démonstrations des leçons (mode lecture seule, piloté).
// Aucun nom de marque. Aucun texte ne doit déborder (min-width: 0, mots coupés).
import { el, chargerCss, chargerScript } from "../../../noyau/js/outils.js";
import { facteurDemo } from "../../../noyau/js/vitesse-demo.js";

const NS = "http://www.w3.org/2000/svg";
const L = 1000, H = 560; // repère du plan (les positions des appareils sont en % de ce repère)
const reduit = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const attendre = (ms) => new Promise((ok) => setTimeout(ok, reduit() ? Math.min(ms, 60) : ms * facteurDemo()));
function s(tag, attrs = {}, ...enfants) {
  const n = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v); });
  enfants.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return n;
}
export const chargerMoteurReseau = () => chargerScript("modules/reseau/js/moteur/astro-reseau.js");

const PREFIXES = { pc: "PC", portable: "LAP", serveur: "SRV", switch: "SW", hub: "HUB", ap: "AP", routeur: "R" };
const ICONES_TXT = { pc: "🖥️", portable: "💻", serveur: "🗄️", switch: "🔀", hub: "✳️", ap: "📶", routeur: "🛰️" };
const TOUS = ["pc", "portable", "serveur", "switch", "hub", "ap", "routeur"];
const CABLES = [["droit", "Câble droit"], ["croise", "Câble croisé"], ["fibre", "Fibre optique"], ["wifi", "Sans fil"]];

/** Dessin (SVG) d'un appareil, centré sur (0,0), environ 64 × 52. */
function icone(type) {
  const g = s("g", { class: "ar-icone ar-icone-" + type });
  switch (type) {
    case "pc":
      g.append(s("rect", { x: -26, y: -24, width: 52, height: 36, rx: 4, class: "ar-coque" }), s("rect", { x: -21, y: -19, width: 42, height: 26, rx: 2, class: "ar-ecran" }),
        s("rect", { x: -5, y: 12, width: 10, height: 8, class: "ar-coque" }), s("rect", { x: -16, y: 19, width: 32, height: 5, rx: 2, class: "ar-coque" }));
      break;
    case "portable":
      g.append(s("rect", { x: -22, y: -22, width: 44, height: 30, rx: 3, class: "ar-coque" }), s("rect", { x: -18, y: -18, width: 36, height: 22, rx: 1, class: "ar-ecran" }),
        s("path", { d: "M-30 10 L30 10 L25 20 L-25 20 Z", class: "ar-coque" }));
      break;
    case "serveur":
      g.append(s("rect", { x: -18, y: -28, width: 36, height: 54, rx: 4, class: "ar-coque" }));
      [-20, -8, 4].forEach((y) => g.append(s("rect", { x: -13, y, width: 26, height: 8, rx: 2, class: "ar-baie" }), s("circle", { cx: 9, cy: y + 4, r: 2, class: "ar-led" })));
      break;
    case "switch": case "hub": {
      const l = type === "switch" ? 60 : 44;
      g.append(s("rect", { x: -l / 2, y: -12, width: l, height: 24, rx: 4, class: "ar-coque ar-boite-" + type }));
      const n = type === "switch" ? 8 : 4;
      for (let i = 0; i < n; i++) g.append(s("rect", { x: -l / 2 + 6 + i * ((l - 12) / n), y: -3, width: (l - 12) / n - 2, height: 7, class: "ar-port" }));
      g.append(s("path", { d: type === "switch" ? "M-14 -18 L14 -18 M8 -22 L14 -18 L8 -14 M14 18 L-14 18 M-8 14 L-14 18 L-8 22" : "M0 -22 L0 -14 M-10 -20 L-6 -14 M10 -20 L6 -14", class: "ar-fleche" }));
      break;
    }
    case "ap":
      g.append(s("rect", { x: -22, y: -4, width: 44, height: 16, rx: 6, class: "ar-coque" }), s("circle", { cx: 0, cy: 4, r: 3, class: "ar-led" }));
      [10, 18, 26].forEach((r) => g.append(s("path", { d: `M${-r * 0.7} ${-6 - r * 0.3} Q0 ${-8 - r} ${r * 0.7} ${-6 - r * 0.3}`, class: "ar-onde" })));
      break;
    case "routeur":
      g.append(s("ellipse", { cx: 0, cy: 6, rx: 28, ry: 10, class: "ar-coque" }), s("rect", { x: -28, y: -10, width: 56, height: 16, class: "ar-coque ar-sans-bord" }),
        s("ellipse", { cx: 0, cy: -10, rx: 28, ry: 10, class: "ar-dessus" }), s("line", { x1: -28, y1: -10, x2: -28, y2: 6, class: "ar-trait" }), s("line", { x1: 28, y1: -10, x2: 28, y2: 6, class: "ar-trait" }),
        s("path", { d: "M-16 -10 L-6 -10 M-10 -14 L-6 -10 L-10 -6 M16 -10 L6 -10 M10 -14 L6 -10 L10 -6 M0 -18 L0 -14 M0 -2 L0 -6", class: "ar-fleche" }));
      break;
  }
  return g;
}

function copie(x) { return JSON.parse(JSON.stringify(x || {})); }

export class AtelierReseau {
  /**
   * t : { depart, palette?, consigneConsole? } ; opts : { onChange, lectureSeule, hauteur }
   */
  constructor(t, opts = {}) {
    this.t = t || {};
    this.opts = opts;
    this.lectureSeule = !!opts.lectureSeule;
    this.verrou = false;
    this.etat = copie(this.t.depart && this.t.depart.appareils ? this.t.depart : { appareils: [], cables: [] });
    this.etat.appareils = this.etat.appareils || []; this.etat.cables = this.etat.cables || [];
    this.fixerPorts();
    this.palette = (this.t.palette && this.t.palette.length ? this.t.palette : TOUS).filter((x) => TOUS.includes(x));
    this.mode = "deplacer"; // deplacer | relier | supprimer
    this.typeCable = "droit";
    this.selection = null; this.premier = null;
    this.consoleDe = null;
    this.construire();
  }

  /** Chaque câble garde ses ports (sinon, en débranchant un câble, les ports des autres changeraient). */
  fixerPorts() {
    const R = window.AstroReseau;
    if (!R) return;
    this.etat.cables = R.nettoyer(this.etat).cables.map((c) => Object.assign({}, c));
  }

  // ------------------------------------------------------------------------------------------- interface
  construire() {
    this.noeud = el("div", { className: "atelier-reseau" + (this.lectureSeule ? " ar-lecture" : "") });
    // Barre d'outils
    this.barre = el("div", { className: "ar-barre", role: "toolbar", "aria-label": "Outils du réseau" });
    if (!this.lectureSeule) {
      const ajouts = el("div", { className: "ar-groupe ar-palette" }, el("span", { className: "ar-groupe-titre" }, "Ajouter"));
      this.palette.forEach((type) => ajouts.append(el("button", { type: "button", className: "bouton ar-ajout", dataset: { type }, title: "Ajouter : " + this.nomType(type), onclick: () => this.ajouterParBouton(type) },
        el("span", { "aria-hidden": "true" }, ICONES_TXT[type]), " ", this.nomType(type))));
      this.selectCable = el("select", { className: "ar-type-cable", "aria-label": "Type de câble", onchange: () => { this.typeCable = this.selectCable.value; this.choisirMode("relier"); } },
        ...CABLES.map(([v, n]) => el("option", { value: v }, n)));
      this.btnRelier = el("button", { type: "button", className: "bouton ar-mode", dataset: { mode: "relier" }, onclick: () => this.choisirMode(this.mode === "relier" ? "deplacer" : "relier") }, "🔌 Relier");
      this.btnSuppr = el("button", { type: "button", className: "bouton ar-mode", dataset: { mode: "supprimer" }, onclick: () => this.choisirMode(this.mode === "supprimer" ? "deplacer" : "supprimer") }, "✂️ Supprimer");
      this.barre.append(ajouts, el("div", { className: "ar-groupe" }, el("span", { className: "ar-groupe-titre" }, "Câbles"), this.selectCable, this.btnRelier, this.btnSuppr));
    }
    this.aide = el("p", { className: "ar-aide", "aria-live": "polite" });
    // Plan
    this.svg = s("svg", { viewBox: `0 0 ${L} ${H}`, class: "ar-plan", role: "img", "aria-label": "Plan du réseau" });
    const defs = s("defs", {}, s("pattern", { id: "arGrille", width: 40, height: 40, patternUnits: "userSpaceOnUse" }, s("path", { d: "M40 0 L0 0 0 40", class: "ar-grille" })));
    this.svg.append(defs, s("rect", { x: 0, y: 0, width: L, height: H, fill: "url(#arGrille)", class: "ar-fond" }));
    this.calqueLiens = s("g", { class: "ar-liens" }); this.calqueApp = s("g", { class: "ar-appareils" }); this.calqueAnim = s("g", { class: "ar-anim" });
    this.svg.append(this.calqueLiens, this.calqueApp, this.calqueAnim);
    this.svg.addEventListener("pointermove", (e) => this.glisser(e));
    this.svg.addEventListener("pointerup", (e) => this.lacher(e));
    this.svg.addEventListener("pointerleave", (e) => this.lacher(e));
    this.svg.addEventListener("click", (e) => { if (e.target === this.svg || e.target.classList.contains("ar-fond")) { this.premier = null; this.selectionner(null); } });
    // Panneau de réglages + console
    this.panneau = el("div", { className: "ar-panneau" });
    this.console = el("div", { className: "ar-console" });
    this.sortie = el("pre", { className: "ar-sortie", "aria-live": "polite" });
    this.choixConsole = el("select", { className: "ar-console-de", "aria-label": "Ordinateur de la console", onchange: () => { this.consoleDe = this.choixConsole.value; this.invite(); } });
    this.champ = el("input", { className: "ar-champ", type: "text", spellcheck: false, autocomplete: "off", "aria-label": "Commande", placeholder: "ping 192.168.1.2" });
    this.ligneSaisie = el("form", { className: "ar-saisie", onsubmit: (e) => { e.preventDefault(); const c = this.champ.value; this.champ.value = ""; this.executer(c); } },
      el("span", { className: "ar-prompt" }, ">"), this.champ, el("button", { type: "submit", className: "bouton" }, "Entrée"));
    this.console.append(el("div", { className: "ar-console-titre" }, el("span", {}, "⌨️ Invite de commandes de "), this.choixConsole), this.sortie, this.ligneSaisie);
    if (this.lectureSeule) { this.champ.readOnly = true; }
    const corps = el("div", { className: "ar-corps" }, el("div", { className: "ar-plan-hote" }, this.svg), el("div", { className: "ar-droite" }, this.panneau, this.console));
    this.noeud.append(this.barre, this.aide, corps);
    this.dessiner();
    this.selectionner(null);
    this.majConsole();
    this.afficher("Tape « aide » pour voir les commandes.");
    this.majAide();
  }
  nomType(t) { return (window.AstroReseau && window.AstroReseau.NOMS_TYPES[t]) || t; }
  majAide() {
    if (this.lectureSeule) { this.aide.textContent = ""; return; }
    this.aide.textContent = this.mode === "relier" ? (this.premier ? `Clique sur le 2e appareil à relier à ${this.app(this.premier).nom} (${this.libCable()}).` : `Mode câble (${this.libCable()}) : clique sur un premier appareil.`)
      : this.mode === "supprimer" ? "Mode suppression : clique sur un appareil ou sur un câble pour l'enlever."
        : "Glisse les appareils pour les placer ; clique sur un appareil pour le régler.";
    [this.btnRelier, this.btnSuppr].forEach((b) => b && b.classList.toggle("actif", b.dataset.mode === this.mode));
  }
  libCable() { return (CABLES.find((c) => c[0] === this.typeCable) || CABLES[0])[1].toLowerCase(); }
  choisirMode(m) { if (this.verrou) return; this.mode = m; this.premier = null; this.dessiner(); this.majAide(); }

  app(id) { return this.etat.appareils.find((a) => a.id === id); }
  changer() { this.dessiner(); this.majConsole(); if (this.opts.onChange) this.opts.onChange(); }

  // ------------------------------------------------------------------------------------------- dessin
  dessiner() {
    const R = window.AstroReseau;
    const b = R ? R.bilan(this.etat) : { liens: [], adresses: {} };
    this.calqueLiens.replaceChildren(); this.calqueApp.replaceChildren();
    const pos = (a) => [a.x / 100 * L, a.y / 100 * H];
    b.liens.forEach((li, k) => {
      const A = this.app(li.a), B = this.app(li.b);
      if (!A || !B) return;
      const [x1, y1] = pos(A), [x2, y2] = pos(B);
      const g = s("g", { class: `ar-lien ar-cable-${li.type} ${li.ok ? "ar-lien-ok" : "ar-lien-ko"}`, dataset: undefined });
      g.dataset.index = String(k);
      const titre = s("title", {}, `${A.nom} (${li.pa}) ↔ ${B.nom} (${li.pb}) : ${(R && R.NOMS_CABLES[li.type]) || li.type}` + (li.ok ? "" : " — " + li.raison));
      g.append(titre, s("line", { x1, y1, x2, y2, class: "ar-lien-zone" }), s("line", { x1, y1, x2, y2, class: "ar-lien-trait" }));
      // Pastilles d'état aux deux bouts (vert : lien actif ; rouge : lien éteint)
      const t1 = 0.18, t2 = 0.82;
      [[t1, li.pa], [t2, li.pb]].forEach(([t, port]) => g.append(s("circle", { cx: x1 + (x2 - x1) * t, cy: y1 + (y2 - y1) * t, r: 6, class: "ar-pastille" }),
        s("text", { x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t - 10, class: "ar-port-txt" }, port)));
      g.addEventListener("click", (e) => { e.stopPropagation(); if (this.mode === "supprimer" && !this.lectureSeule && !this.verrou) { this.etat.cables.splice(k, 1); this.changer(); } });
      this.calqueLiens.append(g);
    });
    this.etat.appareils.forEach((a) => {
      const [x, y] = pos(a);
      const g = s("g", { class: "ar-appareil" + (this.selection === a.id ? " selectionne" : "") + (this.premier === a.id ? " premier" : ""), transform: `translate(${x} ${y})`, tabindex: this.lectureSeule ? undefined : 0, role: this.lectureSeule ? undefined : "button" });
      g.dataset.id = a.id;
      const ips = (b.adresses[a.id] || []).map((i) => i.ip + i.cidr + (i.apipa ? " ⚠" : ""));
      g.append(s("title", {}, `${a.nom} (${this.nomType(a.type)})` + (ips.length ? " — " + ips.join(", ") : "")), s("circle", { r: 38, class: "ar-halo" }), icone(a.type),
        s("text", { y: 44, class: "ar-nom" }, a.nom));
      ips.slice(0, 3).forEach((t, i) => g.append(s("text", { y: 60 + i * 14, class: "ar-ip" + (t.includes("⚠") ? " ar-ip-alerte" : "") }, t)));
      if (!this.lectureSeule) {
        g.addEventListener("pointerdown", (e) => this.attraper(e, a.id));
        g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.cliquer(a.id); } if ((e.key === "Delete") && !a.fixe) this.supprimerAppareil(a.id); });
      }
      this.calqueApp.append(g);
    });
  }

  // ------------------------------------------------------------------------------------------- souris / doigt
  point(e) {
    const r = this.svg.getBoundingClientRect();
    return [Math.max(3, Math.min(97, (e.clientX - r.left) / r.width * 100)), Math.max(6, Math.min(88, (e.clientY - r.top) / r.height * 100))];
  }
  attraper(e, id) {
    if (this.verrou) return;
    e.preventDefault();
    this.prise = { id, x: e.clientX, y: e.clientY, bouge: false };
    try { this.svg.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
  }
  glisser(e) {
    if (!this.prise || this.mode !== "deplacer") return;
    if (!this.prise.bouge && Math.hypot(e.clientX - this.prise.x, e.clientY - this.prise.y) < 5) return;
    this.prise.bouge = true;
    const a = this.app(this.prise.id); if (!a) return;
    [a.x, a.y] = this.point(e).map((v) => Math.round(v * 10) / 10);
    this.dessiner();
  }
  lacher() {
    if (!this.prise) return;
    const { id, bouge } = this.prise;
    this.prise = null;
    if (bouge) { if (this.opts.onChange) this.opts.onChange(); return; }
    this.cliquer(id);
  }
  cliquer(id) {
    if (this.verrou) return;
    if (this.mode === "supprimer") { this.supprimerAppareil(id); return; }
    if (this.mode === "relier") {
      if (!this.premier) { this.premier = id; this.dessiner(); this.majAide(); return; }
      if (this.premier !== id) this.relier(this.premier, id, this.typeCable);
      this.premier = null; this.majAide(); return;
    }
    this.selectionner(id);
  }

  // ------------------------------------------------------------------------------------------- actions
  nouvelId(type) { let n = 1; while (this.app(PREFIXES[type] + n)) n++; return PREFIXES[type] + n; }
  placeLibre() {
    for (let k = 0; k < 60; k++) {
      const x = 12 + (k % 6) * 15, y = 18 + Math.floor(k / 6) * 22;
      if (!this.etat.appareils.some((a) => Math.abs(a.x - x) < 8 && Math.abs(a.y - y) < 12)) return [x, y];
    }
    return [50, 50];
  }
  ajouterParBouton(type) {
    if (this.verrou) return;
    if (this.etat.appareils.length >= 30) { this.aide.textContent = "Maximum 30 appareils."; return; }
    const [x, y] = this.placeLibre();
    const id = this.ajouter(type, { x, y });
    this.selectionner(id);
  }
  ajouter(type, { id, x = 50, y = 50, nom, cfg } = {}) {
    id = id || this.nouvelId(type);
    const a = { id, type, nom: nom || id, x, y, cfg: cfg ? copie(cfg) : (type === "routeur" ? { interfaces: {}, routes: [] } : ["pc", "portable", "serveur"].includes(type) ? { mode: "statique", ip: "", masque: "", passerelle: "", dns: "" } : {}) };
    this.etat.appareils.push(a);
    this.changer();
    return id;
  }
  relier(a, b, type = "droit") {
    const R = window.AstroReseau, A = this.app(a), B = this.app(b);
    if (!A || !B) return false;
    if (this.etat.cables.some((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a))) { this.aide.textContent = "Ces deux appareils sont déjà reliés."; return false; }
    const essai = { appareils: this.etat.appareils, cables: this.etat.cables.concat([{ a, b, type }]) };
    const propre = R.nettoyer(essai);
    if (propre.cables.length <= R.nettoyer(this.etat).cables.length) {
      this.aide.textContent = type === "wifi" ? "La liaison sans fil relie un portable à un point d'accès." : `Plus de port libre sur ${A.nom} ou ${B.nom}.`;
      return false;
    }
    const c = propre.cables[propre.cables.length - 1];
    this.etat.cables.push({ a, pa: c.pa, b, pb: c.pb, type });
    this.changer();
    const ok = R.cableCorrect(this.etat, c).ok;
    if (!this.lectureSeule) this.aide.textContent = ok ? `${A.nom} (${c.pa}) ↔ ${B.nom} (${c.pb}) reliés : le lien s'allume en vert.` : `Lien éteint (rouge) : ${R.cableCorrect(this.etat, c).raison}.`;
    return true;
  }
  supprimerAppareil(id) {
    const a = this.app(id);
    if (!a || this.verrou) return;
    if (a.fixe) { this.aide.textContent = `${a.nom} fait partie du réseau de départ : on ne peut pas le supprimer.`; return; }
    this.etat.appareils = this.etat.appareils.filter((x) => x.id !== id);
    this.etat.cables = this.etat.cables.filter((c) => c.a !== id && c.b !== id);
    if (this.selection === id) this.selection = null;
    this.changer(); this.selectionner(this.selection);
  }
  configurer(id, cfg) { const a = this.app(id); if (!a) return; a.cfg = Object.assign(a.cfg || {}, copie(cfg)); this.changer(); if (this.selection === id) this.selectionner(id); }

  // ------------------------------------------------------------------------------------------- réglages
  selectionner(id) {
    this.selection = id;
    this.dessiner();
    const a = id && this.app(id);
    this.panneau.replaceChildren();
    if (!a) {
      this.panneau.append(el("h4", {}, "Réglages"), el("p", { className: "petit" }, this.lectureSeule ? "Démonstration." : "Clique sur un appareil du plan pour le régler."));
      return;
    }
    const ro = this.lectureSeule || this.verrou;
    const champ = (lib, val, surChange, ph = "", large = false) => {
      const i = el("input", { type: "text", value: val || "", placeholder: ph, readOnly: ro, spellcheck: false, className: large ? "large" : "", onchange: (e) => surChange(e.target.value.trim()) });
      return el("label", { className: "ar-champ-reglage" }, el("span", {}, lib), i);
    };
    const titre = el("h4", {}, el("span", { "aria-hidden": "true" }, ICONES_TXT[a.type] + " "), `${a.nom} `, el("small", {}, "· " + this.nomType(a.type)));
    this.panneau.append(titre, champ("Nom", a.nom, (v) => { a.nom = v.slice(0, 20) || a.id; this.changer(); this.selectionner(id); }));
    const c = a.cfg = a.cfg || {};
    if (["pc", "portable", "serveur"].includes(a.type)) {
      const mode = el("div", { className: "ar-mode-ip", role: "radiogroup", "aria-label": "Adresse IP" },
        ...[["statique", "Adresse fixe"], ["dhcp", "Automatique (DHCP)"]].map(([v, n]) => el("label", {}, el("input", { type: "radio", name: "mode-" + id + "-" + Math.random().toString(36).slice(2, 6), value: v, checked: (c.mode || "statique") === v, disabled: ro, onchange: () => { c.mode = v; this.changer(); this.selectionner(id); } }), " ", n)));
      this.panneau.append(mode);
      if ((c.mode || "statique") === "statique") {
        this.panneau.append(champ("Adresse IP", c.ip, (v) => { c.ip = v; this.changer(); }, "192.168.1.10"), champ("Masque", c.masque, (v) => { c.masque = v; this.changer(); }, "255.255.255.0"),
          champ("Passerelle", c.passerelle, (v) => { c.passerelle = v; this.changer(); }, "192.168.1.1"), champ("Serveur DNS", c.dns, (v) => { c.dns = v; this.changer(); }, "192.168.1.53"));
      } else this.panneau.append(el("p", { className: "petit" }, "L'adresse sera donnée par un serveur DHCP du même réseau local. Vérifie avec « ipconfig /all »."));
      if (a.type === "serveur") this.reglagesServeur(a, ro, champ);
    } else if (a.type === "routeur") {
      c.interfaces = c.interfaces || {}; c.routes = c.routes || [];
      this.panneau.append(el("p", { className: "ar-sous-titre" }, "Interfaces (une par réseau)"));
      ["g0", "g1", "g2"].forEach((p) => {
        const i = c.interfaces[p] = c.interfaces[p] || { ip: "", masque: "" };
        this.panneau.append(el("div", { className: "ar-ligne-double" }, el("strong", {}, p), champ("IP", i.ip, (v) => { i.ip = v; this.changer(); }, "192.168.1.1"), champ("Masque", i.masque, (v) => { i.masque = v; this.changer(); }, "/24")));
      });
      this.panneau.append(el("p", { className: "ar-sous-titre" }, "Routes vers d'autres réseaux"));
      c.routes.forEach((r, k) => this.panneau.append(el("div", { className: "ar-ligne-route" }, champ("Réseau", r.reseau, (v) => { r.reseau = v; this.changer(); }, "10.0.0.0"), champ("Masque", r.masque, (v) => { r.masque = v; this.changer(); }, "/24"),
        champ("Via", r.via, (v) => { r.via = v; this.changer(); }, "172.16.0.2"), ro ? null : el("button", { type: "button", className: "bouton petit", title: "Supprimer la route", onclick: () => { c.routes.splice(k, 1); this.changer(); this.selectionner(id); } }, "✕"))));
      if (!ro && c.routes.length < 6) this.panneau.append(el("button", { type: "button", className: "bouton petit", onclick: () => { c.routes.push({ reseau: "", masque: "", via: "" }); this.selectionner(id); } }, "+ Ajouter une route"));
      this.reglagesDhcp(a, ro, champ);
    } else {
      this.panneau.append(el("p", { className: "petit" }, a.type === "switch" ? "Un switch n'a pas d'adresse à régler : il apprend les adresses physiques (MAC) et envoie chaque trame seulement vers le bon port." :
        a.type === "hub" ? "Un hub répète tout ce qu'il reçoit sur TOUS ses ports (ancien, à éviter : collisions)." : "Un point d'accès relie les appareils sans fil (portables) au réseau câblé."));
    }
    const cables = this.etat.cables.filter((x) => x.a === id || x.b === id);
    if (cables.length) {
      const R = window.AstroReseau;
      this.panneau.append(el("p", { className: "ar-sous-titre" }, "Câbles"), el("ul", { className: "ar-liste-cables" }, ...cables.map((x) => {
        const autre = this.app(x.a === id ? x.b : x.a), ok = R.cableCorrect(this.etat, x).ok;
        return el("li", { className: ok ? "ok" : "ko" }, `${ok ? "🟢" : "🔴"} ${x.a === id ? x.pa : x.pb} → ${autre ? autre.nom : "?"} (${R.NOMS_CABLES[x.type]})`,
          ro ? null : el("button", { type: "button", className: "bouton petit", title: "Débrancher", onclick: () => { this.etat.cables.splice(this.etat.cables.indexOf(x), 1); this.changer(); this.selectionner(id); } }, "✕"));
      })));
    }
    if (!ro && !a.fixe) this.panneau.append(el("button", { type: "button", className: "bouton petit ar-suppr-app", onclick: () => this.supprimerAppareil(id) }, "🗑 Supprimer " + a.nom));
    if (["pc", "portable", "serveur"].includes(a.type)) { this.consoleDe = id; this.majConsole(); }
  }
  reglagesServeur(a, ro, champ) {
    const c = a.cfg;
    this.panneau.append(el("p", { className: "ar-sous-titre" }, "Services"));
    this.reglagesDhcp(a, ro, champ);
    const dns = el("details", { className: "ar-service", open: !!(c.annuaire && c.annuaire.length) }, el("summary", {}, "🧭 DNS (annuaire des noms)"));
    (c.annuaire || []).forEach((e, k) => dns.append(el("div", { className: "ar-ligne-route" }, champ("Nom", e.nom, (v) => { e.nom = v.toLowerCase(); this.changer(); }, "www.station.astro", true), champ("IP", e.ip, (v) => { e.ip = v; this.changer(); }, "10.0.0.80"),
      ro ? null : el("button", { type: "button", className: "bouton petit", onclick: () => { c.annuaire.splice(k, 1); this.changer(); this.selectionner(a.id); } }, "✕"))));
    if (!ro) dns.append(el("button", { type: "button", className: "bouton petit", onclick: () => { (c.annuaire = c.annuaire || []).push({ nom: "", ip: "" }); this.selectionner(a.id); } }, "+ Ajouter un nom"));
    const web = el("label", { className: "ar-case" }, el("input", { type: "checkbox", checked: !!c.web, disabled: ro, onchange: (e) => { c.web = e.target.checked; this.changer(); } }), " 🌐 Serveur web (HTTP, port 80)");
    this.panneau.append(dns, web);
  }
  reglagesDhcp(a, ro, champ) {
    const c = a.cfg;
    const d = el("details", { className: "ar-service", open: !!c.dhcp }, el("summary", {}, "🎟️ DHCP (distribuer des adresses)"));
    const actif = el("label", { className: "ar-case" }, el("input", { type: "checkbox", checked: !!c.dhcp, disabled: ro, onchange: (e) => { if (e.target.checked) c.dhcp = { debut: "", fin: "", masque: "", passerelle: "", dns: "" }; else delete c.dhcp; this.changer(); this.selectionner(a.id); } }), " Activer le service DHCP");
    d.append(actif);
    if (c.dhcp) {
      const p = c.dhcp;
      d.append(champ("Première adresse", p.debut, (v) => { p.debut = v; this.changer(); }, "192.168.1.100"), champ("Dernière adresse", p.fin, (v) => { p.fin = v; this.changer(); }, "192.168.1.150"),
        champ("Masque", p.masque, (v) => { p.masque = v; this.changer(); }, "255.255.255.0"), champ("Passerelle", p.passerelle, (v) => { p.passerelle = v; this.changer(); }, "192.168.1.1"), champ("DNS", p.dns, (v) => { p.dns = v; this.changer(); }, "192.168.1.53"));
    }
    this.panneau.append(d);
  }

  // ------------------------------------------------------------------------------------------- console
  majConsole() {
    const hotes = this.etat.appareils.filter((a) => ["pc", "portable", "serveur"].includes(a.type));
    if (!hotes.some((a) => a.id === this.consoleDe)) this.consoleDe = hotes[0] ? hotes[0].id : null;
    this.choixConsole.replaceChildren(...hotes.map((a) => el("option", { value: a.id, selected: a.id === this.consoleDe }, a.nom)));
    this.console.classList.toggle("ar-console-vide", !hotes.length);
    this.invite();
  }
  invite() { this.ligneSaisie.querySelector(".ar-prompt").textContent = (this.consoleDe ? this.app(this.consoleDe).nom : "") + ">"; }
  afficher(texte, classe) {
    const l = el("span", { className: "ar-l" + (classe ? " " + classe : "") }, texte + "\n");
    this.sortie.append(l);
    while (this.sortie.childNodes.length > 300) this.sortie.firstChild.remove();
    this.sortie.scrollTop = this.sortie.scrollHeight;
  }
  async executer(ligne) {
    const R = window.AstroReseau;
    const cmd = String(ligne || "").trim();
    if (!cmd) return;
    const de = this.consoleDe;
    this.afficher((de ? this.app(de).nom : "") + "> " + cmd, "ar-cmd");
    if (!de) { this.afficher("Ajoute d'abord un PC, un portable ou un serveur."); return; }
    const [nom, ...args] = cmd.split(/\s+/);
    const n = nom.toLowerCase();
    if (n === "aide" || n === "help" || n === "?") {
      ["ping <adresse ou nom>   tester si un appareil répond", "ipconfig               voir l'adresse IP, le masque, la passerelle", "ipconfig /all          tout voir (DHCP, DNS, adresse physique)",
        "tracert <adresse>      voir les routeurs traversés", "nslookup <nom>         demander l'adresse d'un nom au serveur DNS", "cls                    effacer l'écran"].forEach((x) => this.afficher(x));
    } else if (n === "cls" || n === "clear") this.sortie.replaceChildren();
    else if (n === "ipconfig") R.ipconfig(this.etat, de, /\/all/i.test(args.join(" "))).lignes.forEach((x) => this.afficher(x));
    else if (n === "ping") {
      const cible = args.filter((x) => !x.startsWith("-"))[0];
      if (!cible) { this.afficher("Utilisation : ping <adresse IP ou nom>"); return; }
      const p = R.ping(this.etat, de, cible);
      this.afficher(p.lignes[0]);
      await this.animer(p);
      p.lignes.slice(1).forEach((x) => this.afficher(x, p.ok ? "ar-ok" : x.startsWith("Réponse") || x.startsWith("Délai") || x.startsWith("Échec") ? "ar-ko" : ""));
      if (this.opts.surPing) this.opts.surPing(p);
    } else if (n === "tracert" || n === "traceroute") {
      if (!args[0]) { this.afficher("Utilisation : tracert <adresse IP ou nom>"); return; }
      const t = R.tracert(this.etat, de, args[0]);
      if (t.chemin) await this.animer({ ok: t.ok, aller: { chemin: t.chemin, ok: t.ok } }, true);
      t.lignes.forEach((x) => this.afficher(x));
    } else if (n === "nslookup") {
      if (!args[0]) { this.afficher("Utilisation : nslookup <nom>"); return; }
      const i = R.interfaces(this.etat).find((x) => x.appareil === de);
      const srv = i && i.dns !== null && i.dns !== undefined ? R.nombreVersIp(i.dns) : "(aucun)";
      const d = R.resoudreNom(this.etat, de, args[0]);
      this.afficher("Serveur :   " + srv);
      if (d.ok) { this.afficher("Nom :       " + args[0].toLowerCase()); this.afficher("Address:    " + R.nombreVersIp(d.ip), "ar-ok"); }
      else this.afficher(d.erreur === "nom-inconnu" ? "*** Le serveur ne connaît pas " + args[0] + " : nom inexistant." : "*** Délai d'attente : aucun serveur DNS joignable.", "ar-ko");
    } else if (n === "arp") this.afficher("La table ARP se remplit toute seule pendant les ping (adresse IP → adresse physique).");
    else this.afficher(`'${nom}' n'est pas reconnu en tant que commande. Tape « aide ».`, "ar-ko");
  }
  /** Le paquet voyage sur le plan (aller puis retour). */
  async animer(p, allerSeul = false) {
    const trajets = [[p.aller && p.aller.chemin, p.aller && p.aller.ok, "ar-paquet-aller"]];
    if (!allerSeul && p.aller && p.aller.ok && p.retour) trajets.push([p.retour.chemin, p.retour.ok, "ar-paquet-retour"]);
    for (const [chemin, ok, classe] of trajets) {
      if (!chemin || chemin.length < 1) continue;
      const pts = chemin.map((id) => this.app(id)).filter(Boolean).map((a) => [a.x / 100 * L, a.y / 100 * H]);
      const paquet = s("g", { class: "ar-paquet " + classe }, s("rect", { x: -11, y: -8, width: 22, height: 16, rx: 3 }), s("path", { d: "M-11 -8 L0 2 L11 -8" }));
      this.calqueAnim.append(paquet);
      for (let k = 0; k < pts.length - 1; k++) {
        const [x1, y1] = pts[k], [x2, y2] = pts[k + 1], etapes = reduit() ? 1 : 12;
        for (let e = 1; e <= etapes; e++) {
          paquet.setAttribute("transform", `translate(${x1 + (x2 - x1) * e / etapes} ${y1 + (y2 - y1) * e / etapes})`);
          await attendre(26);
        }
      }
      if (pts.length === 1) paquet.setAttribute("transform", `translate(${pts[0][0]} ${pts[0][1]})`);
      const [xf, yf] = pts[pts.length - 1];
      const marque = s("text", { x: xf, y: yf - 34, class: "ar-marque " + (ok ? "ar-marque-ok" : "ar-marque-ko") }, ok ? "✔" : "✘");
      this.calqueAnim.append(marque);
      await attendre(ok ? 250 : 600);
      paquet.remove();
      setTimeout(() => marque.remove(), 900);
      if (!ok) break;
    }
  }

  // ------------------------------------------------------------------------------------------- activité
  valeur() { return copie(this.etat); }
  restaurer(v) {
    if (!v || !Array.isArray(v.appareils)) return;
    const fixes = new Set(((this.t.depart && this.t.depart.appareils) || []).filter((a) => a.fixe).map((a) => a.id));
    this.etat = copie(v);
    this.etat.cables = this.etat.cables || [];
    this.etat.appareils.forEach((a) => { if (fixes.has(a.id)) a.fixe = true; });
    this.fixerPorts();
    this.selection = null; this.dessiner(); this.selectionner(null); this.majConsole();
  }
  verrouiller(oui) {
    this.verrou = !!oui;
    this.noeud.classList.toggle("ar-verrouille", this.verrou);
    this.noeud.querySelectorAll(".ar-barre button, .ar-barre select").forEach((b) => { b.disabled = this.verrou; });
    this.selectionner(this.selection);
  }
  detruire() { this.calqueAnim.replaceChildren(); }
}

/** Activité « reseau » (exercices, formatifs, sommatifs). */
export function activiteReseau(t, opts) {
  chargerCss("modules/reseau/css/reseau.css");
  let a = null;
  const hote = el("div", { className: "activite-reseau-hote" });
  const pret = chargerMoteurReseau().then(() => { a = new AtelierReseau(t, { onChange: opts.onChange }); hote.append(a.noeud); return a; });
  let enAttente = null, verrouAttente = null;
  pret.then((x) => { if (enAttente) x.restaurer(enAttente); if (verrouAttente !== null) x.verrouiller(verrouAttente); });
  return {
    noeud: hote,
    valeur: () => (a ? a.valeur() : (enAttente || t.depart || null)),
    restaurer: (v) => { if (a) a.restaurer(v); else enAttente = v; },
    verrouiller: (oui) => { if (a) a.verrouiller(oui); else verrouAttente = oui; },
    monter: () => pret,
    detruire: () => a && a.detruire(),
    get atelier() { return a; },
  };
}
