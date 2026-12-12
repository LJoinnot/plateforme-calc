// remediation.js — Remédiation des compétences « à revoir » (calculée par le classeur, voir apps-script/noyau/Remediation.gs).
// Le navigateur ne fait qu'afficher : entraînements conseillés (données nouvelles à chaque essai) et cartes de la compétence.
import { el, notifier } from "./outils.js";
import { session } from "./session.js";
import { album } from "./boosters.js";
import { ouvrirFiche } from "./carte-ui.js";

export const remediation = {
  liste() { const u = session.get(); return (u && u.remediation) || []; },
  mettreAJour(liste) {
    const u = session.get();
    if (!u || !Array.isArray(liste)) return;
    u.remediation = liste;
    session.set(u);
  },
  /** Compétences (non terminées) pour lesquelles cet entraînement est conseillé et pas encore refait. */
  pourEntrainement(id) {
    return this.liste().filter((r) => !r.faite && r.entrainements.some((e) => e.id === id && !e.fait)).map((r) => r.competence);
  },
  enCours() { return this.liste().filter((r) => !r.faite); },
};

async function voirCarte(c, naviguer) {
  if (!c.possedee) return;
  try {
    const etat = album.etat() || await album.charger();
    const carte = etat && etat.cartes.find((x) => x.id === c.id);
    if (!carte || !carte.theorie) { notifier("Ouvre ton album pour voir cette carte.", "info"); return; }
    ouvrirFiche(carte, { etat, possession: etat.collection[c.id], surDefi: (x) => naviguer("#/defi/" + x.id) });
  } catch (e) { notifier(e.message, "erreur"); }
}

/** Bloc « À revoir » : une ligne par compétence, avec ses entraînements et ses cartes. */
export function panneauRemediation(liste, { naviguer, titre = "🔁 À revoir", intro, toutes = false } = {}) {
  const enCours = (liste || []).filter((r) => toutes || !r.faite);
  if (!enCours.length) return null;
  const go = naviguer || ((h) => { location.hash = h; });
  return el("section", { className: "carte remediation", id: "panneauRemediation" },
    el("h2", {}, titre),
    el("p", { className: "petit" }, intro || "D'après tes formatifs, ces compétences sont encore fragiles. Refais les entraînements conseillés (les nombres changent à chaque fois) : quand ils sont réussis, tu gagnes un booster de révision avec des cartes de la compétence."),
    el("ul", { className: "remediation-liste" }, ...enCours.map((r) => {
      const faits = r.entrainements.filter((e) => e.fait).length;
      return el("li", { className: "remediation-item" + (r.faite ? " faite" : ""), dataset: { competence: r.competence } },
        el("div", { className: "remediation-titre" },
          el("strong", {}, r.competence),
          el("span", { className: "petit" }, r.faite ? " · remédiation terminée ✔" : ` · ${r.ok} tâche(s) réussie(s) sur ${r.total} · ${faits} / ${r.entrainements.length} entraînement(s) refait(s)`)),
        el("div", { className: "remediation-actions" },
          ...r.entrainements.map((e) => el("a", { className: "bouton secondaire remediation-ent" + (e.fait ? " fait" : ""), href: "#/exercice/" + e.id }, (e.fait ? "✔ " : "🏋️ ") + e.titre)),
          ...r.cartes.map((c) => c.possedee
            ? el("button", { className: "remediation-carte" + (c.shiny ? " shiny" : ""), type: "button", title: c.shiny ? "Relire la carte" : "Lire la carte et relever son défi", onclick: () => voirCarte(c, go) }, c.icone + " " + c.nom + (c.shiny ? " ✨" : ""))
            : el("span", { className: "remediation-carte a-gagner", title: "Carte à gagner dans le booster de révision" }, "❔ " + c.nom))),
        r.faite ? el("p", { className: "petit" }, r.boosterGagne ? "🎁 Booster de révision gagné : ouvre-le dans ton album." : "Booster de révision désactivé pour le moment.") : null);
    })));
}

/** Encart court (sous une correction de formatif) : compétences à revoir et liens vers les entraînements. */
export function encartRemediation(liste) {
  if (!liste || !liste.length) return null;
  return el("div", { className: "conseil encart-remediation", id: "encartRemediation" },
    el("strong", {}, "🔁 À revoir"),
    ...liste.map((r) => el("p", {}, el("span", {}, r.competence + " : "),
      ...r.entrainements.map((e, i) => [i ? ", " : "", el("a", { href: "#/exercice/" + e.id }, (e.fait ? "✔ " : "") + e.titre)]))),
    el("p", { className: "petit" }, "Les nombres changent à chaque essai. Remédiation terminée = booster de révision."));
}

// Réponse arrivée plus tard (envoi resté en attente) : la remédiation suit aussi.
window.addEventListener("envoi-confirme", (e) => {
  const rep = e.detail && e.detail.reponse;
  const u = session.get();
  if (!u || !e.detail.item || e.detail.item.idLocal !== u.idLocal) return;
  if (rep && Array.isArray(rep.remediation)) remediation.mettreAJour(rep.remediation);
});
