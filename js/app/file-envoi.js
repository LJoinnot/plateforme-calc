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

// Une file par élève sur ce PC. Toutes les files du PC sont renvoyées, quel que soit l'élève connecté
// (PC partagé : la copie d'un élève parti part quand même ; chaque envoi porte le jeton de son élève, jamais son code,
// et une copie de sommatif est en plus signée par la clé de ce PC : elle passe même si ce jeton a expiré).
const MOTIF = /^plateforme-calc:(s-[^:]+):file-envoi$/;
function cle() { const u = session.get(); return u ? `plateforme-calc:${u.idLocal}:file-envoi` : null; }
function lireCle(k) { if (!k) return []; try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } }
function ecrireCle(k, liste) { if (!k) return; if (liste.length) localStorage.setItem(k, JSON.stringify(liste)); else localStorage.removeItem(k); prevenir(); }
function lire() { return lireCle(cle()); }
function ecrire(liste) { ecrireCle(cle(), liste); }
function toutesLesCles() { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (MOTIF.test(k)) out.push(k); } return out; }
function totalPC() { return toutesLesCles().reduce((n, k) => n + lireCle(k).length, 0); }
// Envois à renvoyer automatiquement (ceux dont l'élève doit se reconnecter attendent sa prochaine connexion).
function aRenvoyer() { return toutesLesCles().reduce((n, k) => n + lireCle(k).filter((x) => !x.bloque).length, 0); }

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
  if (!aRenvoyer()) { delai = 3000; prochainEssai = 0; prevenir(); return; }
  prochainEssai = Date.now() + delai;
  prevenir();
  minuterie = setTimeout(() => fileEnvoi.relancer(), delai);
  delai = Math.min(delai * 2, 30000);
}

export const fileEnvoi = {
  /** { attente: nombre d'envois non confirmés, libelles: [...], prochainEssai: horodatage } */
  etat() { const l = lire(); const total = totalPC(); return { attente: l.length, autres: total - l.length, libelles: l.map((x) => x.libelle), prochainEssai, enCours }; },

  abonner(fn) { abonnes.add(fn); fn(this.etat()); return () => abonnes.delete(fn); },

  /**
   * Envoie une action « qui écrit dans le Sheet ».
   * Renvoie { statut: "enregistre", reponse } si le serveur a confirmé, ou { statut: "attente", idEnvoi, confirmation }
   * (confirmation = promesse résolue plus tard avec la réponse du serveur).
   * Une erreur « métier » du serveur (code invalide, épreuve fermée…) est levée et l'envoi est retiré de la file.
   */
  async envoyer(action, donnees, { libelle = action } = {}) {
    const u = session.get();
    const item = { idEnvoi: nouvelId(), action, donnees: { ...donnees }, jeton: u.jeton, idLocal: u.idLocal, libelle, creeLe: new Date().toISOString() };
    const k = cle();
    const liste = lireCle(k); liste.push(item); ecrireCle(k, liste);
    const confirmation = new Promise((resoudre, rejeter) => enAttenteDeReponse.set(item.idEnvoi, { resoudre, rejeter }));
    confirmation.catch(() => {});
    const r = await this.essayer(item, k);
    if (r.statut === "erreur") throw r.erreur;
    // Session perdue : l'envoi attend sur ce PC et part dès que l'élève s'est reconnecté (voir rattacher).
    if (r.statut === "enregistre") return { statut: "enregistre", reponse: r.reponse };
    planifier();
    return { statut: "attente", idEnvoi: item.idEnvoi, confirmation };
  },

  async essayer(item, k = cle()) {
    try {
      const reponse = await appeler(item.action, { ...item.donnees, jeton: item.jeton || "aucun", idEnvoi: item.idEnvoi }, { essais: 2 });
      ecrireCle(k, lireCle(k).filter((x) => x.idEnvoi !== item.idEnvoi));
      const att = enAttenteDeReponse.get(item.idEnvoi);
      if (att) { att.resoudre(reponse); enAttenteDeReponse.delete(item.idEnvoi); }
      else window.dispatchEvent(new CustomEvent("envoi-confirme", { detail: { item, reponse } }));
      return { statut: "enregistre", reponse };
    } catch (e) {
      // Jeton expiré ou remplacé : l'envoi reste sur ce PC et repart quand l'élève se reconnecte ici.
      if (e instanceof ErreurApi && e.session) {
        ecrireCle(k, lireCle(k).map((x) => (x.idEnvoi === item.idEnvoi ? { ...x, bloque: true } : x)));
        return { statut: "session", erreur: e };
      }
      if (e instanceof ErreurApi && !e.reseau) {
        ecrireCle(k, lireCle(k).filter((x) => x.idEnvoi !== item.idEnvoi));
        const att = enAttenteDeReponse.get(item.idEnvoi);
        if (att) { att.rejeter(e); enAttenteDeReponse.delete(item.idEnvoi); }
        else window.dispatchEvent(new CustomEvent("envoi-refuse", { detail: { item, erreur: e } }));
        return { statut: "erreur", erreur: e };
      }
      return { statut: "attente" };
    }
  },

  /** Renvoie tout ce qui attend sur ce PC (élève connecté d'abord, puis les autres), dans l'ordre. */
  async relancer() {
    if (enCours) return;
    // Hors connexion (le navigateur le sait) : inutile d'essayer, l'événement « online » relancera la file.
    if (typeof navigator !== "undefined" && navigator.onLine === false) { planifier(); return; }
    enCours = true; prevenir();
    try {
      const moi = cle();
      const cles = toutesLesCles().sort((a, b) => (a === moi ? -1 : b === moi ? 1 : 0));
      boucle: for (const k of cles) {
        for (const item of lireCle(k)) {
          if (item.bloque) continue boucle;
          const r = await this.essayer(item, k);
          if (r.statut === "attente") break boucle; // toujours hors ligne : on réessaiera plus tard
          if (r.statut === "session") continue boucle; // cet élève doit se reconnecter : on passe au suivant
        }
      }
    } finally {
      enCours = false;
      if (aRenvoyer()) planifier(); else { delai = 3000; prochainEssai = 0; prevenir(); }
    }
  },

  /** Après une reconnexion : les envois en attente de cet élève sur ce PC prennent le nouveau jeton. */
  rattacher(idLocal, jeton) {
    const k = `plateforme-calc:${idLocal}:file-envoi`;
    const liste = lireCle(k);
    if (liste.length) ecrireCle(k, liste.map((x) => { const { bloque, ...reste } = x; return { ...reste, jeton, idLocal }; }));
  },

  estAMoi(item) { const u = session.get(); return !!(u && item && item.idLocal === u.idLocal); },

  vide() { return lire().length === 0; },
  videPC() { return totalPC() === 0; },
};

window.addEventListener("online", () => { delai = 3000; fileEnvoi.relancer(); });
window.addEventListener("offline", () => prevenir());
document.addEventListener("visibilitychange", () => { if (!document.hidden) fileEnvoi.relancer(); });
window.addEventListener("beforeunload", (e) => {
  if (!fileEnvoi.videPC()) { e.preventDefault(); e.returnValue = "Des réponses ne sont pas encore enregistrées dans le classeur."; }
});
