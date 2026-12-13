// vues/parchemin.js — Easter egg final (#/parchemin) : le parchemin scellé de Shadowheart.
// Le serveur (Parchemin.gs) ne donne le texte qu'aux élèves qui ont TOUTES les cartes shiny de TOUS les albums.
// Tant qu'il est scellé, la page ne révèle rien.
import { el } from "../outils.js";
import { appeler, ErreurApi } from "../api.js";
import { parchemin } from "../parchemin.js";

export async function vueParchemin() {
  const noeud = el("div", { className: "page-parchemin", id: "vueParchemin" });
  noeud.append(el("a", { className: "retour", href: "#/accueil" }, "← Carte stellaire"));
  let r;
  try { r = await appeler("parchemin.etat", {}, { essais: 1 }); }
  catch (err) { noeud.append(el("p", { className: "carte message-erreur" }, err instanceof ErreurApi ? err.message : "Impossible de joindre l'Académie.")); return { noeud }; }
  if (!r.debloque) {
    noeud.append(el("div", { className: "parchemin-vide" }, el("p", {}, "🌌"), el("p", {}, "Il n'y a rien ici… pour l'instant.")));
    return { noeud };
  }
  noeud.append(
    el("p", { className: "parchemin-invite" }, r.prof ? "Aperçu enseignant : seuls les élèves qui ont toutes les cartes shiny de tous les modules voient ce parchemin." : "Toutes les cartes, toutes en shiny. Le sceau ne se brise que pour l'élite."),
    parchemin(r.texte, { ferme: true }));
  return { noeud };
}
