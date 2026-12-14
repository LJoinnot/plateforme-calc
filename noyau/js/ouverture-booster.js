// ouverture-booster.js — Ouverture animée d'un booster : il tremble, se déchire, les cartes sortent face cachée
// et l'élève les retourne une à une (la plus rare en dernier). Le contenu vient du serveur, tiré au moment du gain.
import { el, notifier } from "./outils.js";
import { album, annoncerGains, RARETES } from "./boosters.js";
import { recto, nomSerie } from "./carte-ui.js";

const reduit = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Ouvre le booster idBooster. surFin(etat) est appelé à la fermeture. */
export function ouvrirBooster(booster, { surFin, surSuivant } = {}) {
  const fond = el("div", { className: "ouverture-fond", id: "ouvertureBooster", role: "dialog", "aria-modal": "true", "aria-label": "Ouverture d'un booster" });
  const scene = el("div", { className: "ouverture-scene" });
  const titre = el("h2", { className: "ouverture-titre" }, booster.nom);
  const aide = el("p", { className: "ouverture-aide", "aria-live": "polite" }, "Clique sur le booster pour l'ouvrir.");
  const paquet = el("button", { className: `paquet paquet-${booster.type}`, type: "button", id: "paquetBooster", "aria-label": "Ouvrir le booster" },
    el("span", { className: "paquet-bande" }),
    el("span", { className: "paquet-logo" }, "🎴"),
    el("span", { className: "paquet-nom" }, booster.nom),
    el("span", { className: "paquet-reflet", "aria-hidden": "true" }));
  const rangee = el("div", { className: "ouverture-cartes", id: "ouvertureCartes" });
  const actions = el("div", { className: "actions ouverture-actions" });
  const passer = el("button", { className: "bouton lien ouverture-passer", type: "button", id: "passerAnimation" }, "Passer l'animation");
  scene.append(titre, aide, paquet, rangee, actions, passer);
  fond.append(scene);
  document.body.append(fond);
  paquet.focus();

  let reponse = null, rapide = reduit(), ouvert = false, toutPasser = false;
  // Pause interrompue dès que l'élève passe l'animation (sinon le bouton semblait ne rien faire pendant l'ouverture).
  let reveiller = () => {};
  const attendre = (ms) => (rapide ? Promise.resolve() : new Promise((ok) => { const t = setTimeout(ok, ms); reveiller = () => { clearTimeout(t); ok(); }; }));
  const fermer = () => { fond.remove(); if (surFin) surFin(album.etat()); };

  async function retourner(carteEl, c) {
    if (carteEl.classList.contains("retournee")) return;
    carteEl.classList.add("retournee");
    const haut = ["rare", "epique", "legendaire"].includes(c.rarete);
    if (haut || c.shiny) {
      carteEl.classList.add("eclat-" + (c.shiny ? "shiny" : c.rarete));
      aide.textContent = c.shiny ? `✨ ${c.nom} SHINY !` : `${RARETES[c.rarete].nom} : ${c.nom} !`;
    } else aide.textContent = c.nouvelle ? `Nouvelle carte : ${c.nom}` : c.nom;
    if (!rangee.querySelector(".carte-cachee:not(.retournee)")) terminer();
  }

  function terminer() {
    const nouvelles = reponse.ouvert.cartes.filter((c) => c.nouvelle).length;
    aide.textContent = nouvelles ? `${nouvelles} nouvelle(s) carte(s) dans ton album !` : "Que des doubles : ils te donnent des éclats pour choisir une carte manquante.";
    actions.innerHTML = "";
    const restants = album.nbFermes(booster.app);
    if (restants && surSuivant) actions.append(el("button", { className: "bouton principal", type: "button", id: "boosterSuivant", onclick: () => { fond.remove(); surSuivant(); } }, `Ouvrir le suivant (${restants})`));
    actions.append(el("button", { className: "bouton " + (restants ? "secondaire" : "principal"), type: "button", id: "fermerOuverture", onclick: fermer }, "Voir mon album"));
    passer.hidden = true;
    if (reponse.gains && reponse.gains.length) annoncerGains(reponse.gains);
    (actions.querySelector("#boosterSuivant") || actions.querySelector("#fermerOuverture")).focus();
  }

  function sortirCartes() {
    const etat = album.etat();
    reponse.ouvert.cartes.forEach((c, i) => {
      const carte = el("button", { className: "carte-cachee", type: "button", style: `--i:${i}`, "aria-label": "Carte face cachée : clique pour la retourner", dataset: { carte: c.id } },
        el("span", { className: "carte-cachee-dos", "aria-hidden": "true" }, el("span", {}, "🎴")),
        el("span", { className: "carte-cachee-face" }, recto(c, { shiny: c.shiny, nouvelle: c.nouvelle, apercu: c.apercu, serie: nomSerie(etat, c.serie) })));
      carte.addEventListener("click", () => retourner(carte, c));
      rangee.append(carte);
    });
    aide.textContent = "Clique sur chaque carte pour la retourner.";
    actions.append(el("button", { className: "bouton secondaire", type: "button", id: "toutRetourner", onclick: () => {
      rangee.querySelectorAll(".carte-cachee").forEach((n, i) => setTimeout(() => n.click(), rapide ? 0 : i * 250));
    } }, "Tout retourner"));
  }

  async function ouvrir() {
    if (ouvert) return;
    ouvert = true;
    paquet.disabled = true;
    aide.textContent = "Ouverture…";
    const demande = album.ouvrir(booster.id);
    if (!rapide) { paquet.classList.add("tremble"); await attendre(700); }
    try { reponse = await demande; }
    catch (e) { notifier(e.message, "erreur"); fond.remove(); if (surFin) surFin(album.etat()); return; }
    paquet.classList.add("dechire");
    await attendre(rapide ? 0 : 650);
    paquet.hidden = true;
    sortirCartes();
    if (toutPasser) toutRetournerSansAnimation();
  }

  function toutRetournerSansAnimation() {
    rangee.querySelectorAll(".carte-cachee:not(.retournee)").forEach((n) => n.click());
  }

  paquet.addEventListener("click", ouvrir);
  // « Passer l'animation » doit marcher à tout moment : avant l'ouverture, pendant que le paquet tremble
  // ou se déchire, et quand les cartes sont déjà sorties face cachée.
  passer.addEventListener("click", () => {
    rapide = true;
    toutPasser = true;
    fond.classList.add("sans-animation");
    passer.disabled = true;
    reveiller();
    if (!ouvert) ouvrir();
    else if (reponse && paquet.hidden) toutRetournerSansAnimation();
  });
  fond.addEventListener("keydown", (e) => { if (e.key === "Escape" && reponse && !rangee.querySelector(".carte-cachee:not(.retournee)")) fermer(); });
  return { fermer };
}
