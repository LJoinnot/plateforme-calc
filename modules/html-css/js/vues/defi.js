// vues/defi.js (HTML et CSS) — Défi d'une carte : un mini-projet dans l'éditeur web, corrigé par le serveur.
// Réussi, la carte devient shiny (enregistré dans le classeur). Le navigateur ne connaît pas les valeurs attendues.
import { el, notifier, chargerCss } from "../../../../noyau/js/outils.js";
import { appeler } from "../../../../noyau/js/api.js";
import { album } from "../../../../noyau/js/boosters.js";
import { recto } from "../../../../noyau/js/carte-ui.js";
import { EditeurWeb } from "../editeur.js";

export async function vueDefi(id) {
  await chargerCss("modules/html-css/css/web.css");
  const etat = album.etat() || await album.charger();
  const c = etat && etat.cartes.find((x) => x.id === id && x.app === "web");
  if (!c || !c.defi) throw new Error("Cette carte n'est pas encore dans ton album.");
  const possession = etat.collection[c.id];
  const deja = possession && possession.shiny;

  const noeud = el("div", { className: "exercice exercice-web mode-entrainement defi", id: "vueDefi" });
  const hote = el("div", { className: "exercice-editeur", id: "exerciceEditeur" });
  const retour = el("div", { className: "retour-correction", id: "retourDefi", "aria-live": "polite" });
  const verifier = el("button", { className: "bouton principal", type: "button", id: "verifierDefi" }, "Vérifier");
  const recommencer = el("button", { className: "bouton secondaire", type: "button", id: "recommencerDefi" }, "Recommencer");
  const listeTaches = el("ol", { className: "liste-taches liste-taches-web", id: "listeTaches" },
    ...c.defi.taches.map((t) => el("li", { dataset: { tache: t.id } }, el("span", { className: "tache-texte" }, t.consigne))));
  noeud.append(
    el("div", { className: "exercice-entete" },
      el("a", { className: "retour", href: "#/web/album" }, "← Album HTML et CSS"),
      el("span", { className: "pastille pastille-entrainement" }, "Défi de carte · aucun effet sur les points"),
      el("h1", {}, "🎯 " + c.nom)),
    el("div", { className: "exercice-web-corps" },
      el("section", { className: "carte consigne consigne-web", id: "consigneDefi" },
        el("div", { className: "defi-carte" }, recto(c, { shiny: deja, taille: "petite" })),
        el("h2", {}, "Défi"), el("p", {}, c.defi.consigne),
        listeTaches,
        el("p", { className: "petit" }, deja ? "Tu as déjà réussi ce défi : ta carte est shiny. Tu peux t'entraîner encore." : "Réussis-le pour rendre ta carte shiny ✨."),
        el("details", {}, el("summary", {}, "Revoir la théorie"), el("p", {}, c.theorie)),
        el("div", { className: "actions" }, verifier, recommencer),
        retour),
      hote));

  let editeur = null;
  async function corriger() {
    verifier.disabled = true; verifier.textContent = "Correction…";
    try {
      const r = await appeler("carte.defi", { carteId: c.id, projet: editeur.valeurs().projet });
      if (r.album) album.mettreAJour(r.album);
      retour.innerHTML = "";
      r.resultats.forEach((x) => { const li = listeTaches.querySelector(`[data-tache="${x.id}"]`); if (li) li.className = x.ok ? "tache-ok" : "tache-faux"; });
      if (r.valide) {
        retour.append(el("p", { className: "bilan bilan-ok", id: "defiReussi" }, r.shiny ? "✨ Défi réussi : ta carte est maintenant SHINY !" : "✔ Défi réussi !"));
        if (r.shiny) { const zone = noeud.querySelector(".defi-carte"); zone.replaceChildren(recto(c, { shiny: true, taille: "petite" })); zone.classList.add("eclat-shiny"); notifier(`✨ ${c.nom} est shiny !`, "succes"); }
      } else {
        retour.append(el("p", { className: "bilan bilan-ko" }, "Pas encore : regarde les conseils et réessaie."));
        r.resultats.filter((x) => !x.ok).forEach((x) => {
          const n = c.defi.taches.findIndex((t) => t.id === x.id) + 1;
          retour.append(el("div", { className: "conseil" }, el("strong", {}, `Consigne ${n || "?"} : `), el("span", {}, x.message || "à revoir")));
        });
      }
    } catch (e) { notifier(e.message, "erreur"); }
    finally { verifier.disabled = false; verifier.textContent = "Vérifier"; }
  }
  verifier.addEventListener("click", corriger);
  recommencer.addEventListener("click", () => { editeur.remplacerTout(c.defi.projet); retour.innerHTML = ""; listeTaches.querySelectorAll("li").forEach((li) => (li.className = "")); });

  return {
    noeud,
    async apresAffichage() {
      editeur = await EditeurWeb.creer(hote, { projet: c.defi.projet, medias: c.defi.medias || {}, arborescence: true });
    },
    quitter() { if (editeur) editeur.detruire(); },
  };
}
