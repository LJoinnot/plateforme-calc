// iso.js — Petite boîte à outils de dessin isométrique en SVG (schémas du module « Le matériel »).
// Repère : X = profondeur (vers la droite-bas), Y = largeur (vers la gauche-bas), Z = hauteur.
// Faces visibles d'une boîte : dessus (Z max), face +X (droite), face +Y (gauche).
const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
function projeteur(ox, oy, k) {
  const p = (x, y, z) => [ox + (x - y) * C30 * k, oy + (x + y) * S30 * k - z * k];
  const pt = (x, y, z) => p(x, y, z).map((v) => Math.round(v * 10) / 10).join(",");
  const poly = (pts, attrs = "") => `<polygon points="${pts.map((q) => pt(...q)).join(" ")}" ${attrs}/>`;
  const ligne = (pts, attrs = "") => `<polyline points="${pts.map((q) => pt(...q)).join(" ")}" fill="none" ${attrs}/>`;
  /** Boîte [x0,x1]×[y0,y1]×[z0,z1] : couleurs { dessus, droite, gauche }, contour facultatif. */
  function boite(x0, x1, y0, y1, z0, z1, c, attrs = "") {
    const t = 'class="s-contour" ' + (attrs || `stroke="${c.trait || "#0f172a"}" stroke-width="${c.epaisseur || 1}" stroke-linejoin="round"`);
    return [
      poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], `fill="${c.gauche}" ${t}`),
      poly([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], `fill="${c.droite}" ${t}`),
      poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], `fill="${c.dessus}" ${t}`),
    ].join("");
  }
  /** Rectangle posé sur la face Y = y (dans le plan X-Z), vu de face gauche. */
  const rectY = (y, x0, x1, z0, z1, attrs) => poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], attrs);
  /** Rectangle sur la face X = x (plan Y-Z), vu de face droite. */
  const rectX = (x, y0, y1, z0, z1, attrs) => poly([[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], attrs);
  /** Rectangle horizontal Z = z. */
  const rectZ = (z, x0, x1, y0, y1, attrs) => poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], attrs);
  /** Ellipse sur la face Y = y (ventilateur vu de côté), approchée par un polygone. */
  function cercleY(y, cx, cz, r, attrs, n = 28) { const pts = []; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; pts.push([cx + r * Math.cos(a), y, cz + r * Math.sin(a)]); } return poly(pts, attrs); }
  function cercleX(x, cy, cz, r, attrs, n = 28) { const pts = []; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; pts.push([x, cy + r * Math.cos(a), cz + r * Math.sin(a)]); } return poly(pts, attrs); }
  function cercleZ(z, cx, cy, r, attrs, n = 28) { const pts = []; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z]); } return poly(pts, attrs); }
  return { p, pt, poly, ligne, boite, rectY, rectX, rectZ, cercleY, cercleX, cercleZ };
}
/** Teintes d'une boîte à partir d'une couleur de base (dessus plus clair, droite plus sombre). */
function teintes(base, trait) {
  const n = parseInt(base.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (k) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).map((v) => v.toString(16).padStart(2, "0")).join("");
  return { dessus: f(1.25), gauche: base, droite: f(0.72), trait: trait || f(0.45) };
}
module.exports = { projeteur, teintes };
