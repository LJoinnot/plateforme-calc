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

export const brouillons = {
  lire(id) { try { return JSON.parse(localStorage.getItem(cleLocale("brouillon", id))) || null; } catch (e) { return null; } },
  ecrire(id, reponses) { localStorage.setItem(cleLocale("brouillon", id), JSON.stringify(reponses)); },
  effacer(id) { localStorage.removeItem(cleLocale("brouillon", id)); },
};

// Progression locale (leçons vues, entraînements réussis : sans enjeu, non envoyés au serveur)
export const progresLocal = {
  lire(id) { return localStorage.getItem(cleLocale("progres", id)); },
  ecrire(id, etat) { localStorage.setItem(cleLocale("progres", id), etat); },
};
