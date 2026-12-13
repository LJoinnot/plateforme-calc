// academie.js — Cristaux, crédits, grade, boutique et réglages de l'élève (serveur : apps-script/noyau/Academie.gs).
// Tout est enregistré dans le classeur : l'élève retrouve son thème, sa musique et ses achats sur n'importe quel PC.
// Les gains arrivent avec les réussites (entraînements, formatifs, défis de cartes, CMD) ; on relit l'état après
// chaque envoi confirmé et on annonce la différence (« +1 💎 +15 crédits »).
import { el, notifier } from "./outils.js";
import { appeler } from "./api.js";
import { session } from "./session.js";

let etat = null, chargement = null, derniereLecture = 0;
const abonnes = new Set();
const prevenir = () => abonnes.forEach((f) => { try { f(etat); } catch (e) { /* ignore */ } });

// Thème de couleurs : variante du thème spatial (data-variante) ou thème clair d'origine (« classique »).
export function appliquerTheme(theme) {
  const t = theme || "auralis";
  document.body.classList.toggle("theme-astro", t !== "classique");
  if (t === "auralis" || t === "classique") delete document.body.dataset.variante; else document.body.dataset.variante = t;
  try { localStorage.setItem("plateforme-calc:theme", t); } catch (e) { /* ignore */ }
}
// Avant même la réponse du serveur : dernier thème utilisé sur ce PC (évite un éclair de couleurs).
try { appliquerTheme(localStorage.getItem("plateforme-calc:theme") || "auralis"); } catch (e) { /* ignore */ }

function annoncerGains(avant, apres) {
  if (!avant || !apres || apres.prof) return;
  const dc = (apres.cristaux || 0) - (avant.cristaux || 0), dcr = (apres.credits || 0) - (avant.credits || 0);
  if (dc > 0 || dcr > 0) notifier(`Académie : ${dc > 0 ? `+${dc} 💎 ` : ""}${dcr > 0 ? `+${dcr} crédits` : ""}`.trim(), "succes");
  if (apres.grade !== avant.grade) notifier(`🚀 Nouveau grade : ${apres.grade} !`, "succes");
  if (apres.parchemin && !avant.parchemin) notifier("📜 Quelque chose est apparu sur la carte stellaire…", "succes");
}

function recevoir(r) {
  const avant = etat;
  etat = r;
  derniereLecture = Date.now();
  annoncerGains(avant, r);
  appliquerTheme(r.reglages && r.reglages.theme);
  if (r.reglages && r.reglages.volume) try { localStorage.setItem(`plateforme-calc:${session.get().idLocal}:musique`, r.reglages.volume); } catch (e) { /* ignore */ }
  if (r.reglages && r.reglages.grille) try { localStorage.setItem("plateforme-calc:grille", r.reglages.grille); } catch (e) { /* ignore */ }
  prevenir();
  return r;
}

export const academie = {
  etat: () => etat,
  abonner(f) { abonnes.add(f); return () => abonnes.delete(f); },
  // force = relire même si la dernière lecture est récente
  charger(force = false) {
    if (!session.get()) return Promise.resolve(null);
    if (!force && etat && Date.now() - derniereLecture < 15000) return Promise.resolve(etat);
    if (chargement) return chargement;
    chargement = appeler("academie.etat", {}, { essais: 1 }).then(recevoir).catch(() => etat).finally(() => { chargement = null; });
    return chargement;
  },
  async acheter(article) { return recevoir(await appeler("academie.acheter", { article })); },
  async regler(reglages) { return recevoir(await appeler("academie.reglages", { reglages })); },
  oublier() { etat = null; derniereLecture = 0; appliquerTheme(null); prevenir(); },
};

// Après chaque envoi confirmé (réussite, formatif, défi…), les gains éventuels sont relus et annoncés.
window.addEventListener("envoi-confirme", () => { setTimeout(() => academie.charger(true), 400); });

// En-tête : « 💎 3 · 120 crédits · Pilote » vers la boutique de Bot-7
export function lienAcademie() {
  const texte = el("span", {}, "…");
  const lien = el("a", { className: "lien-academie", href: "#/boutique", id: "lienAcademie", title: "Boutique de Bot-7 : thèmes et musiques" }, texte);
  const maj = (e) => {
    if (!e) { texte.textContent = "🛰️ Boutique"; return; }
    texte.textContent = e.prof ? "🛰️ Boutique" : `💎 ${e.cristaux} · 🪙 ${e.credits} · ${e.grade}`;
  };
  const desabonner = academie.abonner(maj);
  maj(etat);
  return { noeud: lien, desabonner };
}
