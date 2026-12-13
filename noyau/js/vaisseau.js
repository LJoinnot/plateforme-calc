// vaisseau.js — Le vaisseau de la classe en pixel art (canvas basse résolution agrandi, image-rendering: pixelated).
// Il se construit avec les étapes de l'équipage (Equipage.gs) :
//   0 épave · 1 coque · 2 réacteurs · 3 ailes et radar · 4 bouclier · 5 hyperpropulseur · 6 décollage
// Pluie de météores : traînées lumineuses en diagonale. Mouvement réduit : une seule image fixe.
const L = 240, H = 90;
const reduit = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function hasard(graine) { let s = graine >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function vaisseau() {
  const canvas = document.createElement("canvas");
  canvas.width = L; canvas.height = H;
  canvas.className = "vaisseau-canvas";
  canvas.setAttribute("role", "img");
  const ctx = canvas.getContext("2d");
  const r = hasard(7);
  const etoiles = Array.from({ length: 70 }, () => ({ x: r() * L, y: r() * H, v: 0.05 + r() * 0.25, c: r() < 0.2 ? "#fde68a" : r() < 0.5 ? "#93c5fd" : "#e2e8f0" }));
  let etape = 0, meteores = false, t = 0, minuterie = null;
  const trainees = [];

  const px = (x, y, c, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };

  // Coque vue de profil, nez à droite : demi-hauteur selon la position
  function demiHauteur(x) {
    if (x < 0 || x > 46) return -1;
    if (x > 34) return Math.round(6 * (46 - x) / 12);       // nez pointu
    return x < 4 ? 4 + Math.floor(x / 2) : 6;
  }
  function coque(cx, cy, epave) {
    for (let x = 0; x <= 46; x++) {
      const h = demiHauteur(x);
      if (epave && ((x >= 12 && x <= 15) || (x >= 30 && x <= 31))) continue; // fissures
      for (let y = -h; y <= h; y++) {
        let c = y < -h + 2 ? "#e2e8f0" : y > h - 2 ? "#64748b" : "#94a3b8";
        if (epave) c = y < -h + 2 ? "#94a3b8" : y > h - 2 ? "#334155" : "#475569";
        // bande colorée de l'Académie
        if (!epave && y === 1 && x > 3 && x < 40) c = "#0ea5e9";
        px(cx + x, cy + y + (epave && x > 31 ? 3 : 0) + (epave && x < 12 ? 1 : 0), c);
      }
    }
    // hublots
    if (!epave) [24, 28, 32].forEach((x) => { px(cx + x, cy - 3, "#67e8f9", 2, 2); px(cx + x, cy - 3, "#cffafe"); });
    else [[cx + 8, cy - 9], [cx + 22, cy - 11], [cx + 38, cy - 12]].forEach(([x, y], i) => { // fumée
      const d = (t / 6 + i * 5) % 14;
      px(x + (d / 3), y - d / 2, d < 7 ? "#64748b" : "#334155", 2, 2);
    });
  }
  function reacteurs(cx, cy) {
    [[-3, -5], [-3, 2]].forEach(([dx, dy]) => {
      px(cx + dx, cy + dy, "#475569", 5, 3);
      px(cx + dx, cy + dy + 1, "#1e293b", 1, 1);
      const long = 4 + Math.floor(((t * 7 + dy * 13) % 5));
      for (let i = 0; i < long; i++) px(cx + dx - 1 - i, cy + dy + (i > long - 2 ? 1 : 0), i < 2 ? "#fde68a" : i < 4 ? "#fb923c" : "#dc2626", 1, i > long - 2 ? 1 : 3);
    });
  }
  function ailes(cx, cy) {
    for (let i = 0; i < 12; i++) {
      px(cx + 12 + i, cy - 6 - Math.floor((12 - i) / 2), i === 0 ? "#64748b" : "#cbd5e1", 1, Math.floor((12 - i) / 2) + 1);
      px(cx + 12 + i, cy + 6, i === 0 ? "#334155" : "#64748b", 1, Math.floor((12 - i) / 2) + 1);
    }
    // radar
    px(cx + 26, cy - 9, "#94a3b8", 1, 3);
    px(cx + 24, cy - 11, "#e2e8f0", 5, 1);
    px(cx + 26, cy - 12, Math.floor(t / 4) % 2 ? "#ef4444" : "#7f1d1d");
  }
  function bouclier(cx, cy) {
    const a = 0.7 + 0.3 * Math.sin(t / 8);
    ctx.globalAlpha = a;
    for (let k = 0; k < 150; k++) {
      const ang = (k / 150) * Math.PI * 2;
      const x = cx + 19 + Math.cos(ang) * 36, y = cy + Math.sin(ang) * 20;
      if ((k + Math.floor(t / 3)) % 4) px(x, y, k % 2 ? "#67e8f9" : "#22d3ee");
    }
    ctx.globalAlpha = 0.12 * a;
    for (let y = -19; y <= 19; y += 2) { const w = Math.round(36 * Math.sqrt(1 - (y / 20) * (y / 20))); px(cx + 19 - w, cy + y, "#67e8f9", 2 * w, 1); }
    ctx.globalAlpha = 1;
  }
  function hyper(cx, cy) {
    [0, 1, 2, 3].forEach((i) => {
      const x = cx - 12 - i * 7 - ((t / 2) % 7);
      const h = 9 - i * 2;
      for (let y = -h; y <= h; y++) px(x, cy + y, Math.abs(y) === h ? "#e0e7ff" : i < 2 ? "#a5b4fc" : "#818cf8", 2, 1);
    });
  }

  function dessiner() {
    ctx.fillStyle = "#050914"; ctx.fillRect(0, 0, L, H);
    const vite = etape >= 6 ? 6 : 1;
    etoiles.forEach((e) => {
      const x = ((e.x - t * e.v * vite) % L + L) % L;
      px(x, e.y, e.c, vite > 1 ? 3 : 1, 1);
    });
    if (meteores) {
      if (trainees.length < 6 && Math.random() < 0.25) trainees.push({ x: Math.random() * L + 40, y: -4, v: 1.5 + Math.random() * 1.5 });
      for (let i = trainees.length - 1; i >= 0; i--) {
        const m = trainees[i];
        m.x -= m.v; m.y += m.v * 0.6;
        for (let k = 0; k < 8; k++) px(m.x + k, m.y - k * 0.6, k === 0 ? "#fef3c7" : k < 3 ? "#fbbf24" : "#b45309");
        if (m.y > H + 6) trainees.splice(i, 1);
      }
    }
    const cx = 100, cy = 46 + (etape >= 6 ? Math.round(Math.sin(t / 10) * 2) : 0);
    if (etape <= 1) { // hangar : sol et cales
      px(0, 66, "#1e293b", L, 2); px(0, 68, "#0f172a", L, H - 68);
      for (let x = 4; x < L; x += 16) px(x, 66, "#fbbf24", 6, 1);
      px(cx + 6, 55, "#334155", 3, 11); px(cx + 34, 55, "#334155", 3, 11);
    }
    if (etape >= 5) hyper(cx, cy);
    if (etape >= 2) reacteurs(cx, cy);
    coque(cx, cy, etape === 0);
    if (etape >= 3) ailes(cx, cy);
    if (etape >= 4) bouclier(cx, cy);
  }

  function boucle() { t++; dessiner(); }

  return {
    noeud: canvas,
    regler(e, m) { etape = Math.max(0, Math.min(6, e | 0)); meteores = !!m; dessiner(); },
    demarrer() { if (minuterie || reduit()) { dessiner(); return; } minuterie = setInterval(boucle, 80); },
    arreter() { clearInterval(minuterie); minuterie = null; },
  };
}
