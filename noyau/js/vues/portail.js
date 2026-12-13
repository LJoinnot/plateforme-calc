// vues/portail.js — Menu de départ de la plateforme : la carte stellaire (une planète par module du registre
// modules/modules.json, voir carte-stellaire.js).
// actif   : planète en couleurs, cliquable (entree = route interne « #/… » ou page du module)
// autres  : planète grisée et verrouillée « Bientôt » ; le professeur peut ouvrir l'aperçu si « apercu » est rempli
import { el, chargerJson } from "../outils.js";
import { session } from "../session.js";
import { carteStellaire } from "../carte-stellaire.js";
import { academie } from "../academie.js";

export async function vuePortail() {
  const u = session.get();
  const prof = u.role === "prof";
  const registre = await chargerJson("modules/modules.json");
  const noeud = el("div", { className: "portail", id: "vuePortail" });
  noeud.append(el("h1", {}, prof ? "🛰️ Centre de contrôle (espace enseignant)" : `🛰️ Centre de contrôle · Bonjour ${u.prenom} !`));
  noeud.append(el("p", { className: "sous-titre" }, "Choisis la planète où tu veux t'entraîner. Les planètes grises arrivent bientôt."));

  const carte = carteStellaire(registre, { prof });
  noeud.append(carte.noeud);

  // Easter egg final : un parchemin scellé apparaît sur la carte quand l'élève a tout en shiny (Parchemin.gs)
  const secret = el("a", { className: "parchemin-secret", href: "#/parchemin", id: "lienParchemin", hidden: true, title: "Un parchemin scellé…", "aria-label": "Un parchemin scellé est apparu" }, "📜");
  carte.noeud.append(secret);
  const montrer = (e) => { secret.hidden = !(e && e.parchemin); };
  const desabonner = academie.abonner(montrer);
  montrer(academie.etat());
  academie.charger();

  // Motivation collective : le vaisseau de la classe (Equipage.gs)
  noeud.append(el("div", { className: "raccourcis" },
    el("a", { className: "carte raccourci raccourci-equipage", href: "#/equipage", id: "lienEquipage" },
      el("strong", {}, "🚀 Pont de commandement"),
      el("span", {}, prof ? "Vaisseaux des classes, pluie de météores" : "Le vaisseau de ta classe, la mission de la semaine"))));

  // L'album et les résultats appartiennent à chaque module (le CMD a les siens) : ils sont dans le module, pas ici.
  if (prof) noeud.append(el("div", { className: "raccourcis" },
    el("a", { className: "carte raccourci", href: "#/prof" }, el("strong", {}, "⚙️ Panneau enseignant"), el("span", {}, "Élèves, épreuves, publication"))));
  return { noeud, apresAffichage: () => carte.demarrer(), quitter: () => { carte.arreter(); desabonner(); } };
}
