// musique.js — Musique d'ambiance douce, fabriquée en direct par le navigateur (Web Audio) : aucun fichier audio,
// donc libre de droits et sans téléchargement. Même principe que la musique d'AstroCMD.
//
// Trois réglages : « douce » (par défaut : les élèves écoutent au casque), « normale », « coupée ».
// Le réglage est retenu pour l'élève sur ce PC. Les navigateurs interdisent le son avant un premier clic ou une
// première touche : la musique démarre donc à la première action de l'élève.
// Aucune musique pendant les formatifs et les sommatifs (main.js choisit l'ambiance de chaque page).
import { el } from "./outils.js";
import { session } from "./session.js";
import { academie } from "./academie.js";

const VOLUMES = { douce: 0.07, normale: 0.16, coupee: 0 };
const SUIVANT = { douce: "normale", normale: "coupee", coupee: "douce" };
const LIBELLES = { douce: "♪ Musique douce", normale: "♪ Musique normale", coupee: "🔇 Musique coupée" };

// Ambiances : gamme (fréquences en Hz), suite d'accords (indices dans la gamme), tempo des accords et des notes.
const AMBIANCES = {
  // Tableur : nappes lentes, quelques notes de cloche espacées, pas de percussions.
  "station-calme": {
    gamme: [130.81, 146.83, 164.81, 196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
    accords: [[0, 2, 4, 7], [3, 5, 7, 9], [1, 4, 6, 8], [4, 6, 8, 10]],
    dureeAccord: 8, notesParAccord: 3, filtre: 900,
  },
  // HTML/CSS : un peu plus vivant, toujours doux.
  "atelier-orbital": {
    gamme: [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33],
    accords: [[0, 2, 4, 6], [3, 5, 7, 8], [1, 3, 5, 7], [4, 6, 8, 9]],
    dureeAccord: 6, notesParAccord: 5, filtre: 1300,
  },
  // Le matériel : pulsations lentes et chaudes, comme une forge au repos.
  "forge-douce": {
    gamme: [110.0, 123.47, 146.83, 164.81, 196.0, 220.0, 246.94, 293.66, 329.63, 392.0],
    accords: [[0, 2, 4, 6], [1, 3, 5, 7], [2, 4, 6, 8], [0, 3, 5, 7]],
    dureeAccord: 7, notesParAccord: 3, filtre: 800, forme: "triangle",
  },
  // Logiciels et systèmes : nappes aériennes, notes cristallines espacées.
  "flux-systeme": {
    gamme: [155.56, 174.61, 207.65, 233.08, 261.63, 311.13, 349.23, 415.3, 466.16, 523.25],
    accords: [[0, 2, 4, 6], [3, 5, 7, 8], [1, 3, 5, 7], [2, 4, 6, 9]],
    dureeAccord: 8, notesParAccord: 4, filtre: 1100,
  },
  // Utiliser le clavier : petites notes pincées régulières, comme des touches qu'on frappe doucement.
  "touches-lunaires": {
    gamme: [130.81, 146.83, 164.81, 196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0],
    accords: [[0, 2, 4, 7], [1, 3, 5, 8], [2, 4, 6, 9], [0, 3, 5, 7]],
    dureeAccord: 6, notesParAccord: 6, filtre: 950, forme: "triangle", arpege: true,
  },
  // Traitement de texte : nappe lente et feutrée, pour se concentrer sur l'écriture.
  "plume-calme": {
    gamme: [98.0, 110.0, 130.81, 146.83, 164.81, 196.0, 220.0, 261.63, 293.66, 329.63],
    accords: [[0, 2, 4, 6], [2, 4, 6, 8], [1, 3, 5, 7], [0, 3, 6, 9]],
    dureeAccord: 9, notesParAccord: 3, filtre: 700,
  },
  // Présentations : arpège lumineux et posé, comme un projecteur qui s'allume.
  "projecteur-doux": {
    gamme: [110.0, 123.47, 146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99],
    accords: [[0, 2, 4, 7], [1, 4, 6, 8], [2, 4, 7, 9], [0, 3, 5, 8]],
    dureeAccord: 7, notesParAccord: 4, filtre: 1000, arpege: true,
  },
  // Ambiances de la boutique de Bot-7
  "lofi-lunaire": {
    gamme: [110.0, 130.81, 146.83, 164.81, 196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0],
    accords: [[0, 2, 4, 6], [3, 5, 6, 8], [1, 3, 5, 7], [2, 4, 6, 9]],
    dureeAccord: 5, notesParAccord: 4, filtre: 700, forme: "triangle",
  },
  "nebuleuse": {
    gamme: [98.0, 116.54, 130.81, 146.83, 174.61, 196.0, 233.08, 261.63, 293.66, 349.23, 392.0],
    accords: [[0, 3, 5, 8], [2, 4, 7, 9], [1, 3, 6, 8], [0, 4, 5, 10]],
    dureeAccord: 10, notesParAccord: 2, filtre: 650,
  },
  "retro-8bits": {
    gamme: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99],
    accords: [[0, 2, 4], [3, 5, 7], [1, 4, 6], [2, 4, 8]],
    dureeAccord: 4, notesParAccord: 8, filtre: 1600, forme: "square", arpege: true,
  },
  // --- Galaxie des 4e : vraies boucles 8 bits (chiptune) — mélodie en créneau, basse en triangle, arpège, petit « tchk » de bruit.
  // chip : { tempo (noires/min), melodies: [16 pas par mesure : indice dans la gamme ou -1], basse: [indices], bruit: [0/1] }
  "pixel-orbite": { // Programmation par blocs : joyeux, majeur
    gamme: [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25],
    accords: [[0, 2, 4], [3, 5, 7], [4, 6, 8], [0, 2, 4]], filtre: 2400,
    chip: { tempo: 112, basse: [0, 3, 4, 0],
      melodies: [[4, -1, 4, 5, 4, -1, 2, -1, 0, -1, 2, 4, 5, -1, -1, -1], [5, -1, 7, -1, 5, 4, -1, 3, 2, -1, 3, 5, 4, -1, -1, -1], [4, 5, 7, -1, 8, -1, 7, 5, 4, -1, 2, -1, 4, -1, -1, -1], [2, -1, 1, -1, 2, 4, -1, 2, 0, -1, -1, -1, 0, -1, -1, -1]],
      bruit: [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1] } },
  "code-cosmique": { // Python de l'éditeur : mineur, posé
    gamme: [220.0, 246.94, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25],
    accords: [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]], filtre: 2000,
    chip: { tempo: 100, basse: [0, 5, 3, 4],
      melodies: [[7, -1, -1, 4, -1, 7, 9, -1, 7, -1, 4, -1, 2, -1, -1, -1], [5, -1, 7, -1, 9, -1, 7, 5, 4, -1, -1, -1, 2, 4, -1, -1], [3, -1, 5, -1, 7, -1, 5, 3, 2, -1, 0, -1, 2, -1, -1, -1], [4, -1, 6, -1, 8, -1, 6, -1, 4, -1, -1, -1, -1, -1, -1, -1]],
      bruit: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0] } },
  "serpent-stellaire": { // Python : dorien, ondulant comme un serpent
    gamme: [146.83, 164.81, 174.61, 196.0, 220.0, 246.94, 261.63, 293.66, 329.63, 349.23],
    accords: [[0, 2, 4], [3, 5, 7], [1, 3, 5], [4, 6, 8]], filtre: 2200,
    chip: { tempo: 96, basse: [0, 3, 1, 4],
      melodies: [[7, 8, 7, -1, 4, -1, 5, 4, 2, -1, 4, -1, 7, -1, -1, -1], [8, -1, 9, 8, 7, -1, 5, -1, 3, -1, 5, -1, 7, -1, -1, -1], [5, 4, 5, -1, 7, -1, 4, -1, 1, -1, 2, 4, 5, -1, -1, -1], [6, -1, 5, -1, 4, -1, 2, -1, 4, -1, -1, -1, -1, -1, -1, -1]],
      bruit: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0] } },
  "bouclier-quantique": { // Sécurité : mineur, tendu mais calme (mission d'infiltration)
    gamme: [164.81, 185.0, 196.0, 220.0, 246.94, 261.63, 293.66, 329.63, 369.99, 392.0],
    accords: [[0, 2, 4], [5, 7, 9], [2, 4, 6], [4, 6, 8]], filtre: 1800,
    chip: { tempo: 88, basse: [0, 5, 2, 4],
      melodies: [[7, -1, -1, -1, 6, -1, 7, -1, 4, -1, -1, -1, -1, -1, -1, -1], [9, -1, -1, 7, -1, -1, 6, -1, 5, -1, -1, -1, 4, -1, -1, -1], [4, -1, 5, -1, 6, -1, 7, -1, 6, -1, 4, -1, 2, -1, -1, -1], [6, -1, 4, -1, 3, -1, 4, -1, -1, -1, -1, -1, -1, -1, -1, -1]],
      bruit: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0] } },
  "nebuleuse-reseau": { // Réseau (6e) : majeur, entraînant, arpèges « transmission de données »
    gamme: [196.0, 220.0, 246.94, 261.63, 293.66, 329.63, 369.99, 392.0, 440.0, 493.88],
    accords: [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]], filtre: 2600,
    chip: { tempo: 116, basse: [0, 5, 3, 4],
      melodies: [[7, 9, 7, -1, 4, -1, 7, -1, 9, 8, 7, -1, 4, -1, -1, -1], [5, -1, 7, 9, -1, 7, 5, -1, 4, -1, 5, -1, 7, -1, -1, -1], [3, 5, 7, -1, 8, -1, 7, 5, 3, -1, 5, -1, 3, -1, -1, -1], [4, -1, 6, -1, 8, 9, 8, -1, 6, -1, 4, -1, 4, -1, -1, -1]],
      bruit: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1] } },
};
// Les boucles 8 bits ont la durée d'une mesure de 16 doubles-croches
Object.values(AMBIANCES).forEach((a) => { if (a.chip) a.dureeAccord = 16 * 60 / a.chip.tempo / 4; });
// Ambiance par défaut de chaque contexte (si l'élève n'a pas choisi la sienne dans la boutique)
const PAR_DEFAUT = { tableur: "station-calme", web: "atelier-orbital", materiel: "forge-douce", logiciels: "flux-systeme", clavier: "touches-lunaires", "traitement-texte": "plume-calme", presentations: "projecteur-doux", boutique: "station-calme",
  blocs: "pixel-orbite", "python-editeur": "code-cosmique", python: "serpent-stellaire", securite: "bouclier-quantique",
  reseau: "nebuleuse-reseau" };

let ctx = null, sortie = null, filtre = null, echo = null;
let ambianceVoulue = null, ambianceJouee = null, minuteur = null, pas = 0;
const abonnes = new Set();

function cle() { const u = session.get(); return `plateforme-calc:${u ? u.idLocal : "anonyme"}:musique`; }
function reglage() { try { return VOLUMES[localStorage.getItem(cle())] !== undefined ? localStorage.getItem(cle()) : "douce"; } catch (e) { return "douce"; } }

function preparer() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  sortie = ctx.createGain();
  sortie.gain.value = 0;
  sortie.connect(ctx.destination);
  filtre = ctx.createBiquadFilter();
  filtre.type = "lowpass";
  filtre.frequency.value = 1000;
  filtre.connect(sortie);
  // Écho léger : donne de l'espace (« station spatiale ») sans fichier de réverbération.
  echo = ctx.createDelay(1.5);
  echo.delayTime.value = 0.45;
  const retour = ctx.createGain();
  retour.gain.value = 0.35;
  echo.connect(retour); retour.connect(echo); echo.connect(filtre);
  return true;
}

function note(freq, debut, duree, volume, forme = "sine", versEcho = false) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = forme;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, debut);
  g.gain.linearRampToValueAtTime(volume, debut + Math.min(1.5, duree * 0.3));
  g.gain.linearRampToValueAtTime(0, debut + duree);
  o.connect(g);
  g.connect(filtre);
  if (versEcho) g.connect(echo);
  o.start(debut);
  o.stop(debut + duree + 0.05);
}

let bruitTampon = null;
function tchk(debut, volume) { // petit coup de bruit blanc (charleston 8 bits)
  if (!bruitTampon) {
    bruitTampon = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.05), ctx.sampleRate);
    const d = bruitTampon.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  }
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = bruitTampon; g.gain.value = volume;
  s.connect(g); g.connect(filtre); s.start(debut);
}
function puce(freq, debut, duree, volume, forme) { // note 8 bits : attaque sèche, pas de fondu lent
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = forme; o.frequency.value = freq;
  g.gain.setValueAtTime(volume, debut); g.gain.setValueAtTime(volume, debut + duree * 0.8); g.gain.linearRampToValueAtTime(0, debut + duree);
  o.connect(g); g.connect(filtre);
  o.start(debut); o.stop(debut + duree + 0.02);
}
function jouerMesureChip(a, t, mesure) {
  const c = a.chip, pasDuree = 60 / c.tempo / 4, accord = a.accords[mesure % a.accords.length];
  const mel = c.melodies[mesure % c.melodies.length], racine = a.gamme[c.basse[mesure % c.basse.length]] / 2;
  for (let i = 0; i < 16; i++) {
    const d = t + i * pasDuree;
    if (i % 4 === 0) puce(racine, d, pasDuree * 3, 0.22, "triangle");               // basse sur les temps
    if (i % 4 === 2) puce(racine * 1.5, d, pasDuree * 1.5, 0.12, "triangle");       // contre-temps (quinte)
    if (mel[i] >= 0) puce(a.gamme[mel[i]] * 2, d, pasDuree * (mel[i + 1] === -1 ? 1.8 : 0.9), 0.05, "square");
    else puce(a.gamme[accord[i % accord.length]] * 4, d, pasDuree * 0.4, 0.012, "square"); // arpège très discret
    if (c.bruit[i]) tchk(d, 0.05);
  }
}

function jouerMesure() {
  const a = AMBIANCES[ambianceJouee];
  if (!a || !ctx) return;
  const t = ctx.currentTime + 0.05;
  const accord = a.accords[pas % a.accords.length];
  pas++;
  if (a.chip) { jouerMesureChip(a, t, pas - 1); return; }
  // Nappe : chaque note de l'accord, très lente, une octave plus bas pour la première
  accord.forEach((i, k) => note(a.gamme[i] / (k === 0 ? 2 : 1), t, a.dureeAccord + 1.5, k === 0 ? 0.22 : 0.12, k % 2 ? "triangle" : "sine"));
  if (a.arpege) {
    // Petite mélodie de console : arpège de l'accord, très doux
    for (let n = 0; n < a.notesParAccord; n++) note(a.gamme[accord[n % accord.length]] * 2, t + n * (a.dureeAccord / a.notesParAccord), 0.35, 0.025, "square");
    return;
  }
  // Cloches : quelques notes aiguës au hasard, avec écho
  for (let n = 0; n < a.notesParAccord; n++) {
    if (Math.random() < 0.35) continue;
    const i = a.gamme.length - 1 - Math.floor(Math.random() * 6);
    note(a.gamme[i] * 2, t + (n + Math.random() * 0.5) * (a.dureeAccord / a.notesParAccord), 2.2, 0.05, a.forme || "sine", true);
  }
}

function appliquer() {
  const r = reglage();
  const jouer = ambianceVoulue && r !== "coupee";
  if (!jouer) {
    if (ctx && sortie) sortie.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    if (minuteur) { clearInterval(minuteur); minuteur = null; }
    ambianceJouee = null;
    return;
  }
  if (!preparer()) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  sortie.gain.setTargetAtTime(VOLUMES[r], ctx.currentTime, 0.8);
  filtre.frequency.setTargetAtTime(AMBIANCES[ambianceVoulue].filtre, ctx.currentTime, 0.5);
  if (ambianceJouee !== ambianceVoulue) {
    ambianceJouee = ambianceVoulue;
    if (minuteur) clearInterval(minuteur);
    jouerMesure();
    minuteur = setInterval(jouerMesure, AMBIANCES[ambianceJouee].dureeAccord * 1000);
  }
}

// Premier geste de l'élève : le navigateur autorise enfin le son.
function premierGeste() { if (ambianceVoulue) appliquer(); }
["pointerdown", "keydown"].forEach((ev) => window.addEventListener(ev, premierGeste, { capture: true, passive: true }));

// Ambiance choisie par l'élève dans la boutique (enregistrée dans le classeur), sinon celle du contexte.
function choisie(contexte) {
  const e = academie.etat();
  const choix = e && e.reglages && e.reglages.musique;
  return AMBIANCES[choix] ? choix : PAR_DEFAUT[contexte] || contexte;
}
let contexteActuel = null;
academie.abonner(() => { if (contexteActuel) musique.ambiance(contexteActuel); });

export const musique = {
  // contexte (« tableur », « web », « boutique ») ou nom d'ambiance ; null pour le silence (formatif, sommatif, menu…)
  ambiance(contexte) {
    contexteActuel = contexte || null;
    const nom = contexte ? choisie(contexte) : null;
    ambianceVoulue = AMBIANCES[nom] ? nom : null;
    if (ctx || !ambianceVoulue) appliquer();
    abonnes.forEach((f) => f());
  },
  reglage,
  changer() {
    const suivant = SUIVANT[reglage()];
    try { localStorage.setItem(cle(), suivant); } catch (e) { /* ignore */ }
    academie.regler({ volume: suivant }).catch(() => {}); // retenu dans le classeur (autre PC)
    appliquer();
    abonnes.forEach((f) => f());
  },
  arreter() { contexteActuel = null; ambianceVoulue = null; appliquer(); abonnes.forEach((f) => f()); },
};

// Bouton de l'en-tête : visible seulement là où une ambiance joue.
export function boutonMusique() {
  const b = el("button", { type: "button", className: "bouton lien bouton-musique", id: "boutonMusique", title: "Changer le volume de la musique (douce, normale, coupée)" });
  const maj = () => { b.textContent = LIBELLES[reglage()]; b.hidden = !ambianceVoulue; };
  b.addEventListener("click", () => musique.changer());
  abonnes.add(maj);
  maj();
  return { noeud: b, desabonner: () => abonnes.delete(maj) };
}
