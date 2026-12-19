// demo.js — Démonstrations animées des leçons des modules « Le matériel » et « Logiciels et systèmes ».
//   schema      : un schéma (SVG ou fragment HTML du dépôt) dont les parties s'allument et apparaissent étape par étape
//                 (une étape peut changer de schéma avec « fichier ») ;
//   explorateur : l'explorateur de fichiers simulé joue une suite d'actions (créer, renommer, déplacer, corbeille…) ;
//   processus   : le gestionnaire des tâches simulé trouve et arrête le programme bloqué ;
//   clavier     : le clavier AZERTY belge allume des touches, montre les doigts et tape un texte à l'écran ;
//   document    : le traitement de texte AstroTexte joue une suite d'actions (taper, sélectionner, cliquer dans le ruban) ;
//   diaporama   : le logiciel de présentation AstroDiapo joue une suite d'actions (diapositives, texte, ruban, transitions, animations) ;
//   programme   : l'atelier de programmation (blocs ou Python) montre un programme, l'écrit, l'exécute, appuie sur les boutons de la carte ;
//   reseau      : l'atelier AstroRéseau pose des appareils, tire des câbles, règle les adresses et tape des commandes (les paquets voyagent).
// Mouvement réduit (réglage du système) : pauses raccourcies, pas d'animation CSS.
import { el, chargerCss } from "../../../noyau/js/outils.js";
import { ClavierVirtuel, touchesPour, doigtDe, NOMS_DOIGTS, RANGEE_DE_REPOS } from "../../clavier/js/clavier-virtuel.js";
import { AstroTexte } from "../../traitement-texte/js/astrotexte.js";
import { AstroDiapo } from "../../presentations/js/astrodiapo.js";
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
      this.sim = new Explorateur(this.scene, { depart: d.depart, corbeille: d.corbeille, extensions: !!d.extensions });
      this.sim.verrouiller(true);
    } else if (d.type === "processus") {
      this.sim = new Gestionnaire(this.scene, { processus: d.processus });
      this.sim.verrouiller(true);
    } else if (d.type === "clavier") {
      await chargerCss("modules/clavier/css/clavier.css");
      this.ecran = el("div", { className: "demo-clavier-ecran", "aria-live": "off" }, el("span", { className: "curseur" }));
      const hote = el("div", { className: "demo-clavier-hote" });
      this.main = el("p", { className: "demo-main petit" });
      this.scene.append(this.ecran, hote, this.main);
      this.sim = new ClavierVirtuel(hote, { pave: d.pave !== false, nav: d.nav !== false, fonctions: d.fonctions !== false, doigts: !!d.doigts });
      this.sim.verrouiller(true);
      if (d.zones) this.sim.zones(true);
    } else if (d.type === "document") {
      await chargerCss("modules/traitement-texte/css/astrotexte.css");
      this.sim = new AstroTexte(this.scene, { depart: d.depart || "", page: d.page || {}, nom: d.nom || "Démonstration", demo: true });
      requestAnimationFrame(() => this.sim.ajuster());
    } else if (d.type === "diaporama") {
      await chargerCss("modules/presentations/css/astrodiapo.css");
      this.sim = new AstroDiapo(this.scene, { depart: d.depart || null, nom: d.nom || "Démonstration", demo: true });
      requestAnimationFrame(() => this.sim.ajuster());
    } else if (d.type === "programme") {
      await chargerCss("modules/programmation/css/programmation.css");
      const { Atelier } = await import("../../programmation/js/atelier.js");
      this.sim = new Atelier({ langage: d.langage || "blocs", depart: d.depart || "", monde: d.monde || {}, voirPython: d.voirPython !== false, capteurs: d.capteurs }, { lectureSeule: true });
      this.scene.append(this.sim.noeud);
      await this.sim.monter();
    } else if (d.type === "reseau") {
      await chargerCss("modules/reseau/css/reseau.css");
      const { AtelierReseau, chargerMoteurReseau } = await import("../../reseau/js/astroreseau.js");
      await chargerMoteurReseau();
      this.sim = new AtelierReseau({ depart: d.depart || { appareils: [], cables: [] } }, { lectureSeule: true });
      this.scene.append(this.sim.noeud);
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
      else if (this.demo.type === "clavier") await this.actionClavier(pas, signal);
      else if (this.demo.type === "document") await this.actionDocument(pas, signal);
      else if (this.demo.type === "diaporama") await this.actionDiaporama(pas, signal);
      else if (this.demo.type === "programme") await this.actionProgramme(pas, signal);
      else if (this.demo.type === "reseau") await this.actionReseau(pas, signal);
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

  // Clavier : { allumer: [codes], zones, doigts, repos, taper: "texte", effacer, appuyer: [codes] }
  async actionClavier(p, signal) {
    const c = this.sim;
    c.eteindre();
    if (p.zones !== undefined) c.zones(!!p.zones);
    if (p.doigts !== undefined) c.doigts(!!p.doigts);
    if (p.repos) c.allumer(RANGEE_DE_REPOS, "cv-repere");
    if (p.allumer) c.allumer(p.allumer);
    if (p.effacer) this.ecran.replaceChildren(el("span", { className: "curseur" }));
    if (p.appuyer) { c.allumer(p.appuyer, "cv-appui"); if (p.ecrire) this.ecrireEcran(p.ecrire); }
    if (p.taper) {
      for (const car of [...p.taper]) {
        if (signal.annule) return;
        const etapes = touchesPour(car) || [];
        for (const combi of etapes) {
          c.eteindre("cv-allume");
          c.allumer(combi);
          const d = doigtDe(combi[combi.length - 1]);
          this.main.textContent = d ? `« ${car === " " ? "espace" : car} » : ${NOMS_DOIGTS[d]}` + (combi.length > 1 ? " + touche de modification" : "") : "";
          await attendre(p.vitesse || 420);
        }
        this.ecrireEcran(car);
      }
      c.eteindre("cv-allume");
    }
  }
  ecrireEcran(texte) { const cur = this.ecran.querySelector(".curseur"); cur.before(document.createTextNode(texte)); }

  // Traitement de texte : { action: "taper" | "selectionner" | "bouton" | "onglet" | "entree" | "fin", valeur, commande }
  async actionDocument(p, signal) {
    const d = this.sim;
    const pointer = async (bouton) => {
      if (!bouton) return;
      bouton.classList.add("demo-allume", "actif-demo");
      await attendre(900);
      bouton.classList.remove("demo-allume", "actif-demo");
    };
    switch (p.action) {
      case "onglet": d.ongletActif(p.valeur); await pointer(d.onglets[p.valeur]); break;
      case "fin": d.placerDans(d.corps.lastElementChild || d.corps, false); break;
      case "selectionner": d.selectionner(p.valeur); break;
      case "taper":
        d.restaurerSelection();
        for (const car of [...String(p.valeur || "")]) {
          if (signal.annule) return;
          if (car === "\n") document.execCommand("insertParagraph"); else document.execCommand("insertText", false, car);
          d.normaliser();
          await attendre(55);
        }
        d.plage = getSelection().rangeCount ? getSelection().getRangeAt(0).cloneRange() : d.plage;
        d.changement(true);
        break;
      case "entree": d.restaurerSelection(); document.execCommand("insertParagraph"); d.normaliser(); d.plage = getSelection().getRangeAt(0).cloneRange(); break;
      case "bouton": {
        if (p.onglet) d.ongletActif(p.onglet);
        const b = d.noeud.querySelector(`[data-cmd="${p.valeur}"]`) || [...d.noeud.querySelectorAll(".at-btn")].find((x) => x.title.startsWith(p.valeur));
        await pointer(b);
        if (p.methode) d[p.methode](...(p.args || []));
        else if (b) { d.restaurerSelection(); b.click(); }
        break;
      }
    }
  }

  detruire() { if (this.sim && this.sim.detruire) this.sim.detruire(); }

  // Présentation : { action: "diapo" | "onglet" | "objet" | "selectionner" | "taper" | "entree" | "tab" | "bouton" | "aucun", valeur, methode, args }
  async actionDiaporama(p, signal) {
    const d = this.sim;
    const pointer = async (bouton) => {
      if (!bouton) return;
      bouton.classList.add("demo-allume", "actif-demo");
      await attendre(900);
      bouton.classList.remove("demo-allume", "actif-demo");
    };
    const tapeDans = () => { const z = d.zoneEdition(); if (z) z.focus({ preventScroll: true }); return z; };
    switch (p.action) {
      case "diapo": d.allerA(p.valeur); break;
      case "onglet": d.ongletActif(p.valeur); await pointer(d.onglets[p.valeur]); break;
      case "objet": d.selectionnerObjet(p.valeur); break;
      case "selectionner": d.selectionnerTexte(p.valeur); break;
      case "editer": { const o = p.valeur === "dernier" ? d.diapo.objets[d.diapo.objets.length - 1] : d.diapo.objets.find((x) => x.role === p.valeur) || null; if (o) d.editer(o.id); break; }
      case "taper": {
        for (const car of [...String(p.valeur || "")]) {
          if (signal.annule) return;
          if (!tapeDans()) break;
          if (car === "\n") document.execCommand("insertParagraph"); else document.execCommand("insertText", false, car);
          await attendre(55);
        }
        const z = d.zoneEdition(); const o = d.objet(d.edition);
        if (z && o) { d.normaliser(z, o); d.synchroniser(o, z); }
        break;
      }
      case "entree": if (tapeDans()) { document.execCommand("insertParagraph"); const z = d.zoneEdition(); d.synchroniser(d.objet(d.edition), z); } break;
      case "tab": if (tapeDans()) d.niveau(p.valeur || 1); break;
      case "bouton": {
        if (p.onglet) d.ongletActif(p.onglet);
        const b = d.noeud.querySelector(`[data-cmd="${p.valeur}"]`) || [...d.noeud.querySelectorAll(".ad-btn")].find((x) => x.title.startsWith(p.valeur));
        await pointer(b);
        if (p.methode) d[p.methode](...(p.args || []));
        else if (b) b.click();
        break;
      }
    }
  }


  // Réseau : { action: ajouter (type, id, x, y, nom, cfg) | relier (a, b, cable) | configurer (id, cfg) | selectionner (id)
  //            | commande (de, valeur : « ping 192.168.1.2 »…) | debrancher (a, b) | allumer ([ids]) | deplacer (id, x, y) }
  async actionReseau(p, signal) {
    const a = this.sim;
    if (!a || signal.annule) return;
    a.calqueApp.querySelectorAll(".allume").forEach((n) => n.classList.remove("allume"));
    switch (p.action) {
      case "ajouter": a.ajouter(p.type, { id: p.id, x: p.x, y: p.y, nom: p.nom, cfg: p.cfg }); break;
      case "relier": a.relier(p.a, p.b, p.cable || "droit"); break;
      case "debrancher": a.etat.cables = a.etat.cables.filter((c) => !((c.a === p.a && c.b === p.b) || (c.a === p.b && c.b === p.a))); a.changer(); break;
      case "configurer": a.configurer(p.id, p.cfg || {}); a.selectionner(p.id); break;
      case "selectionner": a.selectionner(p.id || null); break;
      case "deplacer": { const x = a.app(p.id); if (x) { x.x = p.x; x.y = p.y; a.dessiner(); } break; }
      case "commande": {
        if (p.de) { a.consoleDe = p.de; a.majConsole(); }
        for (const car of [...String(p.valeur || "")]) { if (signal.annule) return; a.champ.value += car; await attendre(45); }
        const c = a.champ.value; a.champ.value = "";
        await a.executer(c);
        break;
      }
    }
    (p.allumer || []).forEach((id) => { const n = a.calqueApp.querySelector(`[data-id="${id}"]`); if (n) n.classList.add("allume"); });
  }

  async actionProgramme(p, signal) {
    const a = this.sim;
    const ev = (e) => a.execution && a.execution.evenement(e);
    switch (p.action) {
      case "executer": a.lancer(); break;
      case "arreter": a.arreter(); break;
      case "bouton": {
        const b = p.valeur === "B" ? a.carte && a.carte.boutonB : a.carte && a.carte.boutonA;
        if (b) { b.classList.add("presse"); setTimeout(() => b.classList.remove("presse"), 300); }
        ev({ bouton: p.valeur, duree: 150 });
        break;
      }
      case "secouer": ev({ geste: "secouer", duree: 300 }); break;
      case "geste": ev({ geste: p.valeur || "secouer", duree: 300 }); break; // TILT_LEFT, LOGO_UP…
      case "logo": ev({ logo: true, duree: 200 }); break;
      case "radio": { // une autre carte envoie un nombre ou un texte (affiché dans le panneau radio)
        if (a.radio && !a.radio.noeud.hidden) a.radio.recevoir(p.valeur); else ev({ radio: p.valeur });
        break;
      }
      case "capteur": ev({ capteurs: { [p.nom]: p.valeur } }); break;
      case "code": a.restaurer({ code: p.valeur }); break;
      case "taper": { // écrit du code à la fin, caractère par caractère
        if (!a.vue) break;
        for (const car of [...String(p.valeur || "")]) {
          if (signal.annule) return;
          a.vue.dispatch({ changes: { from: a.vue.state.doc.length, insert: car } });
          await attendre(car === "\n" ? 120 : 45);
        }
        break;
      }
      case "saisie": { // répond à un input() dans la console
        for (let i = 0; i < 40 && !(a.console && a.console.surSaisie); i++) await attendre(100);
        if (!a.console || !a.console.surSaisie) break;
        for (const car of [...String(p.valeur)]) { if (signal.annule) return; a.console.champ.value += car; await attendre(120); }
        a.console.ligneSaisie.requestSubmit();
        break;
      }
    }
  }
}
