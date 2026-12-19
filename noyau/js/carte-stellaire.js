// carte-stellaire.js — Menu de départ en pixel art : une planète par module du registre (modules/modules.json).
// Module « actif » : planète en couleurs, cliquable. Autres : planète grisée et verrouillée (« Bientôt »),
// sauf pour le professeur quand un aperçu existe : la planète garde ses couleurs (« En préparation »).
// Le professeur peut ouvrir l'aperçu d'un module en préparation (champ « apercu »).
// Le dessin est fait en basse résolution sur un canvas agrandi sans lissage (vrais gros pixels) ; les noms et les
// liens sont du HTML posé par-dessus (lisibles, accessibles au clavier, jamais coupés).
import { el } from "./outils.js";

// Apparence de chaque planète : palette (clair → sombre), motif, anneau, nom de la planète dans l'univers Auralis
const PLANETES = {
  cmd: { nom: "Galaxie Auralis", palette: ["#bae6fd", "#38bdf8", "#0369a1", "#0c2a4a"], motif: "bandes", anneau: "#fde68a" },
  tableur: { nom: "Station Calcul", palette: ["#bbf7d0", "#4ade80", "#15803d", "#0b3b1f"], motif: "grille" },
  "traitement-texte": { nom: "Planète Plume", palette: ["#f8fafc", "#cbd5e1", "#64748b", "#1e293b"], motif: "lignes" },
  materiel: { nom: "Forge Matérielle", palette: ["#fed7aa", "#fb923c", "#c2410c", "#431407"], motif: "crateres" },
  logiciels: { nom: "Nébuleuse Logicielle", palette: ["#e9d5ff", "#c084fc", "#7e22ce", "#2e1065"], motif: "bandes", anneau: "#f0abfc" },
  clavier: { nom: "Lune Clavier", palette: ["#f1f5f9", "#94a3b8", "#475569", "#0f172a"], motif: "touches" },
  "html-css": { nom: "Planète Web", palette: ["#fef9c3", "#2dd4bf", "#0f766e", "#042f2e"], motif: "continents" },
  blockly: { nom: "Astéroïde Blocs", palette: ["#fce7f3", "#f472b6", "#be185d", "#500724"], motif: "blocs" },
  presentations: { nom: "Planète Diapo", palette: ["#fee2e2", "#f87171", "#b91c1c", "#450a0a"], motif: "bandes" },
  // Galaxie des 4e
  blocs: { nom: "Astéroïde Pixel", palette: ["#fef08a", "#facc15", "#ca8a04", "#422006"], motif: "blocs" },
  "python-editeur": { nom: "Lune Traduction", palette: ["#ccfbf1", "#5eead4", "#0f766e", "#042f2e"], motif: "lignes", anneau: "#fde68a" },
  python: { nom: "Planète Serpent", palette: ["#dbeafe", "#60a5fa", "#1d4ed8", "#172554"], motif: "bandes", anneau: "#facc15" },
  securite: { nom: "Bouclier Quantique", palette: ["#ffe4e6", "#fb7185", "#be123c", "#4c0519"], motif: "grille" },
  // Galaxie des 6e
  reseau: { nom: "Nébuleuse Réseau", palette: ["#e0f2fe", "#38bdf8", "#0369a1", "#082f49"], motif: "lignes", anneau: "#a78bfa" },
  poo: { nom: "Forge des Objets", palette: ["#ede9fe", "#a78bfa", "#6d28d9", "#2e1065"], motif: "blocs" },
  "projet-6e": { nom: "Station Projet", palette: ["#dcfce7", "#4ade80", "#15803d", "#052e16"], motif: "continents" },
};
const GRIS = ["#cbd5e1", "#64748b", "#334155", "#111827"];

// Carte en ARBRE (champ « parent » du registre) : le Clavier au départ, puis deux branches (parcours des 3e) :
// Matériel → Logiciels → CMD → Programmation, et Traitement de texte → Tableur → Présentations → Web.
// Positions en % de la carte, par module ; deux dispositions : large (branches côte à côte) et étroite (deux colonnes).
const DISPO = {
  large: { l: 320, h: 230, rayon: 14, pos: { clavier: [9, 45], materiel: [27, 18], logiciels: [46, 12], cmd: [65, 18], blockly: [85, 12],
    "traitement-texte": [27, 64], tableur: [46, 70], presentations: [65, 64], "html-css": [85, 70] } },
  etroite: { l: 180, h: 380, rayon: 13, pos: { clavier: [50, 5], materiel: [26, 22], logiciels: [26, 41], cmd: [26, 60], blockly: [26, 78],
    "traitement-texte": [74, 22], tableur: [74, 41], presentations: [74, 60], "html-css": [74, 78] } },
};
// Galaxie des 4e : Blocs au départ, puis Python de l'éditeur → Python ; la Sécurité part aussi des Blocs.
const DISPO_4E = {
  large: { l: 320, h: 230, rayon: 16, pos: { blocs: [14, 50], "python-editeur": [46, 28], python: [82, 24], securite: [58, 74] } },
  etroite: { l: 180, h: 380, rayon: 15, pos: { blocs: [50, 9], "python-editeur": [27, 42], python: [27, 80], securite: [73, 58] } },
};
// Galaxie des 6e : le Réseau au départ, puis la programmation orientée objet et le projet.
const DISPO_6E = {
  large: { l: 320, h: 230, rayon: 17, pos: { reseau: [22, 50], poo: [66, 28], "projet-6e": [70, 74] } },
  etroite: { l: 180, h: 380, rayon: 15, pos: { reseau: [50, 12], poo: [27, 62], "projet-6e": [73, 70] } },
};
// Galaxie vide (5e pour l'instant) : un ciel étoilé et un message, sans planète.
const DISPO_VIDE = { large: { l: 320, h: 230, rayon: 16, pos: {} }, etroite: { l: 180, h: 380, rayon: 15, pos: {} } };
const DISPOS = { "4e": DISPO_4E, "6e": DISPO_6E };
const position = (dispo, m, i) => dispo.pos[m.id] || [10 + (i % 5) * 20, 88];

function hasard(graine) { let s = graine >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

function dessinerPlanete(cx, x0, y0, r, palette, motif, graine) {
  const alea = hasard(graine);
  const crateres = Array.from({ length: 4 }, () => [Math.floor((alea() - 0.5) * r * 1.2), Math.floor((alea() - 0.5) * r * 1.2), 1 + Math.floor(alea() * r / 4)]);
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d2 = x * x + y * y;
    if (d2 > r * r) continue;
    // Lumière venant d'en haut à gauche, tramage (dithering) entre les tons pour l'effet 16 bits
    const lumiere = (-(x + y) / (r * 1.6)) + 0.5 - Math.sqrt(d2) / (r * 2.2);
    const trame = ((x + y) & 1) ? 0.08 : -0.08;
    let t = lumiere + trame;
    let i = t > 0.55 ? 0 : t > 0.25 ? 1 : t > -0.05 ? 2 : 3;
    if (motif === "bandes" && ((y + r) % 6 < 2) && i < 3) i++;
    if (motif === "lignes" && ((y + r) % 4 === 0) && Math.abs(x) < r * 0.7 && i < 3) i = Math.min(3, i + 1);
    if (motif === "grille" && ((x + r) % 5 === 0 || (y + r) % 5 === 0) && i < 3) i++;
    if (motif === "touches" && ((x + r) % 5 === 0 || (y + r) % 4 === 0) && i < 2) i++;
    if (motif === "blocs" && (((x + r) >> 2) + ((y + r) >> 2)) % 2 === 0 && i > 0) i--;
    if (motif === "continents" && Math.sin(x * 0.45 + graine) + Math.cos(y * 0.5 - graine) > 0.9 && i > 0) i = 0;
    if (motif === "crateres") crateres.forEach(([a, b, rr]) => { if ((x - a) ** 2 + (y - b) ** 2 <= rr * rr && i < 3) i++; });
    cx.fillStyle = palette[i];
    cx.fillRect(x0 + x, y0 + y, 1, 1);
  }
}

function dessinerAnneau(cx, x0, y0, r, couleur, devant) {
  cx.fillStyle = couleur;
  for (let a = 0; a < Math.PI * 2; a += 0.02) {
    const x = Math.round(Math.cos(a) * r * 1.7), y = Math.round(Math.sin(a) * r * 0.45);
    if ((y > 0) !== devant) continue;
    cx.fillRect(x0 + x, y0 + y, 1, 1);
  }
}

export function carteStellaire(registre, { prof = false, annee = "3e" } = {}) {
  const modules = registre.modules.filter((m) => (m.annee || "3e") === annee).slice(0, 12);
  const dispos = modules.length ? DISPOS[annee] || DISPO : DISPO_VIDE;
  const conteneur = el("div", { className: "carte-stellaire", id: "carteStellaire" });
  const canvas = el("canvas", { className: "carte-stellaire-fond", "aria-hidden": "true" });
  const calque = el("div", { className: "carte-stellaire-calque" });
  conteneur.append(canvas, calque);
  if (!modules.length) conteneur.append(el("p", { className: "galaxie-vide" }, "🛠️ Galaxie en construction : ses planètes arrivent bientôt."));
  let dispo = null, minuteur = null, etoiles = [], image = null;
  const enCouleurs = (m) => m.etat === "actif" || (prof && !!m.apercu);

  function construire() {
    const nouvelle = conteneur.clientWidth && conteneur.clientWidth < 620 ? dispos.etroite : dispos.large;
    if (nouvelle === dispo && image) return;
    dispo = nouvelle;
    canvas.width = dispo.l; canvas.height = dispo.h;
    conteneur.style.aspectRatio = `${dispo.l} / ${dispo.h}`;
    const cx = canvas.getContext("2d");
    // Fond : dégradé tramé, nébuleuses
    for (let y = 0; y < dispo.h; y++) for (let x = 0; x < dispo.l; x++) {
      const t = y / dispo.h + (((x + y) & 1) ? 0.02 : -0.02);
      cx.fillStyle = t < 0.33 ? "#070b1d" : t < 0.66 ? "#0a1028" : "#0d1333";
      cx.fillRect(x, y, 1, 1);
    }
    const alea = hasard(42);
    [["#2e1065", 0.25, 0.3], ["#0c4a6e", 0.75, 0.6], ["#3b0764", 0.5, 0.85]].forEach(([c, fx, fy]) => {
      const nx = fx * dispo.l, ny = fy * dispo.h, rx = dispo.l * 0.22, ry = dispo.h * 0.16;
      cx.fillStyle = c;
      for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
        const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
        if (d < 1 && alea() > d * 1.1 && ((x + y) & 1)) cx.fillRect(Math.round(nx + x), Math.round(ny + y), 1, 1);
      }
    });
    // Chemins pointillés : de chaque planète vers celle qui la précède dans sa branche (champ parent ; sinon ordre du registre)
    const centres = modules.map((m, i) => { const p = position(dispo, m, i); return [Math.round(p[0] / 100 * dispo.l), Math.round(p[1] / 100 * dispo.h)]; });
    modules.forEach((m, i) => {
      const j = m.parent ? modules.findIndex((x) => x.id === m.parent) : (registre.modules.some((x) => x.parent) ? -1 : i - 1);
      if (j < 0) return;
      const [ax, ay] = centres[j], [bx, by] = centres[i];
      const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) || 1;
      const relie = enCouleurs(modules[j]) && enCouleurs(m);
      cx.fillStyle = relie ? "#7dd3fc" : "#334155";
      for (let k = 0; k <= n; k += 3) cx.fillRect(Math.round(ax + (bx - ax) * k / n), Math.round(ay + (by - ay) * k / n), 1, 1);
    });
    // Planètes
    modules.forEach((m, i) => {
      const p = PLANETES[m.id] || { palette: GRIS, motif: "crateres" };
      const actif = enCouleurs(m);
      const [x, y] = centres[i];
      const r = Math.round(dispo.rayon * (m.id === "blockly" ? 0.75 : m.id === "clavier" ? 1.1 : 1));
      if (p.anneau) dessinerAnneau(cx, x, y, r, actif ? p.anneau : "#475569", false);
      dessinerPlanete(cx, x, y, r, actif ? p.palette : GRIS, p.motif, i * 7 + 3);
      if (p.anneau) dessinerAnneau(cx, x, y, r, actif ? p.anneau : "#475569", true);
    });
    image = cx.getImageData(0, 0, dispo.l, dispo.h);
    etoiles = Array.from({ length: Math.round(dispo.l * dispo.h / 260) }, () => [Math.floor(alea() * dispo.l), Math.floor(alea() * dispo.h), alea()]);

    // Calque HTML : un lien (ou une étiquette) par planète
    calque.innerHTML = "";
    modules.forEach((m, i) => {
      const p = PLANETES[m.id] || { nom: m.titre };
      const actif = m.etat === "actif";
      const href = actif ? m.entree : (prof && m.apercu ? m.apercu : null);
      const etiquette = [
        el("span", { className: "planete-nom" }, m.titre),
        el("span", { className: "planete-sous" }, actif ? p.nom : (href ? "En préparation (aperçu prof)" : "🔒 Bientôt")),
      ];
      const props = {
        className: "planete" + (actif ? " planete-active" : " planete-verrouillee" + (href ? " planete-apercu" : "")),
        style: `left:${position(dispo, m, i)[0]}%;top:${position(dispo, m, i)[1]}%;--rayon:${(dispo.rayon * 2 / dispo.l) * 100}%`,
        dataset: { module: m.id },
      };
      calque.append(href ? el("a", { ...props, href }, ...etiquette) : el("div", { ...props, "aria-disabled": "true" }, ...etiquette));
    });
  }

  // Étoiles qui scintillent (8 images/s, peu coûteux)
  function animer() {
    if (!image) return;
    const cx = canvas.getContext("2d");
    cx.putImageData(image, 0, 0);
    const t = Date.now() / 600;
    etoiles.forEach(([x, y, phase]) => {
      const v = Math.sin(t + phase * 12);
      if (v < -0.3) return;
      cx.fillStyle = v > 0.7 ? "#ffffff" : v > 0.2 ? "#bae6fd" : "#475569";
      cx.fillRect(x, y, 1, 1);
    });
  }

  const reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const surRedim = () => { construire(); animer(); };
  return {
    noeud: conteneur,
    demarrer() {
      construire(); animer();
      window.addEventListener("resize", surRedim);
      if (!reduit) minuteur = setInterval(animer, 125);
    },
    arreter() { if (minuteur) clearInterval(minuteur); minuteur = null; window.removeEventListener("resize", surRedim); },
  };
}
