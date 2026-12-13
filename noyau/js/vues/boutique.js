// vues/boutique.js — Boutique de Bot-7 (#/boutique) : grade, cristaux, crédits, thèmes et ambiances musicales.
// Un article apparaît quand l'élève a assez de cristaux ; il s'achète avec des crédits ; l'article possédé s'équipe.
import { el, notifier } from "../outils.js";
import { academie } from "../academie.js";
import { musique } from "../musique.js";
import { ErreurApi } from "../api.js";

const ICONES = { theme: "🎨", musique: "🎵" };

export async function vueBoutique() {
  const noeud = el("div", { className: "boutique", id: "vueBoutique" });
  const zone = el("div", {});
  noeud.append(
    el("a", { className: "retour", href: "#/accueil" }, "← Carte stellaire"),
    el("h1", {}, "🛰️ Boutique de Bot-7"),
    el("p", { className: "sous-titre" }, "Les cristaux 💎 prouvent ta maîtrise et débloquent les articles ; les crédits 🪙 servent à les acheter. Rien ici ne change tes notes."),
    zone);

  const dessiner = (e) => {
    zone.innerHTML = "";
    if (!e) { zone.append(el("p", { className: "carte" }, "Connexion à la boutique…")); return; }
    if (!e.prof) {
      const prochain = e.gradeSuivant ? `Prochain grade : ${e.gradeSuivant.nom} à ${e.gradeSuivant.cristaux} 💎` : "Grade maximal atteint !";
      zone.append(el("section", { className: "carte boutique-bilan", id: "bilanAcademie" },
        el("div", { className: "boutique-chiffre" }, el("strong", {}, String(e.cristaux)), el("span", {}, "cristaux 💎")),
        el("div", { className: "boutique-chiffre" }, el("strong", {}, String(e.credits)), el("span", {}, "crédits 🪙")),
        el("div", { className: "boutique-chiffre" }, el("strong", {}, e.grade), el("span", {}, prochain)),
        el("p", { className: "petit boutique-bareme" }, `Gains : entraînement réussi ou formatif validé +${e.bareme.reussite.cristaux} 💎 +${e.bareme.reussite.credits} 🪙 (une fois chacun) · du premier coup +${e.bareme.parfait.credits} 🪙 · défi de carte shiny +${e.bareme.shiny.cristaux} 💎 +${e.bareme.shiny.credits} 🪙 · série de cartes complète +${e.bareme.serie.cristaux} 💎 +${e.bareme.serie.credits} 🪙 · cristal ★ du CMD +${e.bareme.cmdCristal.cristaux} 💎 +${e.bareme.cmdCristal.credits} 🪙.`)));
    } else zone.append(el("p", { className: "carte" }, "Espace enseignant : tout est débloqué pour que tu puisses essayer les thèmes et les musiques."));

    [["theme", "Thèmes de couleurs"], ["musique", "Ambiances musicales"]].forEach(([type, titre]) => {
      const actuel = (e.reglages && e.reglages[type]) || (type === "theme" ? "auralis" : "station-calme");
      const articles = e.boutique.filter((a) => a.type === type);
      zone.append(el("section", { className: "carte" }, el("h2", {}, `${ICONES[type]} ${titre}`),
        el("div", { className: "boutique-grille" }, ...articles.map((a) => {
          const id = a.id.split(":")[1];
          const equipe = id === actuel;
          let action;
          if (!a.visible) action = el("span", { className: "boutique-verrou" }, `🔒 ${a.cristaux} 💎 requis`);
          else if (equipe) action = el("span", { className: "boutique-equipe" }, "✔ Équipé");
          else if (a.possede) action = el("button", { className: "bouton secondaire petit", type: "button", onclick: () => equiper(type, id) }, "Équiper");
          else action = el("button", { className: "bouton principal petit", type: "button", disabled: e.credits < a.prix, title: e.credits < a.prix ? "Pas encore assez de crédits" : "", onclick: () => acheter(a) }, `Acheter · ${a.prix} 🪙`);
          return el("article", { className: `boutique-article ${a.visible ? "" : "verrouille"} ${equipe ? "equipe" : ""}`, dataset: { article: a.id } },
            el("div", { className: `boutique-apercu apercu-${type}-${id}`, "aria-hidden": "true" }, type === "musique" ? "♪" : ""),
            el("strong", {}, a.visible ? a.nom : "???"),
            el("span", { className: "petit" }, a.visible ? a.description : "Gagne des cristaux pour le découvrir."),
            action);
        }))));
    });
  };

  async function acheter(a) {
    try { await academie.acheter(a.id); notifier(`${a.nom} : acheté et équipé !`, "succes"); }
    catch (err) { notifier(err instanceof ErreurApi ? err.message : "Achat impossible.", "erreur"); }
  }
  async function equiper(type, id) {
    try { await academie.regler({ [type]: id }); }
    catch (err) { notifier(err instanceof ErreurApi ? err.message : "Réglage impossible.", "erreur"); }
  }

  const desabonner = academie.abonner(dessiner);
  dessiner(academie.etat());
  academie.charger(true);
  // Écouter l'ambiance choisie dans la boutique
  musique.ambiance("boutique");
  return { noeud, quitter: () => { desabonner(); } };
}
