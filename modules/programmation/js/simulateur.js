// simulateur.js — Simulateurs de la galaxie des 4e : la carte AstroBit (25 LED, boutons A et B, logo, capteurs), l'arène du
// rover Astro-Rover, l'espace de vol du drone Astro-Drone et la console Python. Ils affichent l'état d'une AstroPython.Machine
// qui tourne en temps réel (Execution), et envoient les clics de l'élève comme évènements (bouton A, secousse…).
import { el } from "../../../noyau/js/outils.js";

const SVG = "http://www.w3.org/2000/svg";
const svg = (tag, attrs = {}, ...enfants) => { const n = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); enfants.forEach((e) => e && n.append(e)); return n; };
const reduit = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ============================================================================================ Son 8 bits
let audio = null, oscillateur = null, volumeSon = 0.06;
export function bip(f, d) {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (oscillateur) { try { oscillateur.stop(); } catch (e) { /* déjà arrêté */ } oscillateur = null; }
    if (!f || volumeSon <= 0) return;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = "square"; o.frequency.value = f; g.gain.value = volumeSon;
    o.connect(g).connect(audio.destination);
    o.start();
    if (d > 0) o.stop(audio.currentTime + d / 1000 * 0.95);
    oscillateur = o;
  } catch (e) { /* pas de son */ }
}
export function couperSon() { bip(0, 0); }

// ============================================================================================ Carte AstroBit
export class CarteAstroBit {
  constructor(hote, { onEvenement = () => {}, capteurs = true } = {}) {
    this.onEvenement = onEvenement;
    this.leds = [];
    const s = svg("svg", { viewBox: "0 0 300 230", class: "astrobit", role: "img", "aria-label": "Carte AstroBit : 25 LED, bouton A à gauche, bouton B à droite, logo en haut" });
    s.append(svg("defs", {}, svg("radialGradient", { id: "ledOn" }, svg("stop", { offset: "0", "stop-color": "#fff1f1" }), svg("stop", { offset: ".35", "stop-color": "#ff4a4a" }), svg("stop", { offset: "1", "stop-color": "#ff1f1f", "stop-opacity": ".0" }))));
    s.append(svg("rect", { x: 6, y: 6, width: 288, height: 196, rx: 22, class: "ab-carte" }));
    // connecteur doré en bas
    const peigne = svg("g", { class: "ab-broches" });
    for (let i = 0; i < 21; i++) peigne.append(svg("rect", { x: 24 + i * 12.4, y: 196, width: 8, height: 28, rx: 2 }));
    [["0", 40], ["1", 116], ["2", 192], ["3V", 236], ["GND", 268]].forEach(([t, x]) => peigne.append(svg("rect", { x: x - 9, y: 196, width: 18, height: 30, rx: 3, class: "ab-broche-large" }), svg("text", { x, y: 222, class: "ab-broche-txt" }, document.createTextNode(t))));
    s.append(peigne);
    // logo tactile
    this.logo = svg("g", { class: "ab-logo", tabindex: "0", role: "button", "aria-label": "Toucher le logo" }, svg("ellipse", { cx: 150, cy: 30, rx: 16, ry: 9 }), svg("circle", { cx: 143, cy: 30, r: 3 }), svg("circle", { cx: 157, cy: 30, r: 3 }));
    s.append(this.logo);
    // LED
    const g = svg("g", { class: "ab-leds" });
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
      const cx = 102 + x * 24, cy = 58 + y * 24;
      const halo = svg("circle", { cx, cy, r: 12, fill: "url(#ledOn)", opacity: 0 });
      const led = svg("rect", { x: cx - 3.5, y: cy - 6, width: 7, height: 12, rx: 1.5, class: "ab-led" });
      g.append(halo, led);
      this.leds.push([led, halo]);
    }
    s.append(g);
    // boutons
    const bouton = (nom, x) => {
      const b = svg("g", { class: "ab-bouton", tabindex: "0", role: "button", "aria-label": "Bouton " + nom },
        svg("rect", { x: x - 20, y: 86, width: 40, height: 40, rx: 6, class: "ab-bouton-socle" }), svg("circle", { cx: x, cy: 106, r: 12, class: "ab-bouton-rond" }),
        svg("text", { x, y: 146, class: "ab-bouton-txt" }, document.createTextNode(nom)));
      s.append(b);
      return b;
    };
    this.boutonA = bouton("A", 42); this.boutonB = bouton("B", 258);
    s.append(svg("text", { x: 150, y: 188, class: "ab-nom" }, document.createTextNode("ASTROBIT")));
    const action = (n, ev) => { const f = () => { n.classList.add("presse"); setTimeout(() => n.classList.remove("presse"), 160); this.onEvenement(ev()); }; n.addEventListener("click", f); n.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); f(); } }); };
    action(this.boutonA, () => ({ bouton: "A", duree: 150 }));
    action(this.boutonB, () => ({ bouton: "B", duree: 150 }));
    action(this.logo, () => ({ logo: true, duree: 150 }));
    this.svg = s;
    this.boutonAB = el("button", { type: "button", className: "bouton secondaire petit", onclick: () => this.onEvenement({ bouton: "AB", duree: 150 }) }, "A+B");
    this.boutonSecouer = el("button", { type: "button", className: "bouton secondaire petit", onclick: () => { this.svg.classList.add("secoue"); setTimeout(() => this.svg.classList.remove("secoue"), 400); this.onEvenement({ geste: "secouer", duree: 300 }); } }, "🫨 Secouer");
    this.lumiere = el("input", { type: "range", min: "0", max: "255", value: "128", "aria-label": "Lumière ambiante" });
    this.temperature = el("input", { type: "range", min: "-10", max: "50", value: "21", "aria-label": "Température" });
    this.valLum = el("output", {}, "128"); this.valTemp = el("output", {}, "21 °C");
    this.lumiere.addEventListener("input", () => { this.valLum.textContent = this.lumiere.value; this.onEvenement({ capteurs: { lumiere: Number(this.lumiere.value) } }); });
    this.temperature.addEventListener("input", () => { this.valTemp.textContent = this.temperature.value + " °C"; this.onEvenement({ capteurs: { temperature: Number(this.temperature.value) } }); });
    this.noeud = el("div", { className: "sim-carte" }, this.svg,
      el("div", { className: "sim-commandes" }, this.boutonAB, this.boutonSecouer),
      capteurs ? el("div", { className: "sim-capteurs" },
        el("label", {}, el("span", {}, "☀️ Lumière"), this.lumiere, this.valLum),
        el("label", {}, el("span", {}, "🌡️ Température"), this.temperature, this.valTemp)) : null);
    hote.append(this.noeud);
  }
  capteursDe(monde) { // garde les curseurs en accord avec le monde (scénario de départ)
    this.lumiere.value = monde.capteurs.lumiere; this.valLum.textContent = String(monde.capteurs.lumiere);
    this.temperature.value = monde.capteurs.temperature; this.valTemp.textContent = monde.capteurs.temperature + " °C";
  }
  afficher(grille) {
    for (let i = 0; i < 25; i++) {
      const v = grille ? grille[Math.floor(i / 5)][i % 5] : 0;
      const [led, halo] = this.leds[i];
      led.classList.toggle("allumee", v > 0);
      led.style.opacity = v > 0 ? String(0.35 + 0.65 * v / 255) : "";
      halo.setAttribute("opacity", v > 0 ? String(0.25 + 0.6 * v / 255) : "0");
    }
  }
}

// ============================================================================================ Arène (rover et drone)
export class Arene {
  constructor(hote, monde) {
    this.canvas = el("canvas", { className: "sim-arene", role: "img" });
    this.legende = el("p", { className: "sim-legende petit" });
    this.noeud = el("div", { className: "sim-arene-hote" }, this.canvas, this.legende);
    hote.append(this.noeud);
    this.reconfigurer(monde);
  }
  reconfigurer(monde) {
    this.config = monde || {};
    const z = this.config.arene || this.config.espace || { l: 200, h: 150 };
    this.l = z.l || 200; this.h = z.h || 150;
    const largeur = 480, haut = Math.round(largeur * this.h / this.l);
    const r = window.devicePixelRatio || 1;
    this.canvas.width = largeur * r; this.canvas.height = haut * r;
    this.canvas.style.aspectRatio = `${largeur} / ${haut}`;
    this.echelle = largeur / this.l * r;
    this.canvas.setAttribute("aria-label", this.config.arene ? "Arène du rover vue de dessus" : "Zone de vol du drone vue de dessus");
    this.etoiles = Array.from({ length: 40 }, (_, i) => [(i * 97) % this.l, (i * 53) % this.h, (i % 3) + 1]);
  }
  dessiner(monde, t) {
    const c = this.canvas.getContext("2d"), k = this.echelle;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (this.config.arene) this.dessinerRover(c, k, monde && monde.rover, t);
    else if (this.config.espace) this.dessinerDrone(c, k, monde && monde.drone, t);
  }
  dessinerRover(c, k, r, t) {
    const a = this.config.arene;
    c.fillStyle = "#d6dbe6"; c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    // quadrillage de 10 cm
    c.strokeStyle = "rgba(30,41,59,.12)"; c.lineWidth = 1;
    for (let x = 0; x <= this.l; x += 10) { c.beginPath(); c.moveTo(x * k, 0); c.lineTo(x * k, this.h * k); c.stroke(); }
    for (let y = 0; y <= this.h; y += 10) { c.beginPath(); c.moveTo(0, y * k); c.lineTo(this.l * k, y * k); c.stroke(); }
    if (a.piste && a.piste.length > 1) {
      c.strokeStyle = "#0b0f19"; c.lineWidth = (a.largeurPiste || 2.5) * k; c.lineJoin = "round"; c.lineCap = "round";
      c.beginPath(); a.piste.forEach(([x, y], i) => (i ? c.lineTo(x * k, y * k) : c.moveTo(x * k, y * k))); c.stroke();
    }
    (a.zones || []).forEach((z) => {
      const atteinte = r && r.zones[z.id] !== undefined;
      c.setLineDash([6, 5]); c.strokeStyle = atteinte ? "#16a34a" : "#0ea5e9"; c.lineWidth = 3;
      c.beginPath(); c.arc(z.x * k, z.y * k, (z.r || 10) * k, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      c.fillStyle = atteinte ? "rgba(22,163,74,.25)" : "rgba(14,165,233,.12)"; c.fill();
      c.fillStyle = "#0f172a"; c.font = `${Math.round(11 * k / 2.4)}px system-ui, sans-serif`; c.textAlign = "center";
      c.fillText((atteinte ? "✔ " : "🏁 ") + (z.nom || z.id), z.x * k, (z.y - (z.r || 10) - 2) * k);
    });
    (a.murs || []).forEach((m) => {
      c.fillStyle = "#7c2d12"; c.fillRect(m.x * k, m.y * k, m.l * k, m.h * k);
      c.fillStyle = "#c2410c"; c.fillRect(m.x * k + 3, m.y * k + 3, m.l * k - 6, m.h * k - 6);
    });
    if (!r) return;
    if (r.trace.length > 1) { c.strokeStyle = "rgba(245,158,11,.5)"; c.lineWidth = 2; c.beginPath(); r.trace.forEach((p, i) => (i ? c.lineTo(p[1] * k, p[2] * k) : c.moveTo(p[1] * k, p[2] * k))); c.lineTo(r.x * k, r.y * k); c.stroke(); }
    c.save();
    c.translate(r.x * k, r.y * k); c.rotate(r.cap * Math.PI / 180);
    if (this.sonar) { const d = Math.min(255, this.sonar); c.fillStyle = "rgba(56,189,248,.18)"; c.beginPath(); c.moveTo(7 * k, 0); c.lineTo((7 + d) * k, -d * 0.12 * k); c.lineTo((7 + d) * k, d * 0.12 * k); c.closePath(); c.fill(); }
    c.fillStyle = "#111827"; c.fillRect(-5 * k, -8 * k, 10 * k, 3 * k); c.fillRect(-5 * k, 5 * k, 10 * k, 3 * k);
    c.fillStyle = r.enCollision ? "#ef4444" : "#f59e0b"; c.beginPath(); c.roundRect ? c.roundRect(-7 * k, -5.5 * k, 14 * k, 11 * k, 3 * k) : c.rect(-7 * k, -5.5 * k, 14 * k, 11 * k); c.fill();
    c.fillStyle = "#1f2937"; c.fillRect(-3 * k, -3 * k, 6 * k, 6 * k);
    const phare = { rouge: "#ef4444", vert: "#22c55e", bleu: "#3b82f6", blanc: "#f8fafc" }[r.phares] || "#fde68a";
    c.fillStyle = r.phares ? phare : "#78716c";
    c.beginPath(); c.arc(6.5 * k, -3.5 * k, 1.3 * k, 0, 7); c.arc(6.5 * k, 3.5 * k, 1.3 * k, 0, 7); c.fill();
    c.restore();
    this.legende.textContent = `Rover : x ${Math.round(r.x)} cm, y ${Math.round(r.y)} cm, cap ${Math.round(r.cap)}°` + (r.collisions ? ` · ${r.collisions} choc(s)` : "");
  }
  dessinerDrone(c, k, d, t) {
    const e = this.config.espace;
    const g = c.createLinearGradient(0, 0, 0, this.canvas.height); g.addColorStop(0, "#0b1530"); g.addColorStop(1, "#13284d");
    c.fillStyle = g; c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.fillStyle = "rgba(255,255,255,.55)"; this.etoiles.forEach(([x, y, s]) => c.fillRect(x * k, y * k, s, s));
    if (e.piste) { c.strokeStyle = "#fbbf24"; c.lineWidth = 3; c.beginPath(); c.arc(e.piste.x * k, e.piste.y * k, (e.piste.r || 25) * k, 0, 7); c.stroke(); c.fillStyle = "#fbbf24"; c.font = `bold ${Math.round(18 * k / 2.4)}px system-ui`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("H", e.piste.x * k, e.piste.y * k); c.textBaseline = "alphabetic"; }
    (e.obstacles || []).forEach((o) => { c.fillStyle = "#475569"; c.fillRect(o.x * k, o.y * k, o.l * k, o.h * k); c.fillStyle = "#94a3b8"; c.font = `${Math.round(10 * k / 2.4)}px system-ui`; c.textAlign = "center"; c.fillText((o.z || 300) + " cm", (o.x + o.l / 2) * k, (o.y + o.h / 2) * k); });
    (e.balises || []).forEach((b) => {
      const ok = d && d.balises[b.id] !== undefined;
      c.strokeStyle = ok ? "#22c55e" : "#38bdf8"; c.lineWidth = 3; c.beginPath(); c.arc(b.x * k, b.y * k, (b.r || 20) * k, 0, 7); c.stroke();
      c.fillStyle = ok ? "#bbf7d0" : "#e0f2fe"; c.font = `${Math.round(10 * k / 2.4)}px system-ui`; c.textAlign = "center";
      c.fillText((ok ? "✔ " : "◎ ") + (b.nom || b.id) + " · " + b.z + " cm", b.x * k, (b.y - (b.r || 20) - 3) * k);
    });
    // jauge d'altitude à droite
    const plafond = e.plafond || 250, H = this.canvas.height, x0 = this.canvas.width - 22;
    c.fillStyle = "rgba(15,23,42,.7)"; c.fillRect(x0 - 4, 6, 22, H - 12);
    (e.balises || []).forEach((b) => { const y = H - 8 - (H - 16) * b.z / plafond; c.fillStyle = "#38bdf8"; c.fillRect(x0 - 4, y - 1, 22, 3); });
    if (!d) return;
    const yAlt = H - 8 - (H - 16) * Math.min(plafond, d.z) / plafond;
    c.fillStyle = d.crash ? "#ef4444" : "#fbbf24"; c.beginPath(); c.moveTo(x0 - 6, yAlt); c.lineTo(x0 + 4, yAlt - 5); c.lineTo(x0 + 4, yAlt + 5); c.fill();
    // ombre puis drone (plus gros quand il est haut)
    c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(d.x * k + d.z * 0.05 * k, d.y * k + d.z * 0.08 * k, 9 * k, 6 * k, 0, 0, 7); c.fill();
    c.save(); c.translate(d.x * k, d.y * k); c.rotate(d.cap * Math.PI / 180);
    const s = (1 + d.z / 400) * k;
    c.strokeStyle = d.crash ? "#ef4444" : "#e2e8f0"; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(-8 * s, -8 * s); c.lineTo(8 * s, 8 * s); c.moveTo(8 * s, -8 * s); c.lineTo(-8 * s, 8 * s); c.stroke();
    const tours = d.enVol && !reduit() ? (t / 30) : 0;
    [[-8, -8], [8, -8], [-8, 8], [8, 8]].forEach(([x, y]) => { c.strokeStyle = d.enVol ? "rgba(125,211,252,.9)" : "#64748b"; c.beginPath(); c.arc(x * s, y * s, 5 * s, tours, tours + (d.enVol ? 5 : 6.28)); c.stroke(); });
    c.fillStyle = "#0ea5e9"; c.fillRect(-4 * s, -3 * s, 8 * s, 6 * s); c.fillStyle = "#fde68a"; c.fillRect(3 * s, -1.5 * s, 2 * s, 3 * s);
    c.restore();
    this.legende.textContent = d.crash ? `💥 Crash : ${d.crash}` : `Drone : ${d.enVol ? "en vol" : "au sol"} · altitude ${Math.round(d.z)} cm · batterie ${Math.round(d.batterie)} %`;
  }
}

// ============================================================================================ Console Python
export class ConsolePython {
  constructor(hote) {
    this.sortie = el("pre", { className: "console-sortie", "aria-live": "polite" });
    this.champ = el("input", { type: "text", className: "console-champ", "aria-label": "Réponse au programme", autocomplete: "off", spellcheck: false });
    this.ligneSaisie = el("form", { className: "console-saisie", hidden: true }, el("span", { "aria-hidden": "true" }, "›"), this.champ, el("button", { type: "submit", className: "bouton principal petit" }, "Entrée"));
    this.ligneSaisie.addEventListener("submit", (e) => { e.preventDefault(); if (this.surSaisie) { const v = this.champ.value; this.champ.value = ""; this.ligneSaisie.hidden = true; const f = this.surSaisie; this.surSaisie = null; f(v); } });
    this.noeud = el("div", { className: "console-python" }, el("div", { className: "console-titre" }, el("span", {}, "▸ Console"), el("small", {}, "Python")), this.sortie, this.ligneSaisie);
    hote.append(this.noeud);
  }
  vider() { this.sortie.textContent = ""; this.ligneSaisie.hidden = true; this.surSaisie = null; }
  ecrire(texte, classe = "") {
    if (classe) this.sortie.append(el("span", { className: classe }, texte)); else this.sortie.append(document.createTextNode(texte));
    this.sortie.scrollTop = this.sortie.scrollHeight;
  }
  demander(f) { this.surSaisie = f; this.ligneSaisie.hidden = false; this.champ.focus(); this.sortie.scrollTop = this.sortie.scrollHeight; }
}

// ============================================================================================ Exécution en temps réel
/**
 * Fait tourner une AstroPython.Machine au rythme de l'horloge (temps réel pour la carte, aussi vite que possible pour la console).
 * vues : { carte?, arene?, console? } ; fin(erreur?) appelé quand le programme s'arrête.
 */
export class Execution {
  constructor(code, { mode = "makecode", monde = {}, vues = {}, fin = () => {}, vitesse = 1 } = {}) {
    const A = window.AstroPython;
    this.vues = vues; this.fin = fin; this.vitesse = vitesse; this.mode = mode; this.actif = true;
    this.machine = new A.Machine(code, {
      mode, interactif: true, scenario: JSON.parse(JSON.stringify(monde || {})), maxPas: mode === "python" ? 4000000 : 1e12,
      ecouteur: { sortie: (txt, saisie) => { if (vues.console) vues.console.ecrire(txt, saisie ? "console-saisie-txt" : ""); }, son: (f, d) => bip(f, d) },
    });
    if (vues.carte) vues.carte.capteursDe(this.machine.monde);
    if (vues.arene) vues.arene.sonar = 0;
    if (this.machine.erreur) { this.terminer(); return; }
    this.depart = performance.now(); this.tVirtuel = 0;
    this.boucle = this.boucle.bind(this);
    this.raf = requestAnimationFrame(this.boucle);
  }
  evenement(ev) { if (!this.actif || !this.machine) return; this.machine.injecter(ev); }
  boucle(maintenant) {
    if (!this.actif) return;
    const m = this.machine;
    if (this.mode === "python") {
      const debut = performance.now();
      while (!m.erreur && !m.termine && !m.attenteSaisie && performance.now() - debut < 20) m.avancer(m.t + 500);
    } else {
      const cible = (maintenant - this.depart) * this.vitesse;
      if (!m.attenteSaisie) m.avancer(Math.max(m.t, cible));
    }
    if (this.vues.carte) this.vues.carte.afficher(m.monde.grille);
    if (this.vues.arene) { if (m.monde.rover) this.vues.arene.sonar = m.monde.rover.distance(); this.vues.arene.dessiner(m.monde, maintenant); }
    if (m.attenteSaisie && this.vues.console && !this.vues.console.surSaisie) {
      this.vues.console.demander((v) => { m.donnerSaisie(v); this.depart = performance.now() - m.t / this.vitesse; });
    }
    const roverBouge = m.monde.rover && (m.monde.rover.vg || m.monde.rover.vd);
    if (m.erreur || (m.termine && !roverBouge && this.mode === "python")) { this.terminer(); return; }
    if (m.termine && this.mode !== "python" && !roverBouge && !(m.monde.drone && m.monde.drone.cible)) { this.terminer(); return; }
    this.raf = requestAnimationFrame(this.boucle);
  }
  arreter() { if (!this.actif) return; this.actif = false; cancelAnimationFrame(this.raf); couperSon(); }
  terminer() {
    const m = this.machine;
    this.actif = false; cancelAnimationFrame(this.raf); couperSon();
    if (this.vues.carte && m) this.vues.carte.afficher(m.monde.grille);
    if (this.vues.arene && m) this.vues.arene.dessiner(m.monde, performance.now());
    this.fin(m && m.erreur ? m.erreur : null);
  }
}
