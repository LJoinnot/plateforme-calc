// vitesse-demo.js — Vitesse des démonstrations animées (leçons de tous les modules, exemples des cartes).
// Un seul réglage pour toute la plateforme, gardé sur le PC (localStorage) ; il s'applique aussi pendant une démo en cours.
// Les pauses des démonstrations passent par attendreDemo(ms) : ms × facteur de la vitesse choisie.
import { el } from "./outils.js";

const CLE = "plateforme-calc:vitesse-demo";
export const VITESSES = [
  { id: "tres-lente", nom: "Très lente", icone: "🐌", facteur: 2.5 },
  { id: "lente", nom: "Lente", icone: "🐢", facteur: 1.6 },
  { id: "normale", nom: "Normale", icone: "▶", facteur: 1 },
  { id: "rapide", nom: "Rapide", icone: "🐇", facteur: 0.6 },
];
const PAR_DEFAUT = "normale";

export function vitesseDemo() {
  let v = PAR_DEFAUT;
  try { v = localStorage.getItem(CLE) || PAR_DEFAUT; } catch (e) { /* stockage indisponible */ }
  return VITESSES.some((x) => x.id === v) ? v : PAR_DEFAUT;
}
export function facteurDemo() { return VITESSES.find((x) => x.id === vitesseDemo()).facteur; }
export function choisirVitesseDemo(id) {
  if (!VITESSES.some((x) => x.id === id)) return;
  try { localStorage.setItem(CLE, id); } catch (e) { /* ignore */ }
  document.querySelectorAll(".reglage-vitesse").forEach((r) => majReglage(r));
}
/** Pause de démonstration, adaptée à la vitesse choisie. */
export function attendreDemo(ms) { return new Promise((ok) => setTimeout(ok, Math.max(0, ms) * facteurDemo())); }

function majReglage(r) {
  const v = vitesseDemo();
  r.querySelectorAll("button").forEach((b) => { const on = b.dataset.vitesse === v; b.classList.toggle("actif", on); b.setAttribute("aria-pressed", String(on)); });
}
/** Petit sélecteur « Vitesse : 🐌 🐢 ▶ 🐇 » à placer à côté du bouton « Lancer la démonstration ». */
export function reglageVitesse() {
  const r = el("div", { className: "reglage-vitesse", role: "group", "aria-label": "Vitesse de la démonstration" },
    el("span", { className: "reglage-vitesse-titre" }, "Vitesse"),
    ...VITESSES.map((x) => el("button", { type: "button", className: "reglage-vitesse-choix", title: "Vitesse " + x.nom.toLowerCase(), dataset: { vitesse: x.id }, onclick: () => choisirVitesseDemo(x.id) },
      el("span", { "aria-hidden": "true" }, x.icone), el("span", { className: "reglage-vitesse-nom" }, x.nom))));
  majReglage(r);
  return r;
}
