#!/usr/bin/env node
// generer-bureaux-os.js — Reconstitutions DESSINÉES des bureaux de Windows 11, de Linux (bureau GNOME) et de macOS,
// et frise chronologique des systèmes (module « Logiciels et systèmes », leçons log-02-l1 et log-02-l2).
// Choix (droits d'auteur et marques) : pas de capture d'écran, pas de logo officiel, pas de fond d'écran officiel ;
// on reproduit fidèlement la DISPOSITION (barres, menus, boutons de fenêtre) pour que l'élève reconnaisse le vrai système.
// Usage : node tools/medias/generer-bureaux-os.js   (écrit dans modules/logiciels/contenu/medias/)
"use strict";
const fs = require("fs");
const path = require("path");
const SORTIE = path.join(__dirname, "../../modules/logiciels/contenu/medias");
const W = 800, H = 500;
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const R = (x, y, w, h, rx, fill, a = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${a}/>`;
const T = (x, y, t, { taille = 12, couleur = "#111827", gras = false, ancre = "start", a = "" } = {}) =>
  `<text x="${x}" y="${y}" font-size="${taille}" fill="${couleur}"${gras ? ' font-weight="700"' : ""} text-anchor="${ancre}" ${a}>${esc(t)}</text>`;
const G = (id, c, { cache = false, classe = "" } = {}) => `<g id="${id}"${classe ? ` class="${classe}"` : ""}${cache ? ' data-demo-cache=""' : ""}>${c}</g>`;
const contour = (x, y, w, h, rx) => R(x - 3, y - 3, w + 6, h + 6, rx + 3, "none", 'class="s-contour" stroke="transparent" stroke-width="2"');
const svg = (titre, defs, corps) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="system-ui, sans-serif">\n  <title>${esc(titre)}</title>\n  <!-- Généré par tools/medias/generer-bureaux-os.js : reconstitution dessinée, sans capture ni logo officiel. -->\n  <defs>${defs}</defs>\n  ${corps}\n</svg>\n`;

/** Icône de dossier (style au choix). */
function dossier(x, y, coul, nom, { clair = true, taille = 11 } = {}) {
  return `<path d="M${x} ${y + 6} q0 -6 6 -6 h14 l5 5 h21 q6 0 6 6 v28 q0 6 -6 6 h-40 q-6 0 -6 -6 z" fill="${coul}"/>` +
    R(x, y + 12, 52, 28, 5, coul, 'opacity=".85" filter="brightness(1.1)"') +
    T(x + 26, y + 56, nom, { taille, couleur: clair ? "#1f2937" : "#f8fafc", ancre: "middle" });
}
function fichier(x, y, coul, nom, ext) {
  return `<path d="M${x + 8} ${y} h26 l12 12 v34 q0 4 -4 4 h-34 q-4 0 -4 -4 v-42 q0 -4 4 -4 z" fill="#f8fafc" stroke="#cbd5e1"/>` +
    R(x + 10, y + 28, 30, 12, 2, coul) + T(x + 25, y + 37.5, ext, { taille: 8, couleur: "#fff", gras: true, ancre: "middle" }) +
    T(x + 25, y + 64, nom, { taille: 11, couleur: "#1f2937", ancre: "middle" });
}
const contenuDocuments = (x, y, pas, coulDossier, styleFichier = true) =>
  dossier(x, y, coulDossier, "Cours") + dossier(x + pas, y, coulDossier, "Photos") + dossier(x + 2 * pas, y, coulDossier, "Projets") +
  (styleFichier ? fichier(x + 3 * pas, y - 6, "#2563eb", "Exposé", "TXT") + fichier(x, y + 80, "#16a34a", "Budget", "CSV") + fichier(x + pas, y + 80, "#dc2626", "Affiche", "PDF") : "");

// ============================================================================================ Windows 11
function windows() {
  const defs = `<linearGradient id="w-fond" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a2a6b"/><stop offset=".55" stop-color="#1e63d6"/><stop offset="1" stop-color="#8ec5ff"/></linearGradient>
    <radialGradient id="w-voile" cx=".5" cy=".6" r=".5"><stop offset="0" stop-color="#cfe6ff" stop-opacity=".55"/><stop offset="1" stop-color="#cfe6ff" stop-opacity="0"/></radialGradient>`;
  const o = [];
  o.push(R(0, 0, W, H, 12, "url(#w-fond)"), `<ellipse cx="470" cy="300" rx="360" ry="200" fill="url(#w-voile)"/>`,
    `<path d="M120 500 C 300 260, 520 220, 800 300 L800 500 Z" fill="#ffffff" opacity=".07"/>`);
  // Icônes du bureau
  o.push(G("o-icones", R(22, 18, 44, 44, 8, "#e0ecff", 'opacity=".9"') + `<path d="M34 28 h20 l-2 28 h-16 z" fill="#64748b"/>` + T(44, 76, "Corbeille", { taille: 11, couleur: "#fff", ancre: "middle" })));
  // Explorateur de fichiers
  const fx = 236, fy = 30, fw = 530, fh = 380;
  o.push(G("o-fichiers", contour(fx, fy, fw, fh, 10) + R(fx, fy, fw, fh, 10, "#f3f3f3", 'stroke="#9ca3af"') +
    R(fx, fy, fw, 38, 10, "#e8ebf1") + R(fx + 8, fy + 6, 150, 32, 8, "#f9f9f9") + T(fx + 34, fy + 27, "Documents", { taille: 12 }) +
    `<path d="M${fx + 18} ${fy + 16} h6 l3 3 h7 v11 h-16 z" fill="#f2c94c"/>` + T(fx + 172, fy + 27, "+", { taille: 16, couleur: "#4b5563" }) +
    R(fx, fy + 38, fw, 36, 0, "#f9f9f9") + T(fx + 14, fy + 61, "←  →  ↑   ⟳", { taille: 13, couleur: "#4b5563" }) +
    R(fx + 104, fy + 45, 250, 23, 5, "#ffffff", 'stroke="#d1d5db"') + T(fx + 114, fy + 61, "› Ce PC › Documents", { taille: 12 }) +
    R(fx + 364, fy + 45, 156, 23, 5, "#ffffff", 'stroke="#d1d5db"') + T(fx + 374, fy + 61, "Rechercher dans Documents", { taille: 10.5, couleur: "#6b7280" }) +
    R(fx, fy + 74, fw, 30, 0, "#f9f9f9", 'stroke="#e5e7eb"') + T(fx + 14, fy + 94, "⊕ Nouveau   ✂  ⧉  ⎘   ⇅ Trier   ☰ Afficher   ···", { taille: 11.5, couleur: "#374151" }) +
    R(fx, fy + 104, 140, fh - 104, 0, "#f3f3f3") +
    ["⌂ Accueil", "▭ Bureau", "↓ Téléchargements", "▤ Documents", "▨ Images", "♪ Musique", "▶ Vidéos", "▣ Ce PC"].map((t, i) => (i === 3 ? R(fx + 6, fy + 112 + i * 28, 128, 24, 4, "#dbeafe") : "") + T(fx + 16, fy + 128 + i * 28, t, { taille: 11.5, couleur: "#1f2937" })).join("") +
    R(fx + 140, fy + 104, fw - 140, fh - 104, 0, "#ffffff") + contenuDocuments(fx + 166, fy + 124, 92, "#f2c94c") +
    G("o-boutons", contour(fx + fw - 136, fy, 136, 36, 4) + T(fx + fw - 115, fy + 25, "─", { taille: 14, couleur: "#111" }) + T(fx + fw - 70, fy + 25, "☐", { taille: 13, couleur: "#111", ancre: "middle" }) +
      R(fx + fw - 46, fy, 46, 36, 0, "#e81123", 'opacity=".9"') + T(fx + fw - 23, fy + 25, "✕", { taille: 14, couleur: "#fff", ancre: "middle" }))));
  // Menu Démarrer (apparaît pendant la démo)
  const mx = 200, my = 64, mw = 330, mh = 370;
  const app = (i, coul, nom) => { const x = mx + 26 + (i % 5) * 58, y = my + 92 + Math.floor(i / 5) * 72; return R(x + 8, y, 36, 36, 9, coul) + T(x + 26, y + 52, nom, { taille: 9.5, couleur: "#e5e7eb", ancre: "middle" }); };
  o.push(G("o-menu", contour(mx, my, mw, mh, 12) + R(mx, my, mw, mh, 12, "#202634", 'opacity=".97" stroke="#4b5563"') +
    R(mx + 20, my + 18, mw - 40, 30, 15, "#2d3446", 'stroke="#4b5563"') + T(mx + 40, my + 38, "⌕  Rechercher", { taille: 12, couleur: "#9ca3af" }) +
    T(mx + 26, my + 76, "Épinglé", { taille: 12, couleur: "#f9fafb", gras: true }) + T(mx + mw - 26, my + 76, "Toutes les applis ›", { taille: 10.5, couleur: "#d1d5db", ancre: "end" }) +
    [["#64748b", "Paramètres"], ["#0ea5e9", "Navigateur"], ["#f59e0b", "Fichiers"], ["#22c55e", "Calculatrice"], ["#ec4899", "Photos"], ["#8b5cf6", "Musique"], ["#3b82f6", "Courrier"], ["#ef4444", "Agenda"], ["#14b8a6", "Bloc-notes"], ["#eab308", "Paint"]].map(([c, n], i) => app(i, c, n)).join("") +
    T(mx + 26, my + 262, "Recommandé", { taille: 12, couleur: "#f9fafb", gras: true }) + T(mx + 26, my + 286, "▤ Exposé — il y a 5 min", { taille: 10.5, couleur: "#d1d5db" }) +
    R(mx, my + mh - 52, mw, 52, 0, "#1a1f2b") + `<circle cx="${mx + 38}" cy="${my + mh - 26}" r="13" fill="#64748b"/>` + T(mx + 60, my + mh - 21, "Élève", { taille: 12, couleur: "#f3f4f6" }) +
    T(mx + mw - 30, my + mh - 20, "⏻", { taille: 16, couleur: "#f3f4f6", ancre: "middle" }), { cache: true }));
  // Barre des tâches, centrée
  const bt = H - 46;
  o.push(G("o-barre", contour(0, bt, W, 46, 0) + R(0, bt, W, 46, 0, "#eef2f8", 'opacity=".93"') +
    G("o-lanceur", contour(258, bt + 5, 36, 36, 6) + R(258, bt + 5, 36, 36, 6, "#dbe4f3") + `<circle cx="276" cy="${bt + 23}" r="9" fill="#2563eb"/><circle cx="276" cy="${bt + 23}" r="3.5" fill="#fff"/>`) +
    R(302, bt + 9, 130, 28, 14, "#ffffff", 'stroke="#cbd5e1"') + T(316, bt + 28, "⌕  Rechercher", { taille: 11.5, couleur: "#4b5563" }) +
    `<path d="M448 ${bt + 15} h9 l3 3 h12 v16 h-24 z" fill="#f2c94c"/>` + R(446, bt + 40, 28, 3, 1.5, "#2563eb") +
    `<circle cx="500" cy="${bt + 23}" r="12" fill="#0ea5e9"/><circle cx="500" cy="${bt + 23}" r="5" fill="#e0f2fe"/>` + R(522, bt + 11, 24, 24, 6, "#3b82f6") + R(556, bt + 11, 24, 24, 6, "#64748b") +
    T(660, bt + 28, "FRA  ◔  🔈", { taille: 11, couleur: "#111827" }) +
    G("o-horloge", contour(730, bt + 5, 64, 36, 4) + T(762, bt + 20, "09:41", { taille: 11, ancre: "middle" }) + T(762, bt + 36, "14/12/2026", { taille: 10, ancre: "middle" }))));
  o.push(T(14, H - 58, "Windows 11 — reconstitution dessinée", { taille: 11, couleur: "#e0ecff", a: 'opacity=".85"' }));
  return svg("Le bureau de Windows 11 (reconstitution dessinée)", defs, o.join(""));
}

// ============================================================================================ Linux (GNOME, comme sur Ubuntu)
function linux() {
  const defs = `<linearGradient id="l-fond" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c0a2e"/><stop offset=".55" stop-color="#6b1f5c"/><stop offset="1" stop-color="#e0662f"/></linearGradient>`;
  const o = [];
  o.push(R(0, 0, W, H, 12, "url(#l-fond)"), `<path d="M300 500 C 420 330, 620 300, 800 200 L800 500 Z" fill="#ffffff" opacity=".06"/>`);
  // Barre du haut
  o.push(G("o-barre", contour(0, 0, W, 28, 0) + R(0, 0, W, 28, 0, "#0d0d0d") +
    G("o-activites", contour(8, 3, 78, 22, 11) + R(8, 3, 78, 22, 11, "#2b2b2b") + T(47, 19, "Activités", { taille: 12, couleur: "#fff", ancre: "middle" })) +
    G("o-horloge", contour(330, 3, 140, 22, 4) + T(400, 19, "lun. 14 déc.  09:41", { taille: 12, couleur: "#fff", gras: true, ancre: "middle" })) +
    T(788, 19, "▴ 🔈 ⏻ ▾", { taille: 11.5, couleur: "#fff", ancre: "end" }) +
    // Dock, à gauche
    R(0, 28, 58, H - 28, 0, "#1d1d1d", 'opacity=".85"') +
    [["#e0662f", "folder"], ["#0ea5e9", ""], ["#16a34a", ""], ["#eab308", ""], ["#8b5cf6", ""], ["#64748b", ""]].map(([c, k], i) => {
      const y = 40 + i * 52;
      return (k ? `<path d="M15 ${y + 10} h10 l3 3 h15 v24 h-28 z" fill="${c}"/>` + R(8, y + 18, 2, 18, 1, "#e0662f") : R(11, y + 4, 36, 36, 9, c)) + (i === 0 ? `<circle cx="4" cy="${y + 22}" r="2.5" fill="#e0662f"/>` : "");
    }).join("") +
    G("o-lanceur", contour(11, H - 50, 36, 36, 6) + [0, 1, 2].map((a) => [0, 1, 2].map((b) => `<circle cx="${19 + a * 10}" cy="${H - 42 + b * 10}" r="2.6" fill="#fff"/>`).join("")).join(""))));
  // Gestionnaire de fichiers « Fichiers »
  const fx = 120, fy = 58, fw = 620, fh = 370;
  o.push(G("o-fichiers", contour(fx, fy, fw, fh, 12) + R(fx, fy, fw, fh, 12, "#fafafa", 'stroke="#2b2b2b"') +
    R(fx, fy, 170, fh, 12, "#ebebeb") + R(fx + 160, fy, 10, fh, 0, "#ebebeb") +
    ["🕘 Récents", "★ Favoris", "⌂ Dossier personnel", "▤ Documents", "↓ Téléchargements", "▨ Images", "♪ Musique", "🗑 Corbeille"].map((t, i) => (i === 3 ? R(fx + 8, fy + 50 + i * 30, 154, 26, 6, "#d6d6d6") : "") + T(fx + 18, fy + 68 + i * 30, t, { taille: 12, couleur: "#2e3436" })).join("") +
    R(fx + 170, fy, fw - 170, 46, 0, "#f5f5f5") + R(fx + fw - 12, fy, 12, 46, 0, "#f5f5f5") +
    T(fx + 186, fy + 29, "‹  ›", { taille: 15, couleur: "#2e3436" }) +
    R(fx + 236, fy + 9, 250, 28, 6, "#e6e6e6") + T(fx + 250, fy + 28, "⌂ Dossier personnel  ›  Documents", { taille: 12, couleur: "#2e3436" }) +
    T(fx + 512, fy + 29, "⌕   ☰", { taille: 14, couleur: "#2e3436" }) +
    contenuDocuments(fx + 200, fy + 80, 96, "#e0662f") +
    G("o-boutons", contour(fx + fw - 40, fy + 10, 28, 28, 14) + `<circle cx="${fx + fw - 26}" cy="${fy + 24}" r="12" fill="#e2e2e2"/>` + T(fx + fw - 26, fy + 29, "✕", { taille: 12, couleur: "#2e3436", ancre: "middle" }))));
  // Vue « Activités » (apparaît pendant la démo) : les fenêtres et la grille des applications
  o.push(G("o-vue-activites", R(58, 28, W - 58, H - 28, 0, "#151515", 'opacity=".93"') +
    R(300, 46, 260, 30, 15, "#2b2b2b") + T(430, 66, "⌕  Rechercher", { taille: 12, couleur: "#bbb", ancre: "middle" }) +
    [["#e0662f", "Fichiers"], ["#0ea5e9", "Navigateur"], ["#16a34a", "Tableur"], ["#eab308", "Texte"], ["#8b5cf6", "Musique"], ["#64748b", "Paramètres"], ["#ef4444", "Logiciels"], ["#14b8a6", "Terminal"]].map(([c, n], i) => {
      const x = 170 + (i % 4) * 140, y = 120 + Math.floor(i / 4) * 130;
      return R(x + 20, y, 64, 64, 16, c) + T(x + 52, y + 88, n, { taille: 12, couleur: "#eee", ancre: "middle" });
    }).join(""), { cache: true }));
  o.push(T(W - 14, H - 12, "Linux (bureau GNOME, comme sur Ubuntu) — reconstitution dessinée", { taille: 11, couleur: "#fde7d6", ancre: "end", a: 'opacity=".85"' }));
  return svg("Le bureau de Linux avec GNOME (reconstitution dessinée)", defs, o.join(""));
}

// ============================================================================================ macOS
function macos() {
  const defs = `<linearGradient id="m-fond" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e3a8a"/><stop offset=".45" stop-color="#7c3aed"/><stop offset="1" stop-color="#f59e0b"/></linearGradient>`;
  const o = [];
  o.push(R(0, 0, W, H, 12, "url(#m-fond)"), `<path d="M0 360 C 200 280, 420 420, 800 300 L800 500 L0 500 Z" fill="#ffffff" opacity=".08"/>`,
    `<path d="M0 420 C 260 360, 520 470, 800 400 L800 500 L0 500 Z" fill="#000000" opacity=".12"/>`);
  // Barre des menus en haut
  o.push(G("o-menus", contour(0, 0, W, 26, 0) + R(0, 0, W, 26, 0, "#f5f5f7", 'opacity=".82"') +
    `<circle cx="20" cy="13" r="6.5" fill="#1d1d1f"/>` + T(40, 18, "Finder", { taille: 12.5, gras: true, couleur: "#1d1d1f" }) +
    T(96, 18, "Fichier    Édition    Présentation    Aller    Fenêtre    Aide", { taille: 12.5, couleur: "#1d1d1f" }) +
    T(668, 18, "◔  ⌕  ▤", { taille: 12, couleur: "#1d1d1f", ancre: "end" }) +
    G("o-horloge", contour(680, 2, 112, 22, 4) + T(786, 18, "lun. 14 déc. 09:41", { taille: 12, couleur: "#1d1d1f", ancre: "end" }))));
  // Fenêtre du Finder
  const fx = 120, fy = 52, fw = 560, fh = 340;
  o.push(G("o-fichiers", contour(fx, fy, fw, fh, 12) + R(fx, fy, fw, fh, 12, "#ffffff", 'stroke="#c7c7cc"') +
    R(fx, fy, 160, fh, 12, "#e9e6ef") + R(fx + 150, fy, 10, fh, 0, "#e9e6ef") +
    T(fx + 16, fy + 62, "Favoris", { taille: 10.5, gras: true, couleur: "#8e8e93" }) +
    ["🕘 Récents", "⌘ Applications", "▭ Bureau", "▤ Documents", "↓ Téléchargements"].map((t, i) => (i === 3 ? R(fx + 8, fy + 72 + i * 28, 144, 24, 6, "#d5d0e0") : "") + T(fx + 18, fy + 89 + i * 28, t, { taille: 12, couleur: "#1d1d1f" })).join("") +
    T(fx + 16, fy + 240, "Emplacements", { taille: 10.5, gras: true, couleur: "#8e8e93" }) + T(fx + 18, fy + 264, "◉ Réseau", { taille: 12, couleur: "#1d1d1f" }) +
    R(fx + 160, fy, fw - 160, 50, 0, "#f6f6f6") + R(fx + fw - 12, fy, 12, 50, 0, "#f6f6f6") +
    T(fx + 176, fy + 32, "‹ ›", { taille: 15, couleur: "#6e6e73" }) + T(fx + 210, fy + 32, "Documents", { taille: 14, gras: true, couleur: "#1d1d1f" }) +
    T(fx + fw - 16, fy + 32, "▦ ☰   ⇪   ⌕", { taille: 13, couleur: "#6e6e73", ancre: "end" }) +
    contenuDocuments(fx + 190, fy + 80, 92, "#5ac8fa") +
    G("o-boutons", contour(fx + 10, fy + 10, 58, 18, 9) + `<circle cx="${fx + 20}" cy="${fy + 19}" r="6" fill="#ff5f57"/><circle cx="${fx + 39}" cy="${fy + 19}" r="6" fill="#febc2e"/><circle cx="${fx + 58}" cy="${fy + 19}" r="6" fill="#28c840"/>`)));
  // Dock en bas, centré
  const ic = [["#3b82f6", "bi"], ["#64748b", "lanceur"], ["#0ea5e9", ""], ["#22c55e", ""], ["#f43f5e", ""], ["#f59e0b", ""], ["#a855f7", ""], ["#6b7280", ""]];
  const dx = 400 - (ic.length * 50 + 70) / 2, dy = H - 66;
  o.push(G("o-barre", contour(dx, dy, ic.length * 50 + 70, 58, 16) + R(dx, dy, ic.length * 50 + 70, 58, 16, "#ffffff", 'opacity=".35" stroke="#ffffff" stroke-opacity=".5"') +
    ic.map(([c, k], i) => {
      const x = dx + 12 + i * 50 + (i >= ic.length - 1 ? 24 : 0), y = dy + 7;
      if (k === "bi") return R(x, y, 44, 44, 11, "#e0f2fe") + `<path d="M${x} ${y + 11} q0 -11 11 -11 h11 v44 h-11 q-11 0 -11 -11 z" fill="#3b82f6"/>` + `<circle cx="${x + 22}" cy="${y + 52}" r="2" fill="#1d1d1f"/>`;
      if (k === "lanceur") return G("o-lanceur", contour(x, y, 44, 44, 11) + R(x, y, 44, 44, 11, "#64748b") + [0, 1, 2].map((a) => [0, 1, 2].map((b) => R(x + 8 + a * 10, y + 8 + b * 10, 7, 7, 2, "#e2e8f0")).join("")).join(""));
      return R(x, y, 44, 44, 11, c);
    }).join("") + R(dx + 12 + (ic.length - 1) * 50 + 10, dy + 10, 1.5, 38, 1, "#ffffff", 'opacity=".7"')));
  o.push(T(14, H - 76, "macOS — reconstitution dessinée", { taille: 11, couleur: "#fff7ed", a: 'opacity=".85"' }));
  return svg("Le bureau de macOS (reconstitution dessinée)", defs, o.join(""));
}

// ============================================================================================ Frise chronologique
function frise() {
  const H2 = 520, x0 = 50, x1 = 770, a0 = 1965, a1 = 2025, axe = 270;
  const X = (a) => x0 + (a - a0) * (x1 - x0) / (a1 - a0);
  const ev = [
    ["f-pionniers", 1969, "Unix", "tout au clavier", "#94a3b8", -1, 1],
    ["f-pionniers", 1981, "MS-DOS", "écran noir", "#94a3b8", 1, 1],
    ["f-fenetres", 1984, "Macintosh", "souris et icônes", "#f472b6", -1, 2],
    ["f-fenetres", 1985, "Windows 1.0", "fenêtres sur DOS", "#60a5fa", 1, 2],
    ["f-fenetres", 1991, "Linux", "libre et gratuit", "#fb923c", -1, 1],
    ["f-fenetres", 1995, "Windows 95", "bouton Démarrer", "#60a5fa", 1, 1],
    ["f-annees2000", 2001, "Mac OS X", "base Unix", "#f472b6", -1, 2],
    ["f-annees2000", 2001, "Windows XP", "très répandu", "#60a5fa", 1, 2],
    ["f-poche", 2007, "iPhone", "le smartphone tactile", "#f472b6", -1, 1],
    ["f-poche", 2008, "Android", "base Linux", "#4ade80", 1, 1],
    ["f-aujourdhui", 2011, "ChromeOS", "tout en ligne", "#facc15", -1, 2],
    ["f-aujourdhui", 2015, "Windows 10", "mises à jour", "#60a5fa", 1, 2],
    ["f-aujourdhui", 2016, "macOS", "nouveau nom", "#f472b6", -1, 1],
    ["f-aujourdhui", 2021, "Windows 11", "barre centrée", "#60a5fa", 1, 1],
  ];
  // Placement : chaque boîte va du côté (haut/bas) et au niveau le plus proche de l'axe où elle ne touche aucune autre.
  const groupes = {}, places = [], L = 118, HB = 48, NIV = [58, 122, 186];
  let alterne = -1;
  for (const [g, an, nom, note] of ev) {
    const x = X(an);
    let choix = null;
    for (const niveau of [0, 1, 2]) {
      for (const cote of [alterne, -alterne]) {
        const libre = !places.some((q) => q.cote === cote && q.niveau === niveau && Math.abs(q.x - x) < L + 6);
        if (libre) { choix = { cote, niveau }; break; }
      }
      if (choix) break;
    }
    alterne = -choix.cote;
    places.push({ x, ...choix, g, an, nom, note, c: ev.find((e) => e[1] === an && e[2] === nom)[4] });
  }
  for (const q of places) {
    const bx = Math.max(6, Math.min(W - L - 6, q.x - L / 2));
    const by = q.cote < 0 ? axe - NIV[q.niveau] - HB : axe + NIV[q.niveau];
    const tige = `<line x1="${q.x}" y1="${axe}" x2="${q.x}" y2="${q.cote < 0 ? by + HB : by}" stroke="${q.c}" stroke-width="2"/><circle cx="${q.x}" cy="${axe}" r="6" fill="${q.c}" stroke="#0b1324" stroke-width="2"/>`;
    const boite = R(bx, by, L, HB, 8, "#1e293b", `stroke="${q.c}" stroke-width="2"`) +
      T(bx + L / 2, by + 19, `${q.an} · ${q.nom}`, { taille: 12, couleur: "#f8fafc", gras: true, ancre: "middle" }) +
      T(bx + L / 2, by + 37, q.note, { taille: 10.5, couleur: "#cbd5e1", ancre: "middle" });
    (groupes[q.g] = groupes[q.g] || { tiges: [], boites: [] });
    groupes[q.g].tiges.push(tige); groupes[q.g].boites.push(boite);
  }
  const o = [R(0, 0, W, H2, 14, "#0b1324")];
  o.push(`<line x1="${x0 - 10}" y1="${axe}" x2="${x1 + 14}" y2="${axe}" stroke="#e2e8f0" stroke-width="3"/><path d="M${x1 + 14} ${axe - 7} l12 7 l-12 7 z" fill="#e2e8f0"/>`);
  for (let a = 1970; a <= 2020; a += 10) o.push(`<line x1="${X(a)}" y1="${axe - 5}" x2="${X(a)}" y2="${axe + 5}" stroke="#e2e8f0"/>` + T(X(a), axe + 22, String(a), { taille: 11, couleur: "#94a3b8", ancre: "middle" }));
  for (const [g, v] of Object.entries(groupes)) o.push(G(g + "-tiges", v.tiges.join(""), { cache: true, classe: g }));
  for (const [g, v] of Object.entries(groupes)) o.push(G(g, v.boites.join(""), { cache: true, classe: g }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H2}" font-family="system-ui, sans-serif">\n  <title>Frise : une petite histoire des systèmes d'exploitation</title>\n  <!-- Généré par tools/medias/generer-bureaux-os.js -->\n  ${o.join("")}\n</svg>\n`;
}

fs.writeFileSync(path.join(SORTIE, "bureau-windows.svg"), windows());
fs.writeFileSync(path.join(SORTIE, "bureau-linux.svg"), linux());
fs.writeFileSync(path.join(SORTIE, "bureau-macos.svg"), macos());
fs.writeFileSync(path.join(SORTIE, "frise-systemes.svg"), frise());
console.log("bureau-windows.svg, bureau-linux.svg, bureau-macos.svg, frise-systemes.svg écrits dans", path.relative(process.cwd(), SORTIE));
