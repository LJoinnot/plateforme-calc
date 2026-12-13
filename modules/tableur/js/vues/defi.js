// vues/defi.js — Défi d'une carte : un mini-exercice dans le vrai tableur, corrigé par le serveur.
// Réussi, la carte devient shiny (enregistré dans le classeur).
import { el, notifier } from "../../../../noyau/js/outils.js";
import { session } from "../../../../noyau/js/session.js";
import { appeler } from "../../../../noyau/js/api.js";
import { album } from "../../../../noyau/js/boosters.js";
import { recto } from "../../../../noyau/js/carte-ui.js";
import { Tableur } from "../tableur.js";

export async function vueDefi(id, ctx) {
  const etat = album.etat() || await album.charger();
  const c = etat && etat.cartes.find((x) => x.id === id);
  if (!c || !c.defi) throw new Error("Cette carte n'est pas encore dans ton album.");
  const u = session.get();
  const possession = etat.collection[c.id];
  const cellules = c.defi.taches.filter((t) => t.cell && t.type !== "format" && t.type !== "recopie").map((t) => t.cell);
  const aMiseEnForme = c.defi.taches.some((t) => t.type === "format");

  const noeud = el("div", { className: "exercice mode-entrainement defi", id: "vueDefi" });
  const hote = el("div", { className: "exercice-tableur defi-tableur", id: "defiTableur" });
  const retour = el("div", { className: "retour-correction", id: "retourDefi", "aria-live": "polite" });
  const verifier = el("button", { className: "bouton principal", type: "button", id: "verifierDefi" }, "Vérifier");
  const deja = possession && possession.shiny;
  noeud.append(
    el("div", { className: "exercice-entete" },
      el("a", { className: "retour", href: "#/album" }, "← Album"),
      el("span", { className: "pastille pastille-entrainement" }, "Défi de carte · aucun effet sur les points"),
      el("h1", {}, "🎯 " + c.nom)),
    el("div", { className: "exercice-corps" },
      el("aside", { className: "carte consigne", id: "consigneDefi" },
        el("div", { className: "defi-carte" }, recto(c, { shiny: deja, taille: "petite" })),
        el("h2", {}, "Défi"), el("p", {}, c.defi.consigne),
        el("p", { className: "petit" }, deja ? "Tu as déjà réussi ce défi : ta carte est shiny. Tu peux t'entraîner encore." : "Réussis-le pour rendre ta carte shiny ✨."),
        el("details", {}, el("summary", {}, "Revoir la théorie"), el("p", {}, c.theorie)),
        el("div", { className: "actions" }, verifier),
        retour),
      hote));

  let tableur = null;
  async function corriger() {
    verifier.disabled = true; verifier.textContent = "Correction…";
    try {
      const r = await appeler("carte.defi", { carteId: c.id, reponses: tableur.lireReponses(cellules), miseEnForme: aMiseEnForme ? tableur.lireMiseEnForme() : null });
      if (r.album) album.mettreAJour(r.album);
      retour.innerHTML = "";
      r.resultats.forEach((x) => { if (x.type !== "format" && x.type !== "recopie") tableur.marquer(x.cell, x.ok ? "ok" : "faux"); });
      if (r.valide) {
        retour.append(el("p", { className: "bilan bilan-ok", id: "defiReussi" }, r.shiny ? "✨ Défi réussi : ta carte est maintenant SHINY !" : "✔ Défi réussi !"));
        if (r.shiny) { noeud.querySelector(".defi-carte").replaceChildren(recto(c, { shiny: true, taille: "petite" })); noeud.querySelector(".defi-carte").classList.add("eclat-shiny"); notifier(`✨ ${c.nom} est shiny !`, "succes"); }
      } else {
        retour.append(el("p", { className: "bilan bilan-ko" }, "Pas encore : regarde les conseils et réessaie."));
        r.resultats.filter((x) => !x.ok).forEach((x) => {
          const bloc = el("div", { className: "conseil" }, el("strong", {}, x.cell + " "), x.type === "format" ? "mise en forme à revoir" : x.type === "recopie" ? "recopie à revoir" : `affiche « ${x.valeur ?? ""} »`);
          (x.conseils || []).forEach((t) => bloc.append(el("p", {}, t)));
          retour.append(bloc);
        });
      }
    } catch (e) { notifier(e.message, "erreur"); }
    finally { verifier.disabled = false; verifier.textContent = "Vérifier"; }
  }
  verifier.addEventListener("click", corriger);

  return {
    noeud,
    async apresAffichage() {
      tableur = new Tableur(hote, { titre: "Défi — " + c.nom, grille: c.defi.grille, largeurs: c.defi.largeurs || undefined, cibles: cellules, outilsMiseEnForme: aMiseEnForme || c.defi.outils });
      await tableur.monter();
    },
    quitter() { if (tableur && !tableur.detruit) tableur.detruire(); },
  };
}
