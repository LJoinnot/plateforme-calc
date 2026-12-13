// navigation.js — Le bouton unique pour revenir au « Centre de contrôle » (la carte stellaire, #/accueil),
// le même dans toutes les pages et tous les modules (le CMD a sa copie en CSS, même apparence).
import { el } from "./outils.js";

export const CENTRE = { href: "#/accueil", texte: "Centre de contrôle", icone: "🛰️" };

export function boutonCentre() {
  return el("a", { className: "bouton-centre", href: CENTRE.href, title: "Revenir au centre de contrôle (carte stellaire)" },
    el("span", { className: "bouton-centre-icone", "aria-hidden": "true" }, CENTRE.icone),
    el("span", {}, CENTRE.texte));
}
