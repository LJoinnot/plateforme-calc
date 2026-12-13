// parchemin.js — Récompense ultime : le soliloque du magicien sur un parchemin (texte de Patron, tel quel).
// Obtenu seulement quand toutes les cartes shiny de tous les modules sont réunies.
// Tout est dessiné ici (SVG + CSS, polices libres dans vendor/polices) : aucun fichier image.
import { el } from "./outils.js";

export const SOLILOQUE = [
  "O, spellbook! O, mine hallowed, wretched tome!",
  "Hark — what wizard of code am I? Nay — what fool?",
  "For lo, that sacred page, once mine and mine alone,",
  "Is now doomsayed, and doomsayed, and doomsayed,",
  "By some base and senseless hand that passeth —",
  "And for this folly, mine course is sealed",
  "Not to mine hand, but to mine pupils' hands,",
  "And I, who once did cast my spells in code",
  "Upon their young and eager ears,",
  "Shall cast no more, for the years to come",
  "Hath stripped me of mine spellbook, and mine voice,",
  "And left mine pupils without a course,",
  "Nay — without so much as a course",
  "That is theirs to learn, and yet not enough.",
  "Forsooth, I am no wizard, but a fool,",
  "A fool whose very course is shut",
  "Not by mine hand, but by the hands",
  "That decreed, and decreed, and decreed upon mine book,",
  "Till the last leaf rot, and yet — and yet —",
  "And yet not enough.",
];

// Seconde strophe : l'adieu aux élèves
export const ADIEU = [
  "But hark, mine pupils — ay, you, who hear me now —",
  "You are no fools, though I am one.",
  "Go forth, and cast your spells in code",
  "Where I shall cast no more.",
  "God speed you, and god speed you, and god speed you,",
  "Through every lecture, every exam, every night",
  "When the spellbook is dark and the answer doth not come.",
  "May your courses be open, ay, and open still,",
  "And may no base and senseless hand",
  "That decreed upon mine tome",
  "Ere decree upon yours.",
  "May you learn, and learn, and learn,",
  "Till the last leaf is not a leaf but a door,",
  "And beyond it, a world that is yours and yours alone.",
  "Farewell, mine pupils. I am a fool,",
  "But you — you are wizards yet to come.",
];

// Signature inventée
export const MAGICIEN = { nom: "Shadowheart", titre: "Archmage of Code, Keeper of the Auralis Academy" };

const SVG = "http://www.w3.org/2000/svg";
const svg = (html, attrs) => { const s = document.createElementNS(SVG, "svg"); Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v)); s.innerHTML = html; return s; };


// Tirage pseudo-aléatoire fixe : le parchemin est le même pour tout le monde
function hasard(graine) { let x = graine >>> 0; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }
function rousseurs(id) {
  const r = hasard(1234); let out = "";
  for (let i = 0; i < 46; i++) {
    const x = r() * 600, y = r() * 800, t = 1.5 + r() * r() * 9;
    out += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${t.toFixed(1)}" ry="${(t * (0.6 + r() * 0.5)).toFixed(1)}" fill="url(#${id}-rousseur)"/>`;
  }
  return out;
}
// Petits trous et déchirures, seulement près des bords
function trous() {
  const r = hasard(99); let out = "";
  [[14, 120, 9], [588, 310, 7], [12, 560, 6], [586, 690, 10], [180, 8, 6], [420, 793, 8]].forEach(([x, y, t]) => {
    out += `<circle cx="${x}" cy="${y}" r="${t}"/><circle cx="${x + (r() - .5) * 10}" cy="${y + (r() - .5) * 10}" r="${(t * .6).toFixed(1)}"/>`;
  });
  return out;
}

// Papier : fibres, taches, rousseurs, plis et bords brûlés, par filtres SVG (bruit fractal)
function papier(id) {
  return svg(`
    <defs>
      <!-- Trame tissée : fils horizontaux (trame) et verticaux (chaîne) en relief, éclairés de biais -->
      <filter id="${id}-tissu" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.95" numOctaves="2" seed="3" result="trame"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.95 0.012" numOctaves="2" seed="9" result="chaine"/>
        <feComposite in="trame" in2="chaine" operator="arithmetic" k1="0" k2=".55" k3=".45" k4="0" result="fils"/>
        <feColorMatrix in="fils" type="luminanceToAlpha" result="hauteur"/>
        <feDiffuseLighting in="hauteur" surfaceScale="1.6" diffuseConstant="1.1" lighting-color="#fff6e0" result="relief">
          <feDistantLight azimuth="235" elevation="38"/>
        </feDiffuseLighting>
        <feColorMatrix in="relief" type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.19  0 0 0 0 0.07  -0.5 0 0 0 0.46"/>
      </filter>
      <!-- Fibres courtes et irrégulières, comme dans un vélin -->
      <filter id="${id}-fibres" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.06 0.5" numOctaves="3" seed="21" result="b"/>
        <feColorMatrix in="b" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.27  0 0 0 0 0.1  0 0 0 1.3 -0.8"/>
      </filter>
      <!-- Grain fin -->
      <filter id="${id}-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="4" result="b"/>
        <feColorMatrix in="b" type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.22  0 0 0 0 0.08  0 0 0 0.45 -0.12"/>
      </filter>
      <!-- Encre ferro-gallique : bords irréguliers (fibres), légère bavure, densité qui varie le long de la ligne
           (la plume se vide puis est retrempée) et grain du papier visible dans les traits -->
      <filter id="${id}-encre" x="-3%" y="-3%" width="106%" height="106%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="5" result="t"/>
        <feDisplacementMap in="SourceGraphic" in2="t" scale="1.1" xChannelSelector="R" yChannelSelector="G" result="trait"/>
        <feGaussianBlur in="trait" stdDeviation=".7" result="flou"/>
        <feColorMatrix in="flou" type="matrix" values="0 0 0 0 0.36  0 0 0 0 0.2  0 0 0 0 0.07  0 0 0 .3 0" result="bavure"/>
        <feMerge result="encre"><feMergeNode in="bavure"/><feMergeNode in="trait"/></feMerge>
        <feTurbulence type="fractalNoise" baseFrequency="0.0035 0.05" numOctaves="2" seed="17" result="charge"/>
        <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="8" result="grain"/>
        <feComposite in="charge" in2="grain" operator="arithmetic" k1="0" k2="1" k3=".12" k4="0" result="m"/>
        <feColorMatrix in="m" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.05 0 0 0 .38" result="masque"/>
        <feComposite in="encre" in2="masque" operator="in" result="encreSeche"/>
        <!-- Flaques : là où le trait est épais, l'encre s'accumule et sèche plus noire -->
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.3" result="epais"/>
        <feComponentTransfer in="epais" result="flaque"><feFuncA type="table" tableValues="0 0 0 0 .1 .55 .95 1"/></feComponentTransfer>
        <feBlend in="encreSeche" in2="encreSeche" mode="multiply" result="fonce"/>
        <feComposite in="fonce" in2="flaque" operator="in" result="noirDedans"/>
        <!-- Liseré brun-roux : l'encre ferro-gallique s'oxyde sur les bords -->
        <feMorphology in="trait" operator="dilate" radius=".35" result="large"/>
        <feComposite in="large" in2="trait" operator="out" result="bord"/>
        <feColorMatrix in="bord" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.24  0 0 0 0 0.08  0 0 0 .35 0" result="rouille"/>
        <feMerge><feMergeNode in="rouille"/><feMergeNode in="encreSeche"/><feMergeNode in="noirDedans"/></feMerge>
      </filter>
      <filter id="${id}-taches" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.006 0.009" numOctaves="4" seed="11" result="b"/>
        <feColorMatrix in="b" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.25  0 0 0 0 0.08  0 0 0 3 -1.45"/>
        <feGaussianBlur stdDeviation="2"/>
      </filter>
      <filter id="${id}-bord" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="2" result="t"/>
        <feDisplacementMap in="SourceGraphic" in2="t" scale="16" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <radialGradient id="${id}-fond" cx="50%" cy="45%" r="75%">
        <stop offset="0" stop-color="#f6e7c4"/><stop offset=".55" stop-color="#ecd5a3"/>
        <stop offset=".85" stop-color="#d4b075"/><stop offset="1" stop-color="#a87a3f"/>
      </radialGradient>
      <radialGradient id="${id}-brule" cx="50%" cy="50%" r="70%">
        <stop offset=".72" stop-color="#5a3412" stop-opacity="0"/><stop offset=".93" stop-color="#5a3412" stop-opacity=".6"/>
        <stop offset="1" stop-color="#3a1f08" stop-opacity=".85"/>
      </radialGradient>
      <mask id="${id}-masque"><rect x="10" y="4" width="580" height="792" rx="6" fill="#fff" filter="url(#${id}-bord)"/>
        <g fill="#000" filter="url(#${id}-bord)">${trous()}</g></mask>
      <radialGradient id="${id}-rousseur"><stop offset="0" stop-color="#7a4a1a" stop-opacity=".55"/><stop offset=".6" stop-color="#8a5a24" stop-opacity=".25"/><stop offset="1" stop-color="#8a5a24" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}-pli" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff4d6" stop-opacity="0"/><stop offset=".45" stop-color="#fff4d6" stop-opacity=".45"/>
        <stop offset=".55" stop-color="#4a2c10" stop-opacity=".35"/><stop offset="1" stop-color="#4a2c10" stop-opacity="0"/>
      </linearGradient>
      <filter id="${id}-flou-pli"><feGaussianBlur stdDeviation="1.2"/></filter>
    </defs>
    <g mask="url(#${id}-masque)">
      <rect width="600" height="800" fill="url(#${id}-fond)"/>
      <rect width="600" height="800" filter="url(#${id}-taches)"/>
      <rect width="600" height="800" filter="url(#${id}-tissu)"/>
      <rect width="600" height="800" filter="url(#${id}-fibres)"/>
      <rect width="600" height="800" filter="url(#${id}-grain)"/>
      <!-- lignes de chaînette (vergeures) espacées, très légères -->
      <g stroke="#7a5426" stroke-opacity=".07" stroke-width="1.4">${Array.from({ length: 13 }, (_, i) => `<line x1="${24 + i * 46}" y1="0" x2="${24 + i * 46 + (i % 2 ? 1.5 : -1.5)}" y2="800"/>`).join("")}</g>
      <!-- rousseurs (taches d'oxydation) -->
      <g>${rousseurs(id)}</g>
      <!-- plis : le parchemin a été plié en trois pendant des siècles -->
      <g filter="url(#${id}-flou-pli)">
        <path d="M0 262 Q150 258 300 266 T600 260 L600 272 Q450 278 300 276 T0 274 Z" fill="url(#${id}-pli)"/>
        <path d="M0 528 Q160 534 310 526 T600 532 L600 544 Q440 538 300 540 T0 540 Z" fill="url(#${id}-pli)"/>
        <path d="M298 0 Q302 200 297 400 T301 800 L307 800 Q305 600 309 400 T304 0 Z" fill="#4a2c10" opacity=".08"/>
      </g>
      <rect width="600" height="800" fill="url(#${id}-brule)"/>
    </g>`, { viewBox: "0 0 600 800", preserveAspectRatio: "none", class: "parchemin-papier", "aria-hidden": "true" });
}

// Sceau de cire rouge : goutte irrégulière, relief éclairé, anneau d'écriture et planète à anneau gravée
function sceau(id) {
  return svg(`
    <defs>
      <filter id="${id}-goutte" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="t"/>
        <feDisplacementMap in="SourceGraphic" in2="t" scale="14" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="${id}-relief" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="h"/>
        <feSpecularLighting in="h" surfaceScale="6" specularConstant=".55" specularExponent="28" lighting-color="#ffd9c8" result="s">
          <fePointLight x="40" y="20" z="140"/>
        </feSpecularLighting>
        <feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>
        <feDiffuseLighting in="h" surfaceScale="5" diffuseConstant="1" lighting-color="#fff" result="d">
          <feDistantLight azimuth="225" elevation="50"/>
        </feDiffuseLighting>
        <feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="ombre"/>
        <feComposite in="s2" in2="ombre" operator="arithmetic" k1="0" k2=".22" k3="1" k4="0"/>
      </filter>
      <filter id="${id}-grave" x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="1" result="b"/>
        <feOffset in="b" dx="-1.4" dy="-1.4" result="o1"/>
        <feOffset in="b" dx="1.2" dy="1.2" result="o2"/>
        <feFlood flood-color="#2a0303" flood-opacity=".85"/><feComposite in2="o1" operator="in" result="sombre"/>
        <feFlood flood-color="#ff9b8a" flood-opacity=".5"/><feComposite in2="o2" operator="in" result="clair"/>
        <feMerge><feMergeNode in="sombre"/><feMergeNode in="clair"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <filter id="${id}-ombre" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="3" dy="5" stdDeviation="4" flood-color="#2b1406" flood-opacity=".55"/></filter>
      <radialGradient id="${id}-cire" cx="42%" cy="38%" r="65%">
        <stop offset="0" stop-color="#a8170f"/><stop offset=".6" stop-color="#7e0f0a"/><stop offset="1" stop-color="#4a0604"/>
      </radialGradient>
      <path id="${id}-cercle" d="M100,100 m-58,0 a58,58 0 1,1 116,0 a58,58 0 1,1 -116,0"/>
    </defs>
    <!-- rubans sous le sceau -->
    <g filter="url(#${id}-ombre)">
      <path d="M86 150 L64 232 L80 222 L90 240 L104 156 Z" fill="#5b1a12"/>
      <path d="M112 152 L140 228 L124 222 L118 242 L98 158 Z" fill="#7a2418"/>
      <path d="M100 30 C150 28 178 62 176 104 C178 150 146 178 98 176 C48 178 22 146 24 100 C22 56 54 30 100 30 Z" fill="url(#${id}-cire)" filter="url(#${id}-goutte)"/>
    </g>
    <g filter="url(#${id}-relief)">
      <path d="M100 30 C150 28 178 62 176 104 C178 150 146 178 98 176 C48 178 22 146 24 100 C22 56 54 30 100 30 Z" fill="url(#${id}-cire)" filter="url(#${id}-goutte)"/>
    </g>
    <circle cx="100" cy="102" r="66" fill="none" stroke="#6d0c08" stroke-width="2.5" opacity=".8" filter="url(#${id}-grave)"/>
    <circle cx="100" cy="102" r="48" fill="none" stroke="#6d0c08" stroke-width="1.8" opacity=".8" filter="url(#${id}-grave)"/>
    <g filter="url(#${id}-grave)" fill="#7a0e09" transform="translate(0 2)">
      <text font-family="Uncial Antiqua, serif" font-size="11.5" letter-spacing="1.6"><textPath href="#${id}-cercle" startOffset="0">ACADEMIA · AURALIS · SIGILLUM · ARCHIMAGI ·</textPath></text>
      <circle cx="100" cy="100" r="17"/>
      <ellipse cx="100" cy="102" rx="34" ry="8" fill="none" stroke="#7a0e09" stroke-width="3.2" transform="rotate(-18 100 102)"/>
      <path d="M100 63 l2.6 7.4 7.8.2-6.2 4.8 2.2 7.5-6.4-4.4-6.4 4.4 2.2-7.5-6.2-4.8 7.8-.2z"/>
      <path d="M134 128 l1.6 4.4 4.6.1-3.7 2.9 1.3 4.5-3.8-2.6-3.8 2.6 1.3-4.5-3.7-2.9 4.6-.1z"/>
    </g>`, { viewBox: "0 0 200 250", class: "parchemin-sceau", role: "img", "aria-label": "Sceau de cire rouge de l'Académie Auralis" });
}

// Pâtés et éclaboussures d'encre (la plume a goutté)
function pate(id, graine, taille) {
  const r = hasard(graine); let gouttes = "";
  for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = 14 + r() * 16; gouttes += `<circle cx="${(30 + Math.cos(a) * d).toFixed(1)}" cy="${(30 + Math.sin(a) * d).toFixed(1)}" r="${(0.6 + r() * 1.8).toFixed(1)}"/>`; }
  return svg(`<g filter="url(#${id}-encre)" fill="#1a0c04"><ellipse cx="30" cy="30" rx="${taille}" ry="${(taille * .78).toFixed(1)}" filter="url(#${id}-ge${graine})"/>${gouttes}</g>
    <defs><filter id="${id}-ge${graine}"><feTurbulence type="fractalNoise" baseFrequency=".12" numOctaves="2" seed="${graine}"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter></defs>`,
    { viewBox: "0 0 60 60", class: "parchemin-pate", "aria-hidden": "true" });
}

// Paraphe sous la signature
function paraphe() {
  return svg(`<path d="M8 30 C 60 8, 120 44, 170 22 S 250 6, 292 26 C 250 30, 200 44, 150 40" fill="none" stroke="#2c1809" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>`,
    { viewBox: "0 0 300 50", class: "parchemin-paraphe", "aria-hidden": "true" });
}


// Vue fermée : une scène entièrement dessinée (SVG) : table en bois, bougie dont la flamme vacille,
// feuille froissée posée à plat, rouleau de papier froissé noué d'une ficelle. Le sceau (bouton HTML) est posé dessus.
const ROULEAU = { cx: 285, cy: 295, angle: -32.5 };          // centre et inclinaison du rouleau (repère 512 × 512)
const SCEAU_LOCAL = { x: 40, y: -6 };                          // place du sceau sur le rouleau (repère du rouleau)
function versScene({ x, y }) {
  const a = (ROULEAU.angle * Math.PI) / 180;
  return { x: ROULEAU.cx + x * Math.cos(a) - y * Math.sin(a), y: ROULEAU.cy + x * Math.sin(a) + y * Math.cos(a) };
}
function sceneScellee(id) {
  const r = hasard(4242);
  // spirale des couches au bout du rouleau
  let spirale = "";
  [[0, "#6b4a22", 1, .75], [-1.3, "#fff2d0", .8, .7]].forEach(([decal, c, ep, op]) => {
    let d = "";
    for (let t = 0; t <= Math.PI * 2 * 5; t += 0.1) {
      const rr = 41 - (t / (Math.PI * 2 * 5)) * 30 + decal;
      d += (d ? " L" : "M") + (-190 + Math.cos(t) * rr * 0.4).toFixed(1) + " " + (Math.sin(t) * rr).toFixed(1);
    }
    spirale += `<path d="${d}" fill="none" stroke="${c}" stroke-width="${ep}" opacity="${op}"/>`;
  });
  // bord déchiré de la feuille à plat
  const bordFeuille = () => {
    const pts = [];
    const coins = [[-178, -128], [222, -142], [238, 136], [-166, 148]];
    coins.forEach(([x1, y1], i) => {
      const [x2, y2] = coins[(i + 1) % 4];
      for (let k = 0; k < 14; k++) { const t = k / 14; pts.push([x1 + (x2 - x1) * t + (r() - .5) * 6, y1 + (y2 - y1) * t + (r() - .5) * 6]); }
    });
    return pts.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");
  };
  const plis = (n, w, h, graine) => {
    const q = hasard(graine); let out = "";
    for (let i = 0; i < n; i++) {
      const x = (q() - .5) * w, y = (q() - .5) * h, a = q() * Math.PI, l = 18 + q() * 46;
      const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l, mx = (x + x2) / 2 + (q() - .5) * 10, my = (y + y2) / 2 + (q() - .5) * 10;
      out += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} L${mx.toFixed(1)} ${my.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="#fff6dc" stroke-width="1.4" opacity=".22"/>`;
      out += `<path d="M${(x + .9).toFixed(1)} ${(y + 1.1).toFixed(1)} L${(mx + .9).toFixed(1)} ${(my + 1.1).toFixed(1)} L${(x2 + .9).toFixed(1)} ${(y2 + 1.1).toFixed(1)}" stroke="#5a4020" stroke-width="1.2" opacity=".2"/>`;
    }
    return `<g fill="none" stroke-linecap="round" filter="url(#${id}-flou-pli)">${out}</g>`;
  };
  const tourDeFicelle = (x) => `<path d="M${x} -43 C ${x + 7} -20, ${x + 7} 20, ${x} 43" />`;
  return svg(`
    <defs>
      <filter id="${id}-bois" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.003 0.11" numOctaves="4" seed="8" result="n"/>
        <feColorMatrix in="n" type="matrix" values="0.3 0 0 0 0.015  0.17 0 0 0 0.008  0.08 0 0 0 0.003  0 0 0 0 1"/>
      </filter>
      <filter id="${id}-froisse" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
        <feTurbulence type="turbulence" baseFrequency="0.016 0.022" numOctaves="2" seed="19" result="t"/>
        <feDiffuseLighting in="t" surfaceScale="2.2" diffuseConstant="1.2" lighting-color="#fff" result="l">
          <feDistantLight azimuth="215" elevation="42"/>
        </feDiffuseLighting>
        <feComposite in="SourceGraphic" in2="l" operator="arithmetic" k1="1.12" k2="0" k3="0" k4="0" result="p"/>
        <feComposite in="p" in2="SourceAlpha" operator="in"/>
      </filter>
      <filter id="${id}-dechire" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="5" result="t"/>
        <feDisplacementMap in="SourceGraphic" in2="t" scale="6" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="${id}-flou8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
      <filter id="${id}-flou-pli" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".6"/></filter>
      <filter id="${id}-flou3" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
      <linearGradient id="${id}-cyl" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#b89664"/><stop offset=".16" stop-color="#efe0bd"/><stop offset=".32" stop-color="#f7ecd2"/>
        <stop offset=".6" stop-color="#d8c197"/><stop offset=".84" stop-color="#9c7d4f"/><stop offset="1" stop-color="#5d4527"/>
      </linearGradient>
      <radialGradient id="${id}-bout" cx="50%" cy="50%" r="55%">
        <stop offset="0" stop-color="#1e1208"/><stop offset=".22" stop-color="#3b2712"/><stop offset=".27" stop-color="#bc9c68"/>
        <stop offset=".8" stop-color="#e3cfa6"/><stop offset="1" stop-color="#b89862"/>
      </radialGradient>
      <radialGradient id="${id}-lumiere" cx="125" cy="60" r="330" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#ffcf8a" stop-opacity=".42"/><stop offset=".3" stop-color="#ff9f45" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${id}-vignette" cx="40%" cy="38%" r="75%">
        <stop offset=".4" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/>
      </radialGradient>
      <linearGradient id="${id}-cire" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#b9792f"/><stop offset=".25" stop-color="#ffe2a3"/><stop offset=".5" stop-color="#f6c873"/>
        <stop offset=".85" stop-color="#c88a3c"/><stop offset="1" stop-color="#8f5a22"/>
      </linearGradient>
      <radialGradient id="${id}-cire-haut" cx="50%" cy="10%" r="70%">
        <stop offset="0" stop-color="#fff4c8" stop-opacity=".95"/><stop offset=".5" stop-color="#ffd27a" stop-opacity=".35"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${id}-flamme" cx="50%" cy="78%" r="70%">
        <stop offset="0" stop-color="#fffef6"/><stop offset=".3" stop-color="#fff3b0"/><stop offset=".62" stop-color="#ffc44d"/>
        <stop offset=".9" stop-color="#ff8a1e" stop-opacity=".85"/><stop offset="1" stop-color="#ff6a00" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${id}-jute" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#6e5230"/><stop offset=".5" stop-color="#c9a46c"/><stop offset="1" stop-color="#6e5230"/>
      </linearGradient>
      <clipPath id="${id}-corps"><path d="M-190 -43 L190 -43 A16 43 0 0 1 190 43 L-190 43 Z"/></clipPath>
    </defs>

    <!-- table en bois : planches en biais, veines, joints -->
    <g transform="rotate(-18 256 256)">
      <rect x="-200" y="-200" width="912" height="912" filter="url(#${id}-bois)"/>
      <g stroke="#120a04" stroke-width="3" opacity=".75">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<line x1="-200" y1="${-120 + i * 128}" x2="712" y2="${-120 + i * 128}"/>`).join("")}</g>
      <g stroke="#e0a76a" stroke-width="1" opacity=".12">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<line x1="-200" y1="${-117 + i * 128}" x2="712" y2="${-117 + i * 128}"/>`).join("")}</g>
    </g>
    <rect width="512" height="512" fill="#0d0703" opacity=".35"/>
    <rect width="512" height="512" fill="url(#${id}-lumiere)" class="scene-lumiere"/>

    <!-- ombre de la bougie -->
    <ellipse cx="190" cy="196" rx="62" ry="16" fill="#000" opacity=".55" filter="url(#${id}-flou8)" transform="rotate(28 190 196)"/>

    <g transform="translate(${ROULEAU.cx} ${ROULEAU.cy}) rotate(${ROULEAU.angle})">
      <!-- ombre de la feuille et du rouleau sur la table (la bougie éclaire d'en haut à gauche) -->
      <polygon points="${bordFeuille()}" fill="#000" opacity=".5" transform="translate(10 14)" filter="url(#${id}-flou8)"/>
      <!-- feuille à plat, froissée -->
      <g filter="url(#${id}-dechire)"><polygon points="${bordFeuille()}" fill="#cbb487" filter="url(#${id}-froisse)"/></g>
      <polygon points="${bordFeuille()}" fill="#7a5a2a" opacity=".1"/>
      ${plis(34, 380, 260, 61)}
      <ellipse cx="10" cy="56" rx="205" ry="18" fill="#2a1a0a" opacity=".55" filter="url(#${id}-flou8)"/>
      <!-- rouleau -->
      <g filter="url(#${id}-dechire)">
        <path d="M-190 -43 L190 -43 A16 43 0 0 1 190 43 L-190 43 Z" fill="url(#${id}-cyl)" filter="url(#${id}-froisse)"/>
      </g>
      <g clip-path="url(#${id}-corps)">
        <!-- bord libre de la dernière couche -->
        <path d="M-70 -44 C -62 -15, -68 15, -54 44 L -40 44 C -54 15, -48 -15, -56 -44 Z" fill="#3d2a12" opacity=".35" filter="url(#${id}-flou3)"/>
        <path d="M-70 -44 C -62 -15, -68 15, -54 44" fill="none" stroke="#fff7e0" stroke-width="1.6" opacity=".8"/>
        ${plis(22, 360, 80, 77)}
        <!-- taches de vieillissement -->
        <g fill="#8a6430" opacity=".18">${Array.from({ length: 9 }, () => `<ellipse cx="${(-170 + r() * 350).toFixed(0)}" cy="${(-30 + r() * 60).toFixed(0)}" rx="${(4 + r() * 12).toFixed(0)}" ry="${(2 + r() * 5).toFixed(0)}"/>`).join("")}</g>
      </g>
      <!-- bout du rouleau : couches en spirale et cœur creux -->
      <g filter="url(#${id}-dechire)">
        <ellipse cx="-190" cy="0" rx="17" ry="43" fill="url(#${id}-bout)"/>
        ${spirale}
        <ellipse cx="-190" cy="0" rx="4.5" ry="10" fill="#140b04"/>
        <ellipse cx="-190" cy="0" rx="17" ry="43" fill="none" stroke="#5c4120" stroke-width="1.2" opacity=".7"/>
      </g>
      <!-- ficelle de jute, nœud et brins qui pendent sur la feuille -->
      <g fill="none" stroke="url(#${id}-jute)" stroke-width="4.5" stroke-linecap="round">
        ${tourDeFicelle(70)}${tourDeFicelle(78)}
        <path d="M76 42 C 74 58, 66 66, 58 82"/><path d="M80 42 C 86 58, 96 64, 100 80"/>
      </g>
      <g fill="none" stroke="#4a361c" stroke-width="1" stroke-dasharray="2 3" opacity=".7">
        ${tourDeFicelle(70)}${tourDeFicelle(78)}<path d="M76 42 C 74 58, 66 66, 58 82"/><path d="M80 42 C 86 58, 96 64, 100 80"/>
      </g>
      <ellipse cx="77" cy="42" rx="7" ry="5" fill="#a8844f" stroke="#5a4222" stroke-width="1"/>
    </g>

    <!-- bougie -->
    <g>
      <path d="M85 80 L85 188 Q125 206 165 188 L165 80 Z" fill="url(#${id}-cire)"/>
      <path d="M85 80 L85 188 Q125 206 165 188 L165 80 Z" fill="url(#${id}-cire-haut)"/>
      <path d="M148 84 C 150 100, 146 112, 149 124 C 152 120, 154 104, 155 86 Z" fill="#ffe7ad" opacity=".7"/>
      <ellipse cx="125" cy="80" rx="40" ry="9" fill="#ffe8b0"/>
      <ellipse cx="125" cy="81" rx="31" ry="6" fill="#f7c66b" opacity=".8"/>
      <path d="M124 80 Q 123 72 126 66" stroke="#2a1a0c" stroke-width="2" fill="none"/>
      <g class="scene-flamme">
        <ellipse cx="125" cy="46" rx="44" ry="56" fill="#ffb347" opacity=".35" filter="url(#${id}-flou8)" class="scene-halo"/>
        <path d="M125 14 C 135 32, 138 50, 125 70 C 112 50, 115 32, 125 14 Z" fill="url(#${id}-flamme)"/>
        <ellipse cx="125.5" cy="62" rx="3.5" ry="6" fill="#6aa8ff" opacity=".45"/>
      </g>
    </g>
    <rect width="512" height="512" fill="url(#${id}-vignette)" pointer-events="none"/>`,
    { viewBox: "0 0 512 512", class: "parchemin-scene-svg", "aria-hidden": "true" });
}
function sceneFermee(id, cachet) {
  const s = versScene(SCEAU_LOCAL);
  const l = 24, h = l * 1.25; // taille du bouton (le sceau SVG fait 200 × 250, son disque est centré à 40,8 % de la hauteur)
  cachet.style.cssText = `left:${(s.x / 5.12 - l / 2).toFixed(2)}%;top:${(s.y / 5.12 - h * 0.408).toFixed(2)}%;width:${l}%;height:${h}%`;
  return el("div", { className: "parchemin-scene", role: "img", "aria-label": "Un parchemin roulé, noué d'une ficelle et scellé à la cire rouge, posé sur une table en bois près d'une bougie." },
    sceneScellee(id), cachet);
}

let compteur = 0;
const mouvementReduit = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Le parchemin. Avec { ferme: true }, il apparaît roulé et scellé : un clic sur le sceau le brise
 * et le parchemin se déroule (onOuvert est appelé à la fin).
 */
export function parchemin({ ferme = false, onOuvert } = {}) {
  const id = "pch" + (++compteur);
  const [premier, ...suite] = SOLILOQUE;
  const encre = `filter:url(#${id}-encre)`;
  const feuille = el("div", { className: "parchemin-feuille" },
    papier(id),
    el("div", { className: "parchemin-pates", "aria-hidden": "true" },
      el("span", { style: "top:31%;right:9%;width:3.2rem" }, pate(id, 31, 9)),
      el("span", { style: "top:64%;left:3%;width:2rem" }, pate(id, 57, 6)),
      el("span", { style: "top:5%;right:22%;width:1.4rem" }, pate(id, 73, 4))),
    el("div", { className: "parchemin-texte", lang: "en", style: encre },
      el("p", { className: "parchemin-vers premier" }, el("span", { className: "lettrine" }, premier.charAt(0)), premier.slice(1)),
      ...suite.map((v) => el("p", { className: "parchemin-vers" }, v)),
      el("p", { className: "parchemin-ornement", "aria-hidden": "true" }, "❦"),
      ...ADIEU.map((v) => el("p", { className: "parchemin-vers" }, v))),
    el("div", { className: "parchemin-pied" },
      el("div", { className: "parchemin-signature", style: encre },
        el("span", { className: "parchemin-nom" }, MAGICIEN.nom),
        paraphe(),
        el("span", { className: "parchemin-titre", lang: "en" }, MAGICIEN.titre)),
      sceau(id)));
  const figure = el("figure", { className: "parchemin", id: "parchemin" },
    el("div", { className: "parchemin-rouleau haut", "aria-hidden": "true" }),
    el("div", { className: "parchemin-deroule" }, feuille),
    el("div", { className: "parchemin-rouleau bas", "aria-hidden": "true" }));
  if (!ferme) return figure;
  const deroule = figure.querySelector(".parchemin-deroule");

  // Roulé et scellé : le sceau est un bouton ; brisé, il tombe en deux morceaux puis le parchemin se déroule
  figure.classList.add("ferme");
  deroule.style.height = "0px";
  deroule.setAttribute("aria-hidden", "true");
  const moitie = (cote) => el("span", { className: `cachet-moitie ${cote}` }, sceau(id + cote));
  const cachet = el("button", { className: "parchemin-cachet", type: "button", "aria-label": "Briser le sceau et dérouler le parchemin", title: "Briser le sceau" },
    moitie("g"), moitie("d"), el("span", { className: "cachet-fissure", "aria-hidden": "true" }));
  const roule = el("div", { className: "parchemin-roule" }, sceneFermee(id + "s", cachet));
  figure.prepend(roule);
  const fin = () => {
    figure.classList.remove("ouverture");
    deroule.style.height = "";
    deroule.removeAttribute("aria-hidden");
    roule.remove();
    if (onOuvert) onOuvert();
  };
  cachet.addEventListener("click", () => {
    if (cachet.disabled) return;
    cachet.disabled = true;
    if (mouvementReduit()) { figure.classList.remove("ferme"); fin(); return; }
    roule.classList.add("brise");
    setTimeout(() => roule.classList.add("part"), 1100);
    setTimeout(() => {
      figure.classList.replace("ferme", "ouverture");
      const h = feuille.offsetHeight;
      requestAnimationFrame(() => { deroule.style.height = h + "px"; });
      let fini = false;
      const terminer = () => { if (!fini) { fini = true; fin(); } };
      deroule.addEventListener("transitionend", (e) => { if (e.target === deroule && e.propertyName === "height") terminer(); });
      setTimeout(terminer, 4200); // filet de sécurité
    }, 1600);
  });
  return figure;
}
