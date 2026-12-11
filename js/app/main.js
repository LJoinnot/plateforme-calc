// main.js — Point d'entrée : connexion et navigation (#/accueil, #/lecon/<id>, #/exercice/<id>, #/sommatif, #/resultats, #/prof)
import { session } from "./session.js";
import { appeler, ErreurApi } from "./api.js";
import { API_CONFIGUREE } from "./config.js";
import { CODES_DEMO, reinitialiserDemo } from "./serveur-demo.js";
import { el, chargerJson, notifier } from "./outils.js";
import { vueAccueil } from "./vues/accueil.js";
import { vueLecon } from "./vues/lecon.js";
import { vueExercice } from "./vues/exercice.js";
import { vueSommatif } from "./vues/sommatif.js";
import { vueResultats } from "./vues/resultats.js";
import { vueProf } from "./vues/prof.js";

const racine = document.getElementById("app");
let vueCourante = null;
let catalogue = null;

export const contexte = {
  async catalogue() { return catalogue || (catalogue = await chargerJson("content/catalogue.json")); },
  async etape(id) {
    const cat = await this.catalogue();
    for (const m of cat.modules) for (const e of m.etapes) if (e.id === id) return { module: m, etape: e };
    return null;
  },
  async rafraichirProgression() {
    const u = session.get();
    if (!u || u.role !== "eleve") return;
    const r = await appeler("connexion", { code: u.code });
    u.progression = r.progression || {};
    session.set(u);
  },
  naviguer(hash) { location.hash = hash; },
};

function afficherEntete(u) {
  const zone = document.getElementById("utilisateur");
  zone.innerHTML = "";
  if (!u) return;
  zone.append(
    el("span", { className: "utilisateur-nom" }, u.role === "prof" ? "Espace enseignant" : `${u.prenom} ${u.nom} · ${u.classe}`),
    el("button", { className: "bouton lien", type: "button", id: "boutonDeconnexion", onclick: () => { session.clear(); if (location.hash) location.hash = ""; else route(); } }, "Se déconnecter"),
  );
}

function vueConnexion() {
  const champ = el("input", { id: "champCode", className: "champ-code", placeholder: "XXXX-XXXX", autocomplete: "off", spellcheck: false, maxLength: 20, "aria-label": "Code personnel" });
  const erreur = el("p", { className: "message-erreur", id: "erreurConnexion", role: "alert", hidden: true });
  const bouton = el("button", { className: "bouton principal", type: "submit", id: "boutonConnexion" }, "Entrer");
  const form = el("form", { className: "carte connexion", id: "formConnexion" },
    el("h1", {}, "Atelier Tableur"),
    el("p", { className: "sous-titre" }, "Théorie, démonstrations et exercices pour apprendre le tableur pas à pas."),
    el("label", { htmlFor: "champCode" }, "Ton code personnel"),
    champ, erreur, bouton,
    !API_CONFIGUREE ? el("div", { className: "bandeau-demo", id: "bandeauDemo" },
      el("strong", {}, "Mode démonstration"),
      el("p", {}, "Le serveur Google n'est pas encore relié : la correction automatique tourne dans ce navigateur et les résultats y restent enregistrés."),
      el("p", {}, "Codes d'essai : élève ", el("code", {}, CODES_DEMO.eleves[0][0]), " ou ", el("code", {}, CODES_DEMO.eleves[1][0]), " · professeur ", el("code", {}, CODES_DEMO.prof)),
      el("button", { className: "bouton lien", type: "button", onclick: () => { reinitialiserDemo(); notifier("Démonstration remise à zéro.", "succes"); } }, "Remettre la démonstration à zéro")) : null,
  );
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    erreur.hidden = true;
    bouton.disabled = true; bouton.textContent = "Connexion…";
    try {
      const r = await appeler("connexion", { code: champ.value });
      session.set({ code: champ.value.trim().toUpperCase(), role: r.role, prenom: r.prenom, nom: r.nom, classe: r.classe, progression: r.progression || {} });
      const cible = r.role === "prof" ? "#/prof" : "#/accueil";
      if (location.hash === cible) route(); else location.hash = cible;
    } catch (err) {
      erreur.textContent = err instanceof ErreurApi ? err.message : "Erreur inattendue.";
      erreur.hidden = false;
    } finally {
      bouton.disabled = false; bouton.textContent = "Entrer";
    }
  });
  setTimeout(() => champ.focus(), 50);
  return { noeud: form };
}

let jeton = 0;
async function route() {
  const monJeton = ++jeton;
  if (vueCourante && vueCourante.quitter) {
    const ok = await vueCourante.quitter();
    if (ok === false) return;
  }
  const u = session.get();
  afficherEntete(u);
  racine.innerHTML = "";
  racine.className = "";
  const [, chemin = "", param] = (location.hash || "").split("/");
  try {
    if (!u) vueCourante = vueConnexion();
    else if (chemin === "lecon") vueCourante = await vueLecon(param, contexte);
    else if (chemin === "exercice") vueCourante = await vueExercice(param, contexte);
    else if (chemin === "sommatif") vueCourante = await vueSommatif(contexte);
    else if (chemin === "resultats") vueCourante = await vueResultats(contexte);
    else if (chemin === "prof" && u.role === "prof") vueCourante = await vueProf(contexte);
    else vueCourante = await vueAccueil(contexte);
    if (monJeton !== jeton) { if (vueCourante.quitter) vueCourante.quitter(); return; }
    racine.innerHTML = "";
    racine.append(vueCourante.noeud);
    if (vueCourante.apresAffichage) await vueCourante.apresAffichage();
  } catch (err) {
    console.error(err);
    racine.append(el("div", { className: "carte" }, el("p", { className: "message-erreur" }, err.message || String(err)), el("a", { href: "#/accueil" }, "← Retour à l'accueil")));
  }
}

window.addEventListener("hashchange", route);
window.addEventListener("unhandledrejection", (e) => { if (e.reason instanceof ErreurApi) notifier(e.reason.message, "erreur"); });
route();
