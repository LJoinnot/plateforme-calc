/*
 * reseau.js — Animation « comment une page web arrive sur ton écran » (leçon 1 du module HTML et CSS).
 *
 * Un PC avec son navigateur, Internet, un serveur et ses fichiers. Les requêtes partent du navigateur,
 * traversent le réseau, le serveur répond (200 ou 404) et la page se construit fichier par fichier.
 * Les étapes viennent de la leçon (JSON) : { action, texte, … } ; la légende change à chaque étape.
 * Noms de sites fictifs uniquement.
 */
import { el } from "../../../noyau/js/outils.js";
import { attendreDemo } from "../../../noyau/js/vitesse-demo.js";

const NS = "http://www.w3.org/2000/svg";
const svg = (tag, attrs = {}, ...enfants) => { const n = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); enfants.forEach((c) => n.append(c)); return n; };
const txt = (x, y, t, attrs = {}) => svg("text", { x, y, ...attrs }, t);
export const attendre = (ms) => attendreDemo(ms); // suit le réglage de vitesse

export class AnimationReseau {
  constructor(hote, { domaine = "www.club-lecture.exemple", fichiers = ["index.html", "style.css", "images/livre.png"] } = {}) {
    this.domaine = domaine;
    this.fichiers = fichiers;
    this.racine = el("div", { className: "reseau" });
    const s = svg("svg", { viewBox: "0 0 800 330", class: "reseau-schema", role: "img", "aria-label": "Schéma : un navigateur demande une page à un serveur à travers Internet" });
    // PC et navigateur
    s.append(svg("rect", { x: 14, y: 40, width: 232, height: 170, rx: 10, class: "r-ecran" }),
      svg("defs", {}, svg("clipPath", { id: "r-clip-adresse" }, svg("rect", { x: 28, y: 50, width: 204, height: 22 }))),
      svg("rect", { x: 24, y: 50, width: 212, height: 22, rx: 5, class: "r-barre" }),
      this.adresse = txt(32, 65, "", { class: "r-adresse", "clip-path": "url(#r-clip-adresse)" }),
      this.page = svg("g", { class: "r-page" }),
      svg("rect", { x: 100, y: 210, width: 60, height: 14, class: "r-pied" }), svg("rect", { x: 70, y: 224, width: 120, height: 8, rx: 4, class: "r-pied" }),
      txt(130, 256, "Ton PC : le client", { class: "r-legende", "text-anchor": "middle" }), txt(130, 274, "(le navigateur demande)", { class: "r-sous", "text-anchor": "middle" }));
    // Internet
    s.append(svg("path", { d: "M318 150c-26 0-34-34-8-42 0-30 44-40 60-16 16-24 64-16 64 14 28 2 30 44 2 44z", class: "r-nuage" }),
      txt(380, 140, "Internet", { class: "r-legende", "text-anchor": "middle" }), txt(380, 196, "des milliers de réseaux reliés", { class: "r-sous", "text-anchor": "middle" }),
      svg("line", { x1: 246, y1: 125, x2: 306, y2: 125, class: "r-cable" }), svg("line", { x1: 452, y1: 125, x2: 520, y2: 125, class: "r-cable" }));
    // Serveur et ses fichiers
    s.append(svg("rect", { x: 520, y: 40, width: 90, height: 170, rx: 8, class: "r-serveur" }));
    for (let k = 0; k < 5; k++) s.append(svg("rect", { x: 530, y: 52 + k * 30, width: 70, height: 20, rx: 3, class: "r-baie" }), svg("circle", { cx: 588, cy: 62 + k * 30, r: 3, class: "r-led" }));
    this.dossier = svg("g", { class: "r-dossier" });
    s.append(txt(565, 256, "Le serveur", { class: "r-legende", "text-anchor": "middle" }), txt(565, 274, "(il garde les fichiers du site)", { class: "r-sous", "text-anchor": "middle" }), this.dossier);
    this.lignesFichiers = {};
    s.append(txt(628, 58, this.domaine.replace(/^www\./, ""), { class: "r-sous r-dossier-titre" }));
    fichiers.forEach((f, k) => { const t = txt(632, 82 + k * 22, "📄 " + f, { class: "r-fichier" }); this.lignesFichiers[f] = t; this.dossier.append(t); });
    this.paquets = svg("g", {});
    s.append(this.paquets);
    this.schema = s;
    this.legende = el("p", { className: "reseau-legende", "aria-live": "polite" }, "Clique sur « Lancer la démonstration ».");
    this.racine.append(s, this.legende);
    hote.append(this.racine);
    this.vider();
  }

  vider() {
    Object.keys(this.lignesFichiers).forEach((f) => { if (this.lignesFichiers[f].classList.contains("r-temporaire")) { this.lignesFichiers[f].remove(); delete this.lignesFichiers[f]; } });
    this.page.innerHTML = ""; this.paquets.innerHTML = ""; this.adresse.textContent = ""; Object.values(this.lignesFichiers).forEach((t) => t.classList.remove("trouve", "absent")); }

  async taperAdresse(texte, vitesse = 55) {
    // Comme dans une vraie barre d'adresse : si l'adresse est trop longue, on voit la fin (le fichier demandé)
    let tape = "";
    for (const c of texte) {
      tape += c;
      let vue = tape;
      this.adresse.textContent = vue;
      while (vue.length > 4 && this.adresse.getComputedTextLength && this.adresse.getComputedTextLength() > 196) { vue = vue.slice(1); this.adresse.textContent = "…" + vue; }
      await attendre(vitesse);
    }
  }

  // Un paquet (étiquette) qui voyage du navigateur au serveur (aller) ou l'inverse (retour)
  async paquet(etiquette, { retour = false, classe = "", duree = 1600 } = {}) {
    const g = svg("g", { class: "r-paquet " + classe + (retour ? " retour" : "") });
    const largeur = Math.max(80, etiquette.length * 7.4 + 16);
    g.append(svg("rect", { x: -largeur / 2, y: -13, width: largeur, height: 26, rx: 13 }), txt(0, 5, etiquette, { "text-anchor": "middle" }));
    this.paquets.append(g);
    const [x0, x1] = retour ? [520, 246] : [246, 520], y = retour ? 165 : 100;
    const debut = performance.now();
    await new Promise((ok) => {
      const pas = (t) => {
        const p = Math.min(1, (t - debut) / duree), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        g.setAttribute("transform", `translate(${x0 + (x1 - x0) * e} ${y - Math.sin(Math.PI * e) * 30})`);
        if (p < 1) requestAnimationFrame(pas); else ok();
      };
      requestAnimationFrame(pas);
    });
    await attendre(250);
    g.remove();
  }

  marquerFichier(f, trouve) {
    let t = this.lignesFichiers[f];
    if (!t && !trouve) { t = txt(632, 82 + Object.keys(this.lignesFichiers).length * 22, "✖ " + f + " ?", { class: "r-fichier r-temporaire" }); this.dossier.append(t); this.lignesFichiers[f] = t; }
    if (t) t.classList.add(trouve ? "trouve" : "absent");
  }

  // Construction de la page dans le petit écran : texte brut (HTML seul), puis mise en forme (CSS), puis image
  dessinerPage(etat) {
    this.page.innerHTML = "";
    const css = etat.includes("css"), img = etat.includes("image"), erreur = etat === "404";
    if (erreur) {
      this.page.append(svg("rect", { x: 24, y: 76, width: 212, height: 126, class: "r-fond" }), txt(34, 108, "404", { class: "r-404" }), txt(34, 132, "Page introuvable", { class: "r-texte-page" }));
      return;
    }
    this.page.append(
      svg("rect", { x: 24, y: 76, width: 212, height: 126, class: css ? "r-fond-style" : "r-fond" }),
      txt(34, 98, "Club de lecture", { class: css ? "r-titre-style" : "r-titre" }),
      svg("rect", { x: 34, y: 110, width: 120, height: 6, class: "r-ligne" }), svg("rect", { x: 34, y: 122, width: 100, height: 6, class: "r-ligne" }));
    if (img) this.page.append(svg("rect", { x: 170, y: 108, width: 56, height: 42, rx: 4, class: "r-image" }), svg("path", { d: "M180 142l12-14 10 10 8-6 10 10z", class: "r-image-motif" }));
    else this.page.append(svg("rect", { x: 170, y: 108, width: 56, height: 42, class: "r-image-vide" }));
  }

  async jouer(etapes, { signal } = {}) {
    this.vider();
    for (const p of etapes) {
      if (signal && signal.annule) return;
      this.legende.textContent = p.texte || "";
      switch (p.action) {
        case "adresse": await this.taperAdresse(p.valeur); await attendre(p.pause || 1400); break;
        case "requete": await this.paquet(p.etiquette); break;
        case "chercher": this.marquerFichier(p.fichier, !p.absent); await attendre(p.pause || 1500); break;
        case "reponse": await this.paquet(p.etiquette, { retour: true, classe: p.erreur ? "erreur" : "ok" }); break;
        case "page": this.dessinerPage(p.etat); await attendre(p.pause || 2200); break;
        case "pause": await attendre(p.duree || 2000); break;
        case "vider": this.vider(); await attendre(400); break;
      }
    }
  }

  detruire() { this.racine.remove(); }
}
