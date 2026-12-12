// api.js — Échanges avec Google Apps Script (contrat : docs/contrat-api.md)
import { API_URL, API_CONFIGUREE } from "./config.js";
import { appelerDemo } from "./serveur-demo.js";
import { session } from "./session.js";

export class ErreurApi extends Error {
  // session : "expiree" ou "remplacee" quand le jeton de session ne vaut plus rien (il faut se reconnecter)
  constructor(message, { reseau = false, session = null } = {}) { super(message); this.reseau = reseau; this.session = session; }
}

// Le code personnel ne part qu'à la connexion ; ensuite, chaque requête porte le jeton de session.
function preparer(action, donnees) {
  const d = { ...donnees, poste: poste() };
  if (action !== "connexion" || !d.code) {
    delete d.code;
    if (!d.jeton) { const u = session.get(); if (u && u.jeton) d.jeton = u.jeton; }
  }
  return d;
}

function erreurServeur(json, jeton) {
  const e = new ErreurApi(json.erreur || "Erreur inconnue", { session: json.session || null });
  // Session de l'élève connecté perdue (expirée, ou quelqu'un s'est connecté avec son code ailleurs)
  if (e.session) { const u = session.get(); if (u && u.jeton === jeton) window.dispatchEvent(new CustomEvent("session-perdue", { detail: { type: e.session, message: e.message } })); }
  return e;
}

/**
 * Envoie une requête POST en text/plain (requête « simple » : pas de pré-vérification CORS,
 * et la réponse JSON d'Apps Script est lisible, contrairement au mode no-cors).
 * 3 essais avec attente croissante en cas de coupure réseau ou de serveur saturé.
 */
// Identifiant de ce poste (aléatoire, sans donnée personnelle) : le serveur limite les codes erronés par poste.
function poste() {
  try {
    let p = localStorage.getItem("plateforme-calc:poste");
    if (!p) { p = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)); localStorage.setItem("plateforme-calc:poste", p); }
    return p;
  } catch (e) { return "inconnu"; }
}

export async function appeler(action, donnees = {}, { essais = 3 } = {}) {
  donnees = preparer(action, donnees);
  if (!API_CONFIGUREE) {
    // Mode démonstration : le vrai code du serveur tourne dans ce navigateur (voir serveur-demo.js)
    const json = await appelerDemo({ action, ...donnees });
    if (!json.ok) throw erreurServeur(json, donnees.jeton);
    return json;
  }
  let derniere;
  for (let i = 0; i < essais; i++) {
    try {
      const corps = JSON.stringify({ action, ...donnees });
      const r = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: corps,
        redirect: "follow",
        // Page en train de se cacher ou de se fermer : la requête continue après la fermeture (limite 64 Ko).
        keepalive: typeof document !== "undefined" && document.hidden && corps.length < 60000,
      });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const json = await r.json();
      // Classeur momentanément saturé (toute la classe envoie en même temps) : on réessaie comme pour une coupure réseau.
      if (!json.ok && json.temporaire) throw new Error(json.erreur || "serveur occupé");
      if (!json.ok) throw erreurServeur(json, donnees.jeton);
      return json;
    } catch (e) {
      if (e instanceof ErreurApi) throw e;
      derniere = e;
      // Attente croissante et tirée au hasard, pour que les réessais de toute la classe ne repartent pas ensemble.
      await new Promise((ok) => setTimeout(ok, 1000 * Math.pow(2, i) + Math.random() * 2000));
    }
  }
  throw new ErreurApi("Connexion au serveur impossible. Vérifie ta connexion Internet puis réessaie. (" + (derniere && derniere.message) + ")", { reseau: true });
}
