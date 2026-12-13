// vues/defi.js (Le matériel, Logiciels et systèmes) — Défi d'une carte : une ou deux activités corrigées par le serveur.
// Réussi, la carte devient shiny (enregistré dans le classeur). Le navigateur ne reçoit pas les solutions.
import { el, notifier, chargerCss } from "../../../../noyau/js/outils.js";
import { appeler } from "../../../../noyau/js/api.js";
import { album } from "../../../../noyau/js/boosters.js";
import { recto } from "../../../../noyau/js/carte-ui.js";
import { zoneActivites } from "./exercice.js";

export async function vueDefi(id, ctx, mod) {
  await chargerCss("modules/theorie/css/theorie.css");
  const etat = album.etat() || await album.charger();
  const c = etat && etat.cartes.find((x) => x.id === id && x.app === mod.app);
  if (!c || !c.defi) throw new Error("Cette carte n'est pas encore dans ton album.");
  const possession = etat.collection[c.id];
  const deja = possession && possession.shiny;
  const zone = zoneActivites(c.defi.taches, { base: mod.contenu });
  const retour = el("div", { className: "retour-correction", id: "retourDefi", "aria-live": "polite" });
  const verifier = el("button", { className: "bouton principal", type: "button", id: "verifierDefi" }, "Vérifier");
  const noeud = el("div", { className: "exercice exercice-theorie mode-entrainement defi", id: "vueDefi", dataset: { module: mod.id } },
    el("div", { className: "exercice-entete" },
      el("a", { className: "retour", href: mod.route + "/album" }, "← Album " + mod.titre),
      el("span", { className: "pastille pastille-entrainement" }, "Défi de carte · aucun effet sur les points"),
      el("h1", {}, "🎯 " + c.nom)),
    el("section", { className: "carte consigne consigne-theorie defi-entete" },
      el("div", { className: "defi-carte" }, recto(c, { shiny: deja, taille: "petite" })),
      el("div", {}, el("h2", {}, "Défi"), el("p", {}, c.defi.consigne),
        el("p", { className: "petit" }, deja ? "Tu as déjà réussi ce défi : ta carte est shiny. Tu peux t'entraîner encore." : "Réussis-le pour rendre ta carte shiny ✨."),
        el("details", {}, el("summary", {}, "Revoir la théorie"), el("p", {}, c.theorie)))),
    zone.noeud,
    el("section", { className: "carte barre-verifier" }, el("div", { className: "actions" }, verifier), retour));

  async function corriger() {
    verifier.disabled = true; verifier.textContent = "Correction…";
    try {
      const r = await appeler("carte.defi", { carteId: c.id, reponses: zone.valeurs() });
      if (r.album) album.mettreAJour(r.album);
      zone.marquer(r.resultats.map((x) => ({ id: x.id, ok: x.ok, message: x.message })));
      retour.innerHTML = "";
      if (r.valide) {
        retour.append(el("p", { className: "bilan bilan-ok", id: "defiReussi" }, r.shiny ? "✨ Défi réussi : ta carte est maintenant SHINY !" : "✔ Défi réussi !"));
        if (r.shiny) { const z = noeud.querySelector(".defi-carte"); z.replaceChildren(recto(c, { shiny: true, taille: "petite" })); z.classList.add("eclat-shiny"); notifier(`✨ ${c.nom} est shiny !`, "succes"); }
      } else retour.append(el("p", { className: "bilan bilan-ko" }, "Pas encore : regarde les conseils et réessaie."));
    } catch (e) { notifier(e.message, "erreur"); }
    finally { verifier.disabled = false; verifier.textContent = "Vérifier"; }
  }
  verifier.addEventListener("click", corriger);
  return { noeud, apresAffichage: () => zone.monter(), quitter: () => zone.detruire() };
}
