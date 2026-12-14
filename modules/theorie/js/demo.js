// demo.js — Démonstrations animées des leçons des modules « Le matériel » et « Logiciels et systèmes ».
//   schema      : un schéma (SVG ou fragment HTML du dépôt) dont les parties s'allument et apparaissent étape par étape
//                 (une étape peut changer de schéma avec « fichier ») ;
//   explorateur : l'explorateur de fichiers simulé joue une suite d'actions (créer, renommer, déplacer, corbeille…) ;
//   processus   : le gestionnaire des tâches simulé trouve et arrête le programme bloqué.
// Mouvement réduit (réglage du système) : pauses raccourcies, pas d'animation CSS.
import { el } from "../../../noyau/js/outils.js";
import { facteurDemo } from "../../../noyau/js/vitesse-demo.js";
import { insererSchema } from "./activites.js";
import { Explorateur } from "./explorateur.js";
import { Gestionnaire } from "./processus.js";

const reduit = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const attendre = (ms) => new Promise((ok) => setTimeout(ok, reduit() ? Math.min(ms, 400) : ms * facteurDemo()));

export class Demo {
  constructor(hote, demo, { base = "" } = {}) {
    this.hote = hote;
    this.demo = demo;
    this.base = base;
    this.sim = null;
    this.legende = el("div", { className: "demo-legende", "aria-live": "polite" }, "Clique sur « Lancer la démonstration ».");
    this.scene = el("div", { className: "demo-scene demo-" + demo.type });
    hote.append(this.legende, this.scene); // légende au-dessus : toujours visible avec le schéma
  }

  async preparer() {
    const d = this.demo;
    this.scene.innerHTML = "";
    if (this.sim && this.sim.detruire) this.sim.detruire();
    this.sim = null;
    if (d.type === "schema") {
      await this.chargerSchema(d.fichier);
    } else if (d.type === "explorateur") {
      this.sim = new Explorateur(this.scene, { depart: d.depart, extensions: !!d.extensions });
      this.sim.verrouiller(true);
    } else if (d.type === "processus") {
      this.sim = new Gestionnaire(this.scene, { processus: d.processus });
      this.sim.verrouiller(true);
    }
  }

  /** Charge un schéma ; ses pièces marquées data-demo-cache attendent leur étape pour apparaître. */
  async chargerSchema(fichier) {
    await insererSchema(this.scene, this.base + fichier);
    this.scene.querySelectorAll("[data-demo-cache]").forEach((n) => n.classList.add("demo-cache"));
    this.fichierCourant = fichier;
  }

  trouver(sel) { try { return [...this.scene.querySelectorAll(sel)]; } catch (e) { return []; } }

  async jouer(signal) {
    await this.preparer();
    for (const pas of this.demo.etapes) {
      if (signal.annule) return;
      this.legende.textContent = pas.texte || "";
      if (this.demo.type === "schema") {
        if (pas.fichier && pas.fichier !== this.fichierCourant) await this.chargerSchema(pas.fichier); // changement de schéma en cours de route
        this.scene.querySelectorAll(".demo-allume").forEach((n) => n.classList.remove("demo-allume"));
        (pas.montrer || []).forEach((s) => this.trouver(s).forEach((n) => n.classList.remove("demo-cache")));
        (pas.cacher || []).forEach((s) => this.trouver(s).forEach((n) => n.classList.add("demo-cache")));
        (pas.allumer || []).forEach((s) => this.trouver(s).forEach((n) => n.classList.add("demo-allume")));
        if (pas.texteDans) Object.entries(pas.texteDans).forEach(([s, t]) => this.trouver(s).forEach((n) => { n.textContent = t; }));
      } else if (this.demo.type === "explorateur") await this.actionExplorateur(pas);
      else if (this.demo.type === "processus") this.actionProcessus(pas);
      await attendre(pas.pause || 2600);
    }
    if (!signal.annule) this.scene.querySelectorAll(".demo-allume").forEach((n) => n.classList.remove("demo-allume"));
  }

  async actionExplorateur(p) {
    const x = this.sim;
    const sel = (ch) => { x.selection = new Set([ch]); x.dernier = ch; x.dessiner(); x.pointer(ch); };
    switch (p.action) {
      case "ouvrir": x.ouvrir(p.chemin); break;
      case "selectionner": sel(p.chemin); break;
      case "nouveauDossier": { const ch = x.nouveauDossier(p.nom); x.renommage = null; x.dessiner(); if (ch) x.pointer(ch); break; }
      case "renommer": sel(p.chemin); await attendre(800); x.renommer(p.chemin, p.nom, { force: true }); break;
      case "copier": case "couper": sel(p.chemin); await attendre(600); x.copier(p.action === "couper"); break;
      case "coller": x.coller(); break;
      case "deplacer": sel(p.chemin); await attendre(700); x.deplacer([p.chemin], p.vers); break;
      case "supprimer": sel(p.chemin); await attendre(700); x.supprimer(); break;
      case "restaurer": x.selection = new Set(["🗑" + (p.index || 0)]); x.dessiner(); await attendre(700); x.restaurerSelection(); break;
      case "extensions": x.extensions = !!p.valeur; x.caseExt.checked = x.extensions; x.dessiner(); break;
    }
  }
  actionProcessus(p) {
    const g = this.sim;
    if (p.action === "onglet") { g.onglet = p.onglet; g.dessiner(); }
    if (p.action === "selectionner") { g.selection = p.id; g.dessiner(); }
    if (p.action === "terminer") { g.verrou = false; g.terminer(); g.verrou = true; g.dessiner(); }
  }

  detruire() { if (this.sim && this.sim.detruire) this.sim.detruire(); }
}
