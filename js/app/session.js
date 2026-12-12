// session.js — Utilisateur connecté (sessionStorage : PC partagés en classe) et brouillons (localStorage)
const CLE = "plateforme-calc-session";

export const session = {
  get() { try { return JSON.parse(sessionStorage.getItem(CLE)); } catch (e) { return null; } },
  set(u) { sessionStorage.setItem(CLE, JSON.stringify(u)); },
  clear() { sessionStorage.removeItem(CLE); },
};

function cleLocale(type, id) {
  const u = session.get();
  return `plateforme-calc:${u ? u.code : "anonyme"}:${type}:${id}`;
}

// Brouillon = travail en cours sur CE poste (formules + mise en forme), pour ne rien perdre en cas de fermeture.
// Ce n'est pas la progression : la progression est enregistrée dans le Google Sheet (voir progression ci-dessous).
export const brouillons = {
  lire(id) {
    try {
      const b = JSON.parse(localStorage.getItem(cleLocale("brouillon", id)));
      if (!b) return null;
      return b.reponses ? b : { reponses: b, miseEnForme: null, le: 0 }; // ancien format
    } catch (e) { return null; }
  },
  // graine : tirage des données variables d'un entraînement (recharger la page redonne les mêmes nombres)
  ecrire(id, reponses, miseEnForme, graine) { localStorage.setItem(cleLocale("brouillon", id), JSON.stringify({ reponses, miseEnForme: miseEnForme || null, graine: graine || null, le: Date.now() })); },
  effacer(id) { localStorage.removeItem(cleLocale("brouillon", id)); },
};
