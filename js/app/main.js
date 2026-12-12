// main.js — Point d'entrée : connexion et navigation (#/accueil, #/lecon/<id>, #/exercice/<id>, #/sommatif, #/resultats, #/album, #/defi/<carte>, #/prof)
import { session } from "./session.js";
import { appeler, ErreurApi } from "./api.js";
import { API_CONFIGUREE } from "./config.js";
import { CODES_DEMO, reinitialiserDemo } from "./serveur-demo.js";
import { el, chargerJson, notifier, confirmer } from "./outils.js";
import { fileEnvoi } from "./file-envoi.js";
import { progression } from "./progression.js";
import { vueAccueil } from "./vues/accueil.js";
import { vueLecon } from "./vues/lecon.js";
import { vueExercice } from "./vues/exercice.js";
import { vueSommatif } from "./vues/sommatif.js";
import { vueResultats } from "./vues/resultats.js";
import { vueProf } from "./vues/prof.js";
import { vueDonnees } from "./vues/donnees.js";
import { vueAlbum } from "./vues/album.js";
import { vueDefi } from "./vues/defi.js";
import { album, lienAlbum } from "./boosters.js";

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
    u.activites = r.activites || {};
    u.essaisMax = r.essaisMax || 0;
    u.remediation = r.remediation || [];
    session.set(u);
  },
  naviguer(hash) { location.hash = hash; },
};

// Indicateur d'enregistrement : « Enregistré » seulement quand le classeur a tout confirmé
const indicateur = el("button", { className: "etat-enregistrement", type: "button", id: "etatEnregistrement", title: "État de l'enregistrement dans le classeur" });
indicateur.addEventListener("click", () => fileEnvoi.relancer());
let desabonner = null, desabonnerAlbum = null;
function majIndicateur(etat) {
  indicateur.classList.toggle("en-attente", etat.attente > 0);
  if (!etat.attente) { indicateur.textContent = "✔ Tout est enregistré"; return; }
  const s = etat.prochainEssai ? Math.max(0, Math.round((etat.prochainEssai - Date.now()) / 1000)) : 0;
  indicateur.textContent = etat.enCours ? `⏳ Envoi en cours (${etat.attente})…` : `⏳ ${etat.attente} envoi(s) en attente · nouvel essai ${s ? "dans " + s + " s" : "imminent"} (cliquer pour réessayer)`;
}
setInterval(() => { if (!fileEnvoi.vide()) majIndicateur(fileEnvoi.etat()); }, 1000);

async function deconnecter() {
  if (!fileEnvoi.vide()) {
    const ok = await confirmer("Des réponses ne sont pas encore enregistrées", "Si tu te déconnectes maintenant, elles resteront sur ce PC et partiront à ta prochaine connexion ici. Il vaut mieux attendre que l'indicateur affiche « Tout est enregistré ».", "Se déconnecter quand même");
    if (!ok) return;
  }
  session.clear();
  album.oublier();
  if (location.hash) location.hash = ""; else route();
fileEnvoi.relancer();
}

function afficherEntete(u) {
  const zone = document.getElementById("utilisateur");
  zone.innerHTML = "";
  if (desabonner) { desabonner(); desabonner = null; }
  if (desabonnerAlbum) { desabonnerAlbum(); desabonnerAlbum = null; }
  if (!u) return;
  if (u.role === "eleve") {
    const lien = lienAlbum();
    desabonnerAlbum = lien.desabonner;
    zone.append(lien.noeud, indicateur);
    desabonner = fileEnvoi.abonner(majIndicateur);
    if (!album.etat()) album.charger().catch(() => {});
  }
  zone.append(
    el("span", { className: "utilisateur-nom" }, u.role === "prof" ? "Espace enseignant" : `${u.prenom} ${u.nom} · ${u.classe}`),
    el("button", { className: "bouton lien", type: "button", id: "boutonDeconnexion", onclick: () => deconnecter() }, "Se déconnecter"),
  );
}

const pourMoi = (item) => { const u = session.get(); return u && item.donnees.code === u.code; };
window.addEventListener("envoi-confirme", (e) => notifier(pourMoi(e.detail.item) ? `${libelleLisible(e.detail.item.libelle)} : enregistré dans le classeur ✔` : "Un envoi en attente d'un autre élève de ce PC vient d'être enregistré ✔", "succes"));
window.addEventListener("envoi-refuse", (e) => notifier(`${libelleLisible(e.detail.item.libelle)} : refusé par le serveur (${e.detail.erreur.message})`, "erreur"));
function libelleLisible(l) { return String(l).startsWith("progression:") ? "Progression" : l; }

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
      session.set({ code: champ.value.trim().toUpperCase(), role: r.role, prenom: r.prenom, nom: r.nom, classe: r.classe, progression: r.progression || {}, activites: r.activites || {}, essaisMax: r.essaisMax || 0, remediation: r.remediation || [] });
      fileEnvoi.relancer(); // envois restés en attente sur ce PC lors d'une session précédente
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
    if (chemin === "donnees") vueCourante = vueDonnees();
    else if (!u) vueCourante = vueConnexion();
    else if (chemin === "lecon") vueCourante = await vueLecon(param, contexte);
    else if (chemin === "exercice") vueCourante = await vueExercice(param, contexte);
    else if (chemin === "sommatif") vueCourante = await vueSommatif(contexte);
    else if (chemin === "resultats") vueCourante = await vueResultats(contexte);
    else if (chemin === "album") vueCourante = await vueAlbum(contexte);
    else if (chemin === "defi") vueCourante = await vueDefi(param, contexte);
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

// Cache hors ligne : le tableur (≈ 1,7 Mo compressé) n'est téléchargé qu'une fois, puis servi depuis l'ordinateur.
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
fileEnvoi.relancer();
