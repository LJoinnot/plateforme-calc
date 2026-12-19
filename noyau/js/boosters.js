// boosters.js — Cartes à collectionner : état de l'album (toujours celui renvoyé par le Google Sheet) et annonces de gains.
// Le navigateur ne tire rien et ne décide rien : il affiche ce que le serveur a enregistré.
import { appeler } from "./api.js";
import { session } from "./session.js";
import { el, notifier } from "./outils.js";

let etat = null;
const abonnes = new Set();

function prevenir() { abonnes.forEach((fn) => { try { fn(etat); } catch (e) { /* ignore */ } }); }

export const RARETES = {
  commune: { nom: "Commune", etoiles: 1 },
  "peu-commune": { nom: "Peu commune", etoiles: 2 },
  rare: { nom: "Rare", etoiles: 3 },
  epique: { nom: "Épique", etoiles: 4 },
  legendaire: { nom: "Légendaire", etoiles: 5 },
};

export const album = {
  etat() { return etat; },
  abonner(fn) { abonnes.add(fn); if (etat) fn(etat); return () => abonnes.delete(fn); },
  mettreAJour(e) { if (e && e.cartes) { etat = e; prevenir(); } return etat; },
  oublier() { etat = null; prevenir(); },
  async charger() {
    const u = session.get();
    if (!u) return null;
    return this.mettreAJour(await appeler("boosters.etat", {}));
  },
  async ouvrir(idBooster) {
    const r = await appeler("boosters.ouvrir", { idBooster });
    this.mettreAJour(r);
    return r;
  },
  async echanger(carteId) {
    const r = await appeler("carte.echanger", { carteId });
    this.mettreAJour(r);
    if (r.gains && r.gains.length) annoncerGains(r.gains);
    return r;
  },
  /** Boosters à ouvrir ; app : album d'un module (calc, web), sinon tous. */
  nbFermes(app) { return etat && etat.actif && !etat.pause ? etat.boosters.filter((b) => !app || (b.app || "calc") === app).length : 0; },
  carte(id) { return etat && etat.cartes.find((c) => c.id === id); },
};

/** Affiche les boosters gagnés (réponse du serveur à un entraînement, un formatif, un échange…). */
export function annoncerGains(gains) {
  if (!gains || !gains.length) return;
  gains.forEach((g) => {
    const nom = g.nom + (g.competence ? ` (${g.competence})` : "");
    const texte = g.etat === "RESERVE"
      ? `🎁 ${nom} gagné ! Tu as atteint la limite du jour : il t'attend demain dans ton album.`
      : `🎁 ${nom} gagné ! Ouvre-le dans ton album.`;
    notifier(texte, "succes");
  });
  album.charger().catch(() => {});
}

// Gains arrivés plus tard (envoi resté en attente puis confirmé par le classeur)
window.addEventListener("envoi-confirme", (e) => {
  const rep = e.detail && e.detail.reponse;
  const u = session.get();
  if (!u || !e.detail.item || e.detail.item.idLocal !== u.idLocal) return;
  if (rep && rep.gains) annoncerGains(rep.gains);
});

// Albums des modules : application des cartes → page de l'album (chaque module a le sien)
export const ALBUMS = {
  calc: { route: "#/album", parcours: "#/tableur", titre: "du tableur", nom: "Tableur" },
  web: { route: "#/web/album", parcours: "#/web", titre: "HTML et CSS", nom: "HTML et CSS" },
  mat: { route: "#/materiel/album", parcours: "#/materiel", titre: "du matériel", nom: "Le matériel" },
  log: { route: "#/logiciels/album", parcours: "#/logiciels", titre: "des logiciels et systèmes", nom: "Logiciels et systèmes" },
  cla: { route: "#/clavier/album", parcours: "#/clavier", titre: "du clavier", nom: "Utiliser le clavier" },
  txt: { route: "#/traitement-texte/album", parcours: "#/traitement-texte", titre: "du traitement de texte", nom: "Traitement de texte" },
  dia: { route: "#/presentations/album", parcours: "#/presentations", titre: "des présentations", nom: "Présentations" },
  blo: { route: "#/blocs/album", parcours: "#/blocs", titre: "de la programmation par blocs", nom: "Programmation par blocs" },
  mpy: { route: "#/python-editeur/album", parcours: "#/python-editeur", titre: "du Python de l'éditeur", nom: "Python de l'éditeur" },
  pyt: { route: "#/python/album", parcours: "#/python", titre: "du Python", nom: "Python" },
  sec: { route: "#/securite/album", parcours: "#/securite", titre: "de la sécurité", nom: "Sécurité" },
  res: { route: "#/reseau/album", parcours: "#/reseau", titre: "du réseau", nom: "Réseau" },
};
/** Album du module affiché, d'après l'adresse (#/web…, #/materiel…, #/logiciels…), tableur ailleurs. */
export function appCourante() {
  const h = location.hash || "";
  return h.startsWith("#/web") ? "web" : h.startsWith("#/materiel") ? "mat" : h.startsWith("#/logiciels") ? "log" : h.startsWith("#/clavier") ? "cla" : h.startsWith("#/traitement-texte") ? "txt" : h.startsWith("#/presentations") ? "dia" :
    h.startsWith("#/blocs") ? "blo" : h.startsWith("#/python-editeur") ? "mpy" : h.startsWith("#/python") ? "pyt" : h.startsWith("#/securite") ? "sec" : h.startsWith("#/reseau") ? "res" : "calc";
}

/** Lien de l'en-tête « Album » (album du module en cours) avec le nombre de boosters à ouvrir. */
export function lienAlbum() {
  const badge = el("span", { className: "badge-boosters", id: "badgeBoosters", hidden: true });
  const lien = el("a", { className: "lien-album", href: "#/album", id: "lienAlbum", title: "Mon album de cartes" }, "🎴 Album ", badge);
  const maj = () => {
    const app = appCourante();
    lien.href = (ALBUMS[app] || ALBUMS.calc).route;
    const n = album.nbFermes(app);
    badge.hidden = !n;
    badge.textContent = String(n);
    lien.title = n ? `${n} booster(s) à ouvrir` : "Mon album de cartes";
    lien.hidden = !!(etat && (!etat.actif || etat.pause));
  };
  const desabonnerAlbum = album.abonner(maj);
  window.addEventListener("hashchange", maj);
  maj();
  return { noeud: lien, desabonner: () => { desabonnerAlbum(); window.removeEventListener("hashchange", maj); } };
}
