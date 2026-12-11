// file-envoi.js — Rien n'est considéré comme enregistré tant que le Google Sheet ne l'a pas confirmé.
//
// Chaque envoi (formatif, copie de sommatif, progression) reçoit un identifiant unique et est d'abord
// rangé dans une file d'attente sur ce PC (localStorage). Il n'en sort que lorsque le serveur répond
// « enregistre ». En cas de coupure, il est renvoyé automatiquement (au retour du réseau, toutes les
// quelques secondes, quand l'onglet redevient visible). Le serveur ignore les doublons grâce à l'identifiant.
import { appeler, ErreurApi } from "./api.js";
import { session } from "./session.js";

const abonnes = new Set();
const enAttenteDeReponse = new Map(); // idEnvoi -> { resoudre, rejeter }
let minuterie = null, enCours = false, delai = 3000, prochainEssai = 0;

function cle() { const u = session.get(); return u ? `plateforme-calc:${u.code}:file-envoi` : null; }
function lire() { const k = cle(); if (!k) return []; try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } }
function ecrire(liste) { const k = cle(); if (k) localStorage.setItem(k, JSON.stringify(liste)); prevenir(); }

export function nouvelId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
}

function prevenir() {
  const etat = fileEnvoi.etat();
  abonnes.forEach((fn) => { try { fn(etat); } catch (e) { /* ignore */ } });
}

function planifier() {
  clearTimeout(minuterie);
  if (!lire().length) { delai = 3000; prochainEssai = 0; prevenir(); return; }
  prochainEssai = Date.now() + delai;
  prevenir();
  minuterie = setTimeout(() => fileEnvoi.relancer(), delai);
  delai = Math.min(delai * 2, 30000);
}

export const fileEnvoi = {
  /** { attente: nombre d'envois non confirmés, libelles: [...], prochainEssai: horodatage } */
  etat() { const l = lire(); return { attente: l.length, libelles: l.map((x) => x.libelle), prochainEssai, enCours }; },

  abonner(fn) { abonnes.add(fn); fn(this.etat()); return () => abonnes.delete(fn); },

  /**
   * Envoie une action « qui écrit dans le Sheet ».
   * Renvoie { statut: "enregistre", reponse } si le serveur a confirmé, ou { statut: "attente", idEnvoi, confirmation }
   * (confirmation = promesse résolue plus tard avec la réponse du serveur).
   * Une erreur « métier » du serveur (code invalide, épreuve fermée…) est levée et l'envoi est retiré de la file.
   */
  async envoyer(action, donnees, { libelle = action } = {}) {
    const u = session.get();
    const item = { idEnvoi: nouvelId(), action, donnees: { ...donnees, code: u.code }, libelle, creeLe: new Date().toISOString() };
    const liste = lire(); liste.push(item); ecrire(liste);
    const confirmation = new Promise((resoudre, rejeter) => enAttenteDeReponse.set(item.idEnvoi, { resoudre, rejeter }));
    confirmation.catch(() => {});
    const r = await this.essayer(item);
    if (r.statut === "erreur") throw r.erreur;
    if (r.statut === "enregistre") return { statut: "enregistre", reponse: r.reponse };
    planifier();
    return { statut: "attente", idEnvoi: item.idEnvoi, confirmation };
  },

  async essayer(item) {
    try {
      const reponse = await appeler(item.action, { ...item.donnees, idEnvoi: item.idEnvoi }, { essais: 2 });
      ecrire(lire().filter((x) => x.idEnvoi !== item.idEnvoi));
      const att = enAttenteDeReponse.get(item.idEnvoi);
      if (att) { att.resoudre(reponse); enAttenteDeReponse.delete(item.idEnvoi); }
      else window.dispatchEvent(new CustomEvent("envoi-confirme", { detail: { item, reponse } }));
      return { statut: "enregistre", reponse };
    } catch (e) {
      if (e instanceof ErreurApi && !e.reseau) {
        ecrire(lire().filter((x) => x.idEnvoi !== item.idEnvoi));
        const att = enAttenteDeReponse.get(item.idEnvoi);
        if (att) { att.rejeter(e); enAttenteDeReponse.delete(item.idEnvoi); }
        else window.dispatchEvent(new CustomEvent("envoi-refuse", { detail: { item, erreur: e } }));
        return { statut: "erreur", erreur: e };
      }
      return { statut: "attente" };
    }
  },

  /** Renvoie tout ce qui attend, dans l'ordre. */
  async relancer() {
    if (enCours || !session.get()) return;
    enCours = true; prevenir();
    try {
      for (const item of lire()) {
        const r = await this.essayer(item);
        if (r.statut === "attente") break; // toujours hors ligne : on réessaiera plus tard
      }
    } finally {
      enCours = false;
      if (lire().length) planifier(); else { delai = 3000; prochainEssai = 0; prevenir(); }
    }
  },

  vide() { return lire().length === 0; },
};

window.addEventListener("online", () => { delai = 3000; fileEnvoi.relancer(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) fileEnvoi.relancer(); });
window.addEventListener("beforeunload", (e) => {
  if (!fileEnvoi.vide()) { e.preventDefault(); e.returnValue = "Des réponses ne sont pas encore enregistrées dans le classeur."; }
});
