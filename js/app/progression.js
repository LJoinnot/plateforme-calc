// progression.js — Leçons vues et entraînements réussis, enregistrés dans le Google Sheet (onglet Progression).
// Tant que le serveur n'a pas confirmé, l'état affiché est « en attente d'enregistrement ».
import { session } from "./session.js";
import { fileEnvoi } from "./file-envoi.js";

const RANG = { "": 0, commence: 1, vue: 2, reussi: 3 };

function enAttente(id) {
  return fileEnvoi.etat().libelles.some((l) => l === "progression:" + id);
}

export const progression = {
  /** "reussi" | "vue" | "commence" | "" ; attente = vrai si un envoi n'est pas encore confirmé */
  lire(id) {
    const u = session.get();
    const a = (u && u.activites && u.activites[id]) || {};
    return { etat: a.etat || "", score: a.score || 0, max: a.max || 0, attente: enAttente(id) };
  },

  mettreAJour(activites) {
    const u = session.get();
    if (!u || !activites) return;
    u.activites = activites;
    session.set(u);
  },

  /** Enregistre un nouvel état (sauf si un état au moins aussi avancé est déjà enregistré). */
  async marquer(id, type, etat, score = 0, max = 0) {
    const u = session.get();
    if (!u || u.role !== "eleve") return { statut: "ignore" };
    const actuel = this.lire(id);
    if (RANG[actuel.etat] >= RANG[etat] && !(etat === "reussi" && score > actuel.score)) return { statut: "deja" };
    const r = await fileEnvoi.envoyer("progression.enregistrer", { exId: id, type, etat, score, max }, { libelle: "progression:" + id });
    if (r.statut === "enregistre") this.mettreAJour(r.reponse.activites);
    else r.confirmation.then((rep) => this.mettreAJour(rep.activites)).catch(() => {});
    return r;
  },
};

window.addEventListener("envoi-confirme", (e) => {
  const rep = e.detail && e.detail.reponse;
  const u = session.get();
  if (!u || !e.detail.item || e.detail.item.donnees.code !== u.code) return; // envoi d'un autre élève de ce PC
  if (rep && rep.activites) progression.mettreAJour(rep.activites);
});
