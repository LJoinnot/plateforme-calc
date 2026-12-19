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
// Capteurs réglables à la main (curseurs) : identifiant, clé dans le monde du moteur, bornes et affichage
const CAPTEURS = [
  { id: "lumiere", cle: "lumiere", nom: "Lumière", icone: "☀️", min: 0, max: 255, defaut: 128, texte: (v) => String(v) },
  { id: "temperature", cle: "temperature", nom: "Température", icone: "🌡️", min: -10, max: 50, defaut: 21, texte: (v) => v + " °C" },
  { id: "boussole", cle: "boussole", nom: "Boussole", icone: "🧭", min: 0, max: 359, defaut: 0, texte: (v) => v + "° " + ["N", "NE", "E", "SE", "S", "SO", "O", "NO"][Math.round(v / 45) % 8] },
  { id: "inclinaison", cle: "accX", nom: "Inclinaison", icone: "↔️", min: -1000, max: 1000, pas: 50, defaut: 0, texte: (v) => (v < 0 ? "◀ " : v > 0 ? "▶ " : "") + v + " mg" },
  { id: "son", cle: "son", nom: "Bruit", icone: "🎤", min: 0, max: 255, defaut: 30, texte: (v) => String(v) },
];
const GESTES = [["incliner à gauche", "TILT_LEFT"], ["incliner à droite", "TILT_RIGHT"], ["logo vers le haut", "LOGO_UP"], ["logo vers le bas", "LOGO_DOWN"], ["écran vers le haut", "SCREEN_UP"], ["écran vers le bas", "SCREEN_DOWN"], ["chute libre", "FREE_FALL"]];
/** Capteurs dont un programme a besoin, d'après son code (Python de l'éditeur). */
export function capteursDuCode(code) {
  const c = String(code || ""), l = [];
  if (/light_level/.test(c)) l.push("lumiere");
  if (/temperature\s*\(/.test(c)) l.push("temperature");
  if (/compass_heading/.test(c)) l.push("boussole");
  if (/acceleration\s*\(/.test(c)) l.push("inclinaison");
  if (/sound_level/.test(c)) l.push("son");
  return l;
}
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
    const secouer = () => { this.svg.classList.add("secoue"); setTimeout(() => this.svg.classList.remove("secoue"), 400); };
    this.boutonSecouer = el("button", { type: "button", className: "bouton secondaire petit", onclick: () => { secouer(); this.onEvenement({ geste: "secouer", duree: 300 }); } }, "🫨 Secouer");
    // Autres gestes de l'accéléromètre (incliner, retourner…) : les mêmes que dans l'éditeur de la classe
    this.gestes = el("select", { className: "sim-gestes", "aria-label": "Faire un autre geste avec la carte" }, el("option", { value: "" }, "Autre geste…"),
      ...GESTES.map(([nom, valeur]) => el("option", { value: valeur }, nom)));
    this.gestes.addEventListener("change", () => { const g = this.gestes.value; this.gestes.value = ""; if (!g) return; this.svg.classList.add("penche-" + (g === "TILT_LEFT" ? "gauche" : g === "TILT_RIGHT" ? "droite" : "autre")); setTimeout(() => this.svg.classList.remove("penche-gauche", "penche-droite", "penche-autre"), 500); this.onEvenement({ geste: g, duree: 300 }); });
    // Capteurs : un curseur par grandeur ; seuls ceux utiles à l'activité (ou au programme) sont montrés
    this.curseurs = {};
    const zone = el("div", { className: "sim-capteurs" });
    CAPTEURS.forEach((c) => {
      const champ = el("input", { type: "range", min: String(c.min), max: String(c.max), step: String(c.pas || 1), value: String(c.defaut), "aria-label": c.nom });
      const sortie = el("output", {}, c.texte(c.defaut));
      const ligne = el("label", { hidden: true, dataset: { capteur: c.id } }, el("span", {}, c.icone + " " + c.nom), champ, sortie);
      champ.addEventListener("input", () => { sortie.textContent = c.texte(Number(champ.value)); this.onEvenement({ capteurs: { [c.cle]: Number(champ.value) } }); });
      this.curseurs[c.id] = { c, champ, sortie, ligne };
      zone.append(ligne);
    });
    this.zoneCapteurs = zone;
    this.noeud = el("div", { className: "sim-carte" }, this.svg,
      el("div", { className: "sim-cote" }, el("div", { className: "sim-commandes" }, this.boutonAB, this.boutonSecouer, this.gestes), zone));
    hote.append(this.noeud);
    this.montrerCapteurs(capteurs === true ? ["lumiere", "temperature"] : capteurs || []);
  }
  /** Affiche les curseurs de la liste (identifiants : lumiere, temperature, boussole, inclinaison, son). */
  montrerCapteurs(liste) {
    const voulus = new Set(liste || []);
    let n = 0;
    for (const id of Object.keys(this.curseurs)) { const v = voulus.has(id); this.curseurs[id].ligne.hidden = !v; if (v) n++; }
    this.zoneCapteurs.hidden = n === 0;
  }
  capteursDe(monde) { // garde les curseurs en accord avec le monde (scénario de départ)
    for (const { c, champ, sortie } of Object.values(this.curseurs)) {
      const v = monde.capteurs[c.cle];
      if (v === undefined) continue;
      champ.value = String(v); sortie.textContent = c.texte(Number(v));
    }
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
const secondes = (ms) => (ms / 1000).toFixed(1).replace(".", ",") + " s";
export class Arene {
  constructor(hote, monde) {
    this.canvas = el("canvas", { className: "sim-arene", role: "img" });
    // Télémétrie : les mesures du robot en direct (comme sur un vrai poste de pilotage)
    this.tele = el("div", { className: "sim-tele", "aria-live": "off" });
    this.cases = {};
    this.noeud = el("div", { className: "sim-arene-hote" }, this.canvas, this.tele);
    hote.append(this.noeud);
    this.reconfigurer(monde);
  }
  mesure(id, titre, texte, classe = "") {
    let c = this.cases[id];
    if (!c) { c = this.cases[id] = { noeud: el("span", { className: "tele-case" }, el("small", {}, titre), el("b", {})), texte: null, classe: "" }; this.tele.append(c.noeud); }
    if (c.texte !== texte) { c.texte = texte; c.noeud.lastChild.textContent = texte; }
    if (c.classe !== classe) { c.classe = classe; c.noeud.className = "tele-case " + classe; }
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
    this.tele.replaceChildren(); this.cases = {};
  }
  /** monde : état du moteur ; t : horloge d'animation ; infos : { temps (ms virtuelles), fini (ms) } pour le chrono. */
  dessiner(monde, t, infos = {}) {
    const c = this.canvas.getContext("2d"), k = this.echelle;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (this.config.arene) this.dessinerRover(c, k, monde && monde.rover, monde, infos);
    else if (this.config.espace) this.dessinerDrone(c, k, monde && monde.drone, t, infos);
  }
  chrono(infos) {
    if (infos.fini !== undefined && infos.fini !== null) this.mesure("chrono", "Mission", "🏁 " + secondes(infos.fini), "tele-ok");
    else this.mesure("chrono", "Chrono", "⏱ " + secondes(infos.temps || 0));
  }
  dessinerRover(c, k, r, monde, infos) {
    const a = this.config.arene, u = this.canvas.width / 480;
    c.fillStyle = "#d9dee8"; c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    // quadrillage de 10 cm (trait plus marqué tous les 50 cm)
    for (let x = 0; x <= this.l; x += 10) { c.strokeStyle = x % 50 ? "rgba(30,41,59,.10)" : "rgba(30,41,59,.22)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x * k, 0); c.lineTo(x * k, this.h * k); c.stroke(); }
    for (let y = 0; y <= this.h; y += 10) { c.strokeStyle = y % 50 ? "rgba(30,41,59,.10)" : "rgba(30,41,59,.22)"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y * k); c.lineTo(this.l * k, y * k); c.stroke(); }
    // échelle : 50 cm
    c.fillStyle = "#475569"; c.fillRect(6 * k, (this.h - 5) * k, 50 * k, 1.2 * k); c.font = `${Math.round(10 * u)}px system-ui, sans-serif`; c.textAlign = "left"; c.fillText("50 cm", 6 * k, (this.h - 7) * k);
    if (a.piste && a.piste.length > 1) {
      c.strokeStyle = "#0b0f19"; c.lineWidth = (a.largeurPiste || 2.5) * k; c.lineJoin = "round"; c.lineCap = "round";
      c.beginPath(); a.piste.forEach(([x, y], i) => (i ? c.lineTo(x * k, y * k) : c.moveTo(x * k, y * k))); c.stroke();
    }
    (a.zones || []).forEach((z) => {
      const atteinte = r && r.zones[z.id] !== undefined;
      c.setLineDash([6, 5]); c.strokeStyle = atteinte ? "#16a34a" : "#0ea5e9"; c.lineWidth = 3;
      c.beginPath(); c.arc(z.x * k, z.y * k, (z.r || 10) * k, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      c.fillStyle = atteinte ? "rgba(22,163,74,.25)" : "rgba(14,165,233,.12)"; c.fill();
      c.fillStyle = "#0f172a"; c.font = `${Math.round(11 * u)}px system-ui, sans-serif`; c.textAlign = "center";
      c.fillText((atteinte ? "✔ " : "🏁 ") + (z.nom || z.id), z.x * k, (z.y - (z.r || 10) - 2) * k);
    });
    (a.murs || []).forEach((m) => {
      c.fillStyle = "#7c2d12"; c.fillRect(m.x * k, m.y * k, m.l * k, m.h * k);
      c.fillStyle = "#c2410c"; c.fillRect(m.x * k + 3, m.y * k + 3, m.l * k - 6, m.h * k - 6);
      // briques
      c.strokeStyle = "rgba(124,45,18,.55)"; c.lineWidth = 1;
      for (let y = m.y + 5; y < m.y + m.h; y += 5) { c.beginPath(); c.moveTo(m.x * k + 3, y * k); c.lineTo((m.x + m.l) * k - 3, y * k); c.stroke(); }
    });
    if (!r) return;
    if (r.trace.length > 1) { c.strokeStyle = "rgba(245,158,11,.55)"; c.lineWidth = 2; c.setLineDash([4, 4]); c.beginPath(); r.trace.forEach((p, i) => (i ? c.lineTo(p[1] * k, p[2] * k) : c.moveTo(p[1] * k, p[2] * k))); c.lineTo(r.x * k, r.y * k); c.stroke(); c.setLineDash([]); }
    const distance = this.sonar || 0, enMarche = infos.enMarche;
    c.save();
    c.translate(r.x * k, r.y * k); c.rotate(r.cap * Math.PI / 180);
    // faisceau du capteur à ultrasons (pendant l'exécution)
    if (enMarche && distance) { const d = Math.min(255, distance); c.fillStyle = "rgba(56,189,248,.16)"; c.beginPath(); c.moveTo(7 * k, 0); c.lineTo((7 + d) * k, -d * 0.12 * k); c.lineTo((7 + d) * k, d * 0.12 * k); c.closePath(); c.fill(); }
    // roues (avec crampons), châssis, capteur à ultrasons (les deux « yeux »), phares, carte avec ses 25 LED
    const roue = (y) => { c.fillStyle = "#0f172a"; c.beginPath(); c.roundRect(-5.5 * k, y * k, 9 * k, 3 * k, 1.2 * k); c.fill(); c.strokeStyle = "#475569"; c.lineWidth = 1; for (let x = -4.5; x < 3.5; x += 1.5) { c.beginPath(); c.moveTo(x * k, y * k); c.lineTo(x * k, (y + 3) * k); c.stroke(); } };
    roue(-8.2); roue(5.2);
    c.fillStyle = r.enCollision ? "#ef4444" : "#f59e0b"; c.beginPath(); c.roundRect(-7 * k, -5.5 * k, 14 * k, 11 * k, 3 * k); c.fill();
    c.strokeStyle = "#92400e"; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = "#1e293b"; c.beginPath(); c.roundRect(4.2 * k, -3.6 * k, 2.6 * k, 7.2 * k, 1 * k); c.fill();
    c.fillStyle = "#cbd5e1"; c.beginPath(); c.arc(5.5 * k, -1.8 * k, 1.25 * k, 0, 7); c.arc(5.5 * k, 1.8 * k, 1.25 * k, 0, 7); c.fill();
    c.fillStyle = "#0f172a"; c.beginPath(); c.arc(5.5 * k, -1.8 * k, 0.55 * k, 0, 7); c.arc(5.5 * k, 1.8 * k, 0.55 * k, 0, 7); c.fill();
    const phare = { rouge: "#ef4444", vert: "#22c55e", bleu: "#3b82f6", blanc: "#f8fafc", jaune: "#fde047", violet: "#a855f7" }[r.phares];
    if (phare) { c.shadowColor = phare; c.shadowBlur = 10 * k / 2.4; }
    c.fillStyle = phare || "#78716c";
    c.beginPath(); c.arc(6.3 * k, -4.6 * k, 0.9 * k, 0, 7); c.arc(6.3 * k, 4.6 * k, 0.9 * k, 0, 7); c.fill();
    c.shadowBlur = 0;
    c.fillStyle = "#111827"; c.beginPath(); c.roundRect(-5.6 * k, -3.6 * k, 8 * k, 7.2 * k, 1 * k); c.fill();
    const g = monde && monde.grille;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
      const v = g ? g[y][x] : 0;
      c.fillStyle = v > 0 ? "#ff4a4a" : "#3a1212";
      // la carte est montée « debout » à l'arrière : son écran se lit depuis l'arrière du rover
      c.fillRect((-4.6 + (4 - y) * 1.3) * k, (-2.9 + x * 1.3) * k, 0.8 * k, 0.8 * k);
    }
    c.restore();
    const lg = r.capteurLigne(-1), ld = r.capteurLigne(1);
    this.mesure("distance", "Obstacle", distance >= 255 ? "> 2,5 m" : distance + " cm", distance < 15 ? "tele-alerte" : "");
    if (a.piste) this.mesure("ligne", "Ligne G · D", (lg ? "⬛" : "⬜") + " " + (ld ? "⬛" : "⬜"));
    this.mesure("moteurs", "Moteurs G · D", Math.round(r.vg) + " % · " + Math.round(r.vd) + " %");
    const vitesse = Math.round(Math.abs((r.rg || 0) + (r.rd || 0)) / 2);
    this.mesure("vitesse", "Vitesse", vitesse + " cm/s");
    this.mesure("chocs", "Chocs", String(r.collisions), r.collisions ? "tele-alerte" : "");
    this.chrono(infos);
  }
  dessinerDrone(c, k, d, t, infos) {
    const e = this.config.espace, u = this.canvas.width / 480;
    const g = c.createLinearGradient(0, 0, 0, this.canvas.height); g.addColorStop(0, "#0b1530"); g.addColorStop(1, "#13284d");
    c.fillStyle = g; c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.fillStyle = "rgba(255,255,255,.55)"; this.etoiles.forEach(([x, y, s]) => c.fillRect(x * k, y * k, s, s));
    // quadrillage de 50 cm et échelle
    c.strokeStyle = "rgba(148,163,184,.14)"; c.lineWidth = 1;
    for (let x = 0; x <= this.l; x += 50) { c.beginPath(); c.moveTo(x * k, 0); c.lineTo(x * k, this.h * k); c.stroke(); }
    for (let y = 0; y <= this.h; y += 50) { c.beginPath(); c.moveTo(0, y * k); c.lineTo(this.l * k, y * k); c.stroke(); }
    c.fillStyle = "#94a3b8"; c.fillRect(8 * k, (this.h - 8) * k, 50 * k, 1.5 * k); c.font = `${Math.round(10 * u)}px system-ui, sans-serif`; c.textAlign = "left"; c.fillText("50 cm", 8 * k, (this.h - 12) * k);
    if (e.piste) { c.strokeStyle = "#fbbf24"; c.lineWidth = 3; c.beginPath(); c.arc(e.piste.x * k, e.piste.y * k, (e.piste.r || 25) * k, 0, 7); c.stroke(); c.fillStyle = "#fbbf24"; c.font = `bold ${Math.round(20 * u)}px system-ui`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("H", e.piste.x * k, e.piste.y * k); c.textBaseline = "alphabetic"; }
    (e.obstacles || []).forEach((o) => { c.fillStyle = "#475569"; c.fillRect(o.x * k, o.y * k, o.l * k, o.h * k); c.strokeStyle = "#94a3b8"; c.lineWidth = 2; c.strokeRect(o.x * k, o.y * k, o.l * k, o.h * k); c.fillStyle = "#e2e8f0"; c.font = `${Math.round(11 * u)}px system-ui`; c.textAlign = "center"; c.fillText("☄ " + (o.z || 300) + " cm", (o.x + o.l / 2) * k, (o.y + o.h / 2) * k); });
    (e.balises || []).forEach((b) => {
      const ok = d && d.balises[b.id] !== undefined;
      c.strokeStyle = ok ? "#22c55e" : "#38bdf8"; c.lineWidth = 3; c.beginPath(); c.arc(b.x * k, b.y * k, (b.r || 20) * k, 0, 7); c.stroke();
      c.fillStyle = ok ? "#bbf7d0" : "#e0f2fe"; c.font = `${Math.round(11 * u)}px system-ui`; c.textAlign = "center";
      c.fillText((ok ? "✔ " : "◎ ") + (b.nom || b.id) + " · " + b.z + " cm", b.x * k, (b.y - (b.r || 20) - 3) * k);
    });
    // jauge d'altitude à droite
    const plafond = e.plafond || 250, H = this.canvas.height, x0 = this.canvas.width - 22;
    c.fillStyle = "rgba(15,23,42,.7)"; c.fillRect(x0 - 4, 6, 22, H - 12);
    (e.balises || []).forEach((b) => { const y = H - 8 - (H - 16) * b.z / plafond; c.fillStyle = "#38bdf8"; c.fillRect(x0 - 4, y - 1, 22, 3); });
    if (!d) return;
    const yAlt = H - 8 - (H - 16) * Math.min(plafond, d.z) / plafond;
    c.fillStyle = d.crash ? "#ef4444" : "#fbbf24"; c.beginPath(); c.moveTo(x0 - 6, yAlt); c.lineTo(x0 + 4, yAlt - 5); c.lineTo(x0 + 4, yAlt + 5); c.fill();
    // trajectoire
    if (d.trace.length > 1) { c.strokeStyle = "rgba(125,211,252,.45)"; c.lineWidth = 2; c.setLineDash([4, 5]); c.beginPath(); d.trace.forEach((p, i) => (i ? c.lineTo(p[1] * k, p[2] * k) : c.moveTo(p[1] * k, p[2] * k))); c.lineTo(d.x * k, d.y * k); c.stroke(); c.setLineDash([]); }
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
    this.mesure("etat", "Drone", d.crash ? "💥 " + d.crash : d.enVol ? "en vol" : d.arme ? "armé, au sol" : "au sol", d.crash ? "tele-alerte" : "");
    this.mesure("altitude", "Altitude", Math.round(d.z) + " cm");
    this.mesure("batterie", "Batterie", Math.round(d.batterie) + " %", d.batterie < 20 ? "tele-alerte" : "");
    this.chrono(infos);
  }
}

// ============================================================================================ Radio (une « autre carte » simulée)
/** Panneau radio : ce que la carte envoie, et de quoi lui envoyer un nombre ou un texte comme le ferait une autre carte. */
export class PanneauRadio {
  constructor(hote, { onEvenement = () => {} } = {}) {
    this.onEvenement = onEvenement;
    this.groupe = el("b", {}, "0");
    this.journal = el("ol", { className: "radio-journal", "aria-live": "polite" });
    this.champ = el("input", { type: "text", className: "radio-champ", maxlength: "18", "aria-label": "Message de l'autre carte (un nombre ou un texte)", placeholder: "1 ou GO", autocomplete: "off", spellcheck: false });
    const form = el("form", { className: "radio-envoi" }, el("span", {}, "L'autre carte envoie"), this.champ, el("button", { type: "submit", className: "bouton secondaire petit" }, "📡 Envoyer"));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const brut = this.champ.value.trim();
      if (!brut) return;
      const n = Number(brut.replace(",", "."));
      const valeur = brut !== "" && !Number.isNaN(n) ? n : brut;
      this.recevoir(valeur);
    });
    this.noeud = el("div", { className: "sim-radio", hidden: true }, el("div", { className: "radio-titre" }, el("span", {}, "📡 Radio"), el("small", {}, "groupe ", this.groupe)), this.journal, form);
    this.vus = 0;
    hote.append(this.noeud);
  }
  montrer(oui) { this.noeud.hidden = !oui; }
  /** Une autre carte (du même groupe) envoie un nombre ou un texte à la carte simulée. */
  recevoir(valeur) {
    this.ligne("⬇ reçu : " + (typeof valeur === "number" ? valeur : "« " + valeur + " »"), "radio-recu");
    this.onEvenement({ radio: valeur });
  }
  vider() { this.journal.replaceChildren(); this.vus = 0; this.groupe.textContent = "0"; }
  ligne(texte, classe) { this.journal.append(el("li", { className: classe }, texte)); while (this.journal.children.length > 5) this.journal.firstChild.remove(); }
  maj(monde) {
    if (this.noeud.hidden || !monde) return;
    const g = String(monde.radioGroupe);
    if (this.groupe.textContent !== g) this.groupe.textContent = g;
    for (; this.vus < monde.radioEnvois.length; this.vus++) { const v = monde.radioEnvois[this.vus].valeur; this.ligne("⬆ envoyé : " + (typeof v === "number" ? v : "« " + v + " »"), "radio-envoye"); }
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
  constructor(code, { mode = "makecode", monde = {}, vues = {}, fin = () => {}, mission = () => {}, vitesse = 1 } = {}) {
    const A = window.AstroPython;
    this.A = A; this.mission = mission; this.tempsMission = null;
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
    this.dessinerArene(maintenant, true);
    if (this.vues.radio) this.vues.radio.maj(m.monde);
    if (m.attenteSaisie && this.vues.console && !this.vues.console.surSaisie) {
      this.vues.console.demander((v) => { m.donnerSaisie(v); this.depart = performance.now() - m.t / this.vitesse; });
    }
    const rv = m.monde.rover;
    const roverBouge = rv && (rv.vg || rv.vd || Math.abs(rv.rg) > 0.5 || Math.abs(rv.rd) > 0.5); // il roule encore pendant son freinage
    if (m.erreur || (m.termine && !roverBouge && this.mode === "python")) { this.terminer(); return; }
    if (m.termine && this.mode !== "python" && !roverBouge && !(m.monde.drone && m.monde.drone.cible)) { this.terminer(); return; }
    this.raf = requestAnimationFrame(this.boucle);
  }
  arreter() { if (!this.actif) return; this.actif = false; cancelAnimationFrame(this.raf); couperSon(); }
  terminer() {
    const m = this.machine;
    this.actif = false; cancelAnimationFrame(this.raf); couperSon();
    if (this.vues.carte && m) this.vues.carte.afficher(m.monde.grille);
    if (m) this.dessinerArene(performance.now(), false);
    if (this.vues.radio && m) this.vues.radio.maj(m.monde);
    this.fin(m && m.erreur ? m.erreur : null);
  }
  dessinerArene(maintenant, enMarche) {
    const m = this.machine, arene = this.vues.arene;
    if (!arene || !m) return;
    if (m.monde.rover) arene.sonar = m.monde.rover.distance();
    if (this.tempsMission === null) {
      const t = this.A.tempsMission(m);
      if (t !== null) { this.tempsMission = t; this.mission(t); }
    }
    arene.dessiner(m.monde, maintenant, { temps: m.t, fini: this.tempsMission, enMarche });
  }
}
