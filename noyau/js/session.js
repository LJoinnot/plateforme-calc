// session.js — Utilisateur connecté (sessionStorage : PC partagés en classe) et brouillons (localStorage)
//
// Le code personnel n'est JAMAIS gardé dans le navigateur : la session ne contient que le jeton rendu par le serveur
// (valable 2 h après la dernière activité, lié à ce PC) et un identifiant local qui ne permet pas de retrouver le code.
const CLE = "plateforme-calc-session";

export const session = {
  get() {
    try {
      const u = JSON.parse(sessionStorage.getItem(CLE));
      if (u && (!u.jeton || u.code)) { sessionStorage.removeItem(CLE); return null; } // ancienne session (avec le code)
      return u;
    } catch (e) { return null; }
  },
  set(u) { const { code, ...propre } = u; sessionStorage.setItem(CLE, JSON.stringify(propre)); },
  clear() { sessionStorage.removeItem(CLE); },
};

// Épreuve en cours dans cet onglet : pas de déconnexion automatique, et une session perdue n'interrompt pas l'épreuve.
export const garde = { epreuve: false };

function cleLocale(type, id) {
  const u = session.get();
  return `plateforme-calc:${u ? u.idLocal : "anonyme"}:${type}:${id}`;
}

// Anciennes versions : le code de l'élève servait de clé de stockage. À la connexion, ses données sont renommées
// avec l'identifiant local (et le code disparaît du navigateur). Les envois en attente reçoivent le nouveau jeton.
export function migrerAnciennesCles(codeTape, idLocal, jeton) {
  const norme = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const cible = norme(codeTape);
  const cles = [];
  for (let i = 0; i < localStorage.length; i++) cles.push(localStorage.key(i));
  cles.forEach((k) => {
    const m = /^plateforme-calc:([^:]+):(.+)$/.exec(k || "");
    if (!m || m[1].startsWith("s-") || ["demo", "anonyme", "poste"].includes(m[1]) || norme(m[1]) !== cible) return;
    const valeur = localStorage.getItem(k);
    localStorage.removeItem(k);
    if (m[2] === "file-envoi") {
      let liste = [];
      try { liste = JSON.parse(valeur) || []; } catch (e) { /* ignore */ }
      const nk = `plateforme-calc:${idLocal}:file-envoi`;
      let actuelle = [];
      try { actuelle = JSON.parse(localStorage.getItem(nk)) || []; } catch (e) { /* ignore */ }
      liste.forEach((it) => { if (it && it.donnees) delete it.donnees.code; it.jeton = jeton; it.idLocal = idLocal; actuelle.push(it); });
      if (actuelle.length) localStorage.setItem(nk, JSON.stringify(actuelle));
    } else if (!localStorage.getItem(`plateforme-calc:${idLocal}:${m[2]}`)) localStorage.setItem(`plateforme-calc:${idLocal}:${m[2]}`, valeur);
  });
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
