#!/usr/bin/env node
// generer-iso-materiel.js — Dessine en isométrique les schémas du module « Le matériel » :
//   boitier-iso.svg  : tour ouverte, chaque composant à sa vraie place (démo de montage, leçon mat-03-l1) ;
//   arriere-iso.svg  : arrière de la tour, les câbles des périphériques se branchent dans les bonnes prises (mat-04-l1).
// Usage : node tools/medias/generer-iso-materiel.js   (écrit dans modules/materiel/contenu/medias/)
"use strict";
const fs = require("fs");
const path = require("path");
const { projeteur, teintes } = require("./iso");

const SORTIE = path.join(__dirname, "../../modules/materiel/contenu/medias");
const r1 = (v) => Math.round(v * 10) / 10;
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** Groupe de pièce : apparaît en glissant (classe iso-piece) depuis la direction (dx, dy). */
function piece(id, contenu, { cache = true, dx = -46, dy = 27, classe = "" } = {}) {
  const attrs = [`id="${id}"`, `class="iso-piece${classe ? " " + classe : ""}"`];
  if (cache) attrs.push("data-demo-cache=\"\"");
  attrs.push(`style="--dx:${dx}px;--dy:${dy}px"`);
  return `<g ${attrs.join(" ")}>${contenu}</g>`;
}

/** Étiquettes à droite, reliées à leur point d'ancrage ; réparties sans chevauchement. */
function etiquettes(liste, { x = 600, haut = 40, bas = 570, taille = 15 } = {}) {
  const tri = liste.slice().sort((a, b) => a.ancre[1] - b.ancre[1]);
  const pas = (bas - haut) / Math.max(1, tri.length - 1);
  return tri.map((e, i) => {
    const y = r1(haut + i * pas);
    const [ax, ay] = e.ancre.map(r1);
    return piece(e.id, `<polyline points="${ax},${ay} ${r1(x - 30)},${y} ${x - 6},${y}" fill="none" stroke="#e2e8f0" stroke-width="1.4" stroke-dasharray="4 3"/>` +
      `<circle cx="${ax}" cy="${ay}" r="3.5" fill="#facc15" stroke="#0b1324"/>` +
      `<text x="${x}" y="${y + 5}" font-size="${taille}" font-weight="700" fill="#f8fafc">${esc(e.texte)}</text>`, { dx: 30, dy: 0, classe: "iso-etiquette" });
  });
}

// ===================================================================================== 1. La tour ouverte
function tour() {
  const P = projeteur(150, 372, 1.5);
  const { boite, rectX, rectY, rectZ, cercleX, cercleZ, ligne, p } = P;
  const out = [];
  const L = 200, W = 95, H = 230; // profondeur (avant en X = 200), largeur (côté ouvert en Y = 95), hauteur
  const pt = (x, y, z) => p(x, y, z);

  // Parois du fond : arrière, plateau de carte mère, plancher.
  out.push(`<g id="b-carcasse">`,
    rectX(0, 0, W, 0, H, `fill="#1e293b" stroke="#475569" stroke-width="1.5"`),
    rectY(0, 0, L, 0, H, `fill="#273449" stroke="#475569" stroke-width="1.5"`),
    rectZ(0, 0, L, 0, W, `fill="#172033" stroke="#475569" stroke-width="1.5"`),
    // Ouvertures de l'arrière (fentes PCI) dessinées sur le plateau en filigrane
    `</g>`);

  const vert = teintes("#15803d", "#052e16");
  // Carte mère et ses pistes
  let cm = boite(10, 160, 0, 3, 75, 215, vert);
  const pistes = [[[20, 3, 100], [55, 3, 100], [55, 3, 140]], [[120, 3, 90], [150, 3, 90], [150, 3, 200]], [[30, 3, 205], [100, 3, 205]], [[112, 3, 120], [112, 3, 85]], [[25, 3, 150], [60, 3, 150]]];
  cm += pistes.map((q) => ligne(q, `stroke="#4ade80" stroke-width="1.3" opacity=".6"`)).join("");
  cm += boite(125, 150, 3, 5, 82, 96, teintes("#334155")); // puce du chipset
  cm += boite(70, 100, 3, 4, 160, 190, teintes("#94a3b8")); // socket du processeur
  // Emplacements PCIe et mémoire (fentes)
  cm += boite(12, 150, 3, 5, 121, 124, teintes("#0f172a"));
  cm += boite(117, 122, 3, 5, 126, 204, teintes("#0f172a")) + boite(124, 129, 3, 5, 126, 204, teintes("#0f172a"));
  out.push(piece("b-cartemere", cm));

  out.push(piece("b-ssd", boite(60, 105, 3, 6, 128, 138, teintes("#1e3a8a")) + rectY(6, 66, 98, 130, 136, `fill="#e2e8f0" opacity=".85"`)));
  // Bloc des prises arrière (vu de l'intérieur)
  out.push(piece("b-ports", boite(2, 18, 3, 26, 165, 212, teintes("#475569")) +
    [170, 182, 194, 204].map((z) => rectY(26, 4, 16, z, z + 5, `fill="#0f172a"`)).join("")));

  // Alimentation (en bas à l'arrière) et son câblage
  const gris = teintes("#3f3f46", "#18181b");
  out.push(piece("b-alim", boite(4, 78, 6, 92, 3, 56, gris) + cercleZ(56, 40, 49, 18, `fill="#18181b" stroke="#71717a"`) +
    cercleZ(56, 40, 49, 11, `fill="none" stroke="#71717a"`) + rectY(92, 14, 40, 20, 40, `fill="#e4e4e7" opacity=".85"`), { dy: 40, dx: -30 }));

  // Disque dur (baie en bas à l'avant)
  out.push(piece("b-hdd", boite(140, 188, 20, 80, 6, 30, teintes("#9ca3af", "#374151")) +
    rectZ(30, 148, 178, 30, 66, `fill="#e5e7eb" stroke="#6b7280"`) + cercleZ(30, 165, 48, 7, `fill="none" stroke="#6b7280"`), { dx: -40, dy: 30 }));

  // Carte graphique (dédiée), branchée dans la longue fente
  const gpu = teintes("#27272a", "#09090b");
  out.push(piece("b-gpu", boite(10, 176, 3, 50, 94, 122, gpu) +
    ligne([[14, 50, 116], [172, 50, 116]], `stroke="#ef4444" stroke-width="2"`) +
    [40, 90, 140].map((x) => cercleZ(94.5, x, 26, 0.1, "")).join("") +
    [30, 60, 90, 120, 150].map((x) => ligne([[x, 50, 98], [x + 14, 50, 98]], `stroke="#52525b" stroke-width="2"`)).join("") +
    boite(148, 162, 22, 34, 122, 127, teintes("#0f172a"))));

  // Ventilateur arrière
  const vent = teintes("#1f2937", "#0f172a");
  const helice = (x, cy, cz, r) => cercleX(x, cy, cz, r, `fill="#0b1324" stroke="#64748b" stroke-width="1.5"`) +
    cercleX(x + 0.1, cy, cz, r * 0.62, `fill="none" stroke="#475569" stroke-width="1.2"`) + cercleX(x + 0.2, cy, cz, r * 0.22, `fill="#94a3b8"`);
  out.push(piece("b-ventilateur-arriere", boite(2, 10, 30, 88, 150, 210, vent) + helice(10, 59, 180, 25), { classe: "b-ventilateur" }));

  // Processeur : on le voit d'abord seul, puis son ventirad
  out.push(piece("b-processeur", boite(74, 96, 4, 7, 164, 186, teintes("#cbd5e1", "#475569")) +
    `<g id="b-ventirad">` + boite(72, 98, 7, 12, 162, 188, teintes("#b45309")) + boite(62, 108, 12, 55, 152, 198, teintes("#94a3b8", "#334155")) +
    [12, 20, 28, 36, 44].map((y) => ligne([[62, y + 5, 198], [108, y + 5, 198]], `stroke="#475569" stroke-width="1.2"`)).join("") +
    helice(108, 33.5, 175, 19) + `</g>`));

  // Barrettes de mémoire vive
  const ram = teintes("#1d4ed8", "#172554");
  out.push(piece("b-ram", boite(118, 121, 3, 30, 128, 202, ram) + boite(125, 128, 3, 30, 128, 202, ram) +
    rectY(30, 118, 121, 196, 202, `fill="#facc15"`) + rectY(30, 125, 128, 196, 202, `fill="#facc15"`), { dx: -40, dy: 23 }));

  // Câbles d'alimentation : 24 broches vers la carte mère, PCIe vers la carte graphique, SATA vers le disque
  const cable = (q, c) => ligne(q, `stroke="#0f172a" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round"`) + ligne(q, `stroke="${c}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" class="s-contour"`);
  out.push(piece("b-cables",
    cable([[60, 70, 56], [184, 70, 60], [184, 12, 150], [161, 4, 150]], "#f97316") +
    cable([[30, 75, 56], [30, 62, 128], [140, 30, 128], [155, 28, 125]], "#eab308") +
    cable([[70, 85, 56], [128, 85, 40], [140, 70, 20]], "#38bdf8"), { dx: 0, dy: 0 }));

  // Ventilateur avant (derrière la façade)
  out.push(piece("b-ventilateur-avant", boite(190, 197, 10, 88, 118, 198, vent) + helice(197, 49, 158, 33), { classe: "b-ventilateur", dx: 30, dy: 17 }));

  // Façade vitrée et dessus (transparents), puis arêtes du boîtier
  out.push(`<g id="b-facade">`,
    rectX(L, 0, W, 0, H, `fill="#93c5fd" fill-opacity=".1" stroke="#94a3b8" stroke-width="2"`),
    rectZ(H, 0, L, 0, W, `fill="#93c5fd" fill-opacity=".07" stroke="#94a3b8" stroke-width="2"`),
    ligne([[0, W, 0], [L, W, 0], [L, W, H], [0, W, H], [0, W, 0]], `stroke="#94a3b8" stroke-width="2.5"`),
    rectX(L + 0.1, 40, 70, 205, 215, `fill="#334155" stroke="#94a3b8"`), cercleX(L + 0.2, 25, 210, 4, `fill="#22c55e"`),
    // pieds
    [[12, 10], [12, 85], [188, 10], [188, 85]].map(([x, y]) => boite(x - 6, x + 6, y - 5, y + 5, -6, 0, teintes("#334155"))).join(""),
    `</g>`);

  // Panneau de côté (fermé au départ ; la démo le retire)
  out.push(piece("b-panneau", rectY(W, 0, L, 0, H, `fill="#1f2937" stroke="#94a3b8" stroke-width="2.5"`) +
    Array.from({ length: 9 }, (_, i) => ligne([[120 + i * 8, W, 20], [120 + i * 8, W, 70]], `stroke="#475569" stroke-width="3" stroke-linecap="round"`)).join("") +
    rectY(W + 0.1, 15, 30, 100, 130, `fill="#475569"`), { cache: false, dx: -150, dy: 87 }));

  // Étiquettes
  const c = (x, y, z) => pt(x, y, z);
  out.push(...etiquettes([
    { id: "e-cartemere", texte: "Carte mère", ancre: c(40, 3, 190) },
    { id: "e-processeur", texte: "Processeur", ancre: c(85, 7, 186) },
    { id: "e-ventirad", texte: "Ventirad", ancre: c(85, 55, 198) },
    { id: "e-ram", texte: "Mémoire vive (RAM)", ancre: c(123, 30, 202) },
    { id: "e-ssd", texte: "SSD", ancre: c(85, 6, 133) },
    { id: "e-gpu", texte: "Carte graphique", ancre: c(160, 50, 108) },
    { id: "e-alim", texte: "Alimentation", ancre: c(50, 92, 40) },
    { id: "e-hdd", texte: "Disque dur", ancre: c(188, 60, 18) },
    { id: "e-cables", texte: "Câbles d'alimentation", ancre: c(184, 40, 105) },
    { id: "e-ventilateur", texte: "Ventilateurs", ancre: c(197, 49, 180) },
    { id: "e-ports", texte: "Prises arrière", ancre: c(10, 26, 212) },
  ]));

  return svg("La tour ouverte, vue de biais (isométrique)", out.join(""), 800, 610);
}

// ===================================================================================== 2. L'arrière de la tour
function arriere() {
  // Ici, la face X = 200 est l'ARRIÈRE de la tour (tournée vers nous, à droite) ; Y = 95 est le panneau fermé.
  const P = projeteur(205, 395, 1.7);
  const { boite, rectX, rectY, rectZ, cercleX, ligne, p } = P;
  const L = 110, W = 95, H = 230, out = [];
  const T = teintes("#334155", "#0f172a");
  out.push(`<g id="a-tour">`, boite(0, L, 0, W, 0, H, T),
    rectY(W + 0.1, 12, 98, 20, 210, `fill="none" stroke="#475569" stroke-width="1.5"`),
    rectX(L + 0.1, 6, 89, 6, 224, `fill="#1e293b" stroke="#64748b" stroke-width="1.5"`), `</g>`);

  const X = L + 0.3; // plan des prises
  const trou = (y0, y1, z0, z1, f = "#020617", extra = "") => rectX(X, y0, y1, z0, z1, `fill="${f}" stroke="#94a3b8" stroke-width="1" ${extra}`);
  const rond = (cy, cz, r, f) => cercleX(X, cy, cz, r, `fill="${f}" stroke="#0f172a" stroke-width="1"`, 18);

  // Bloc d'entrées-sorties de la carte mère
  out.push(`<g id="a-cartemere">`, rectX(X - 0.1, 8, 38, 155, 218, `fill="#64748b" stroke="#cbd5e1" stroke-width="1.5"`));
  out.push(`<g id="p-usb" class="s-port">`, trou(12, 22, 207, 211.5, "#1d4ed8"), trou(12, 22, 200, 204.5, "#1d4ed8"), trou(12, 22, 191, 195.5, "#020617"), trou(12, 22, 184, 188.5, "#020617"), trou(25, 35, 184, 188.5, "#1d4ed8"), trou(25, 35, 191, 195.5, "#1d4ed8"), `</g>`);
  out.push(`<g id="p-rj45" class="s-port">`, trou(24.5, 34, 198, 210), trou(27, 31.5, 206, 210, "#f59e0b"), `</g>`);
  out.push(`<g id="p-hdmi-cm" class="s-port">`, trou(12, 25, 171, 176.5), `</g>`);
  out.push(`<g id="p-jack" class="s-port">`, rond(16, 162, 2.6, "#3b82f6"), rond(23.5, 162, 2.6, "#22c55e"), rond(31, 162, 2.6, "#ec4899"), `</g>`);
  out.push(`</g>`);

  // Ventilateur arrière
  out.push(`<g id="a-ventilateur">`, cercleX(X, 66, 184, 25, `fill="#0b1324" stroke="#64748b" stroke-width="1.5"`),
    [18, 11].map((r) => cercleX(X, 66, 184, r, `fill="none" stroke="#475569" stroke-width="1.3"`)).join(""),
    cercleX(X, 66, 184, 4, `fill="#94a3b8"`), `</g>`);

  // Fentes d'extension, carte graphique au milieu
  out.push(`<g id="a-fentes">`, [86, 96, 132, 142].map((z) => rectX(X - 0.1, 10, 80, z, z + 7, `fill="#475569" stroke="#64748b"`)).join(""), `</g>`);
  out.push(`<g id="a-gpu">`, rectX(X - 0.1, 10, 80, 105, 127, `fill="#3f3f46" stroke="#a1a1aa" stroke-width="1.5"`),
    `<g id="p-hdmi-gpu" class="s-port">`, trou(16, 29, 113, 118.5), `</g>`, trou(35, 47, 112.5, 118.5), trou(53, 65, 112.5, 118.5),
    [70, 74].map((y) => rectX(X, y, y + 2, 109, 123, `fill="#18181b"`)).join(""), `</g>`);

  // Alimentation
  out.push(`<g id="a-alim">`, rectX(X - 0.1, 8, 87, 8, 64, `fill="#27272a" stroke="#a1a1aa" stroke-width="1.5"`),
    cercleX(X, 62, 36, 20, `fill="#18181b" stroke="#71717a"`), cercleX(X, 62, 36, 12, `fill="none" stroke="#71717a"`),
    `<g id="p-secteur" class="s-port">`, trou(14, 31, 24, 41, "#0f172a"), [17.5, 22.5, 27.5].map((y, i) => rectX(X + 0.1, y - 0.8, y + 0.8, i === 1 ? 34 : 29, i === 1 ? 37 : 32, `fill="#cbd5e1"`)).join(""), `</g>`,
    trou(35, 40, 28, 37, "#dc2626"), `</g>`);

  // Câbles : fiche (petite boîte qui sort de la prise), puis le fil jusqu'à l'étiquette de l'appareil, à droite.
  const cables = [
    { id: "c-ecran", texte: "Écran", port: [22.5, 115.75], fiche: [7, 3.5, 16], couleur: "#e2e8f0", vers: 350 },
    { id: "c-clavier", texte: "Clavier", port: [17, 209.25], fiche: [5.5, 2.6, 14], couleur: "#f8fafc", vers: 70 },
    { id: "c-souris", texte: "Souris", port: [17, 202.25], fiche: [5.5, 2.6, 14], couleur: "#cbd5e1", vers: 190 },
    { id: "c-reseau", texte: "Réseau (box)", port: [29.25, 204], fiche: [5.2, 6.5, 15], couleur: "#38bdf8", vers: 130 },
    { id: "c-casque", texte: "Casque", port: [23.5, 162], fiche: [1.6, 1.6, 18], couleur: "#4ade80", vers: 260 },
    { id: "c-secteur", texte: "Prise murale (230 V)", port: [22.5, 32.5], fiche: [9, 9, 20], couleur: "#0f172a", vers: 540 },
  ];
  for (const c of cables) {
    const [cy, cz] = c.port, [dy, dz, lx] = c.fiche;
    const corps = boite(X, X + lx, cy - dy, cy + dy, cz - dz, cz + dz, teintes(c.id === "c-secteur" ? "#27272a" : "#52525b", "#09090b"));
    const [bx, by] = p(X + lx, cy, cz);
    const x2 = 600, y2 = c.vers;
    const fil = `<path d="M${r1(bx)} ${r1(by)} C ${r1(bx + 60)} ${r1(by + 34)}, ${x2 - 90} ${y2}, ${x2 - 8} ${y2}" fill="none" stroke="#0f172a" stroke-width="7" stroke-linecap="round"/>` +
      `<path class="s-contour" d="M${r1(bx)} ${r1(by)} C ${r1(bx + 60)} ${r1(by + 34)}, ${x2 - 90} ${y2}, ${x2 - 8} ${y2}" fill="none" stroke="${c.id === "c-secteur" ? "#64748b" : c.couleur}" stroke-width="4" stroke-linecap="round"/>`;
    const etiquette = `<rect x="${x2 - 4}" y="${y2 - 15}" width="${Math.min(196, 20 + c.texte.length * 9)}" height="30" rx="7" fill="#1e293b" stroke="#64748b"/><text x="${x2 + 6}" y="${y2 + 5}" font-size="15" font-weight="700" fill="#f8fafc">${esc(c.texte)}</text>`;
    out.push(piece(c.id, fil + corps + etiquette, { dx: 40, dy: 23 }));
  }
  // Mise en garde : prise HDMI de la carte mère (pas la bonne si une carte graphique est installée)
  const [hx, hy] = p(X, 18.5, 173.75);
  out.push(piece("a-croix", `<g stroke="#ef4444" stroke-width="4" stroke-linecap="round"><line x1="${r1(hx - 9)}" y1="${r1(hy - 9)}" x2="${r1(hx + 9)}" y2="${r1(hy + 9)}"/><line x1="${r1(hx + 9)}" y1="${r1(hy - 9)}" x2="${r1(hx - 9)}" y2="${r1(hy + 9)}"/></g>`, { dx: 0, dy: 0 }));
  return svg("L'arrière de la tour : chaque câble dans sa prise", out.join(""), 800, 600);
}

function svg(titre, corps, w, h) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="system-ui, sans-serif">\n  <title>${esc(titre)}</title>\n  <!-- Généré par tools/medias/generer-iso-materiel.js : ne pas modifier à la main. -->\n  <rect width="${w}" height="${h}" rx="14" fill="#0b1324"/>\n  ${corps}\n</svg>\n`;
}

fs.writeFileSync(path.join(SORTIE, "boitier-iso.svg"), tour());
fs.writeFileSync(path.join(SORTIE, "arriere-iso.svg"), arriere());
console.log("boitier-iso.svg et arriere-iso.svg écrits dans", path.relative(process.cwd(), SORTIE));
