// main.js — Point d'entrée : connexion et navigation (#/accueil = menu des modules, #/tableur = parcours tableur, #/lecon/<id>, #/exercice/<id>, #/sommatif, #/resultats, #/album, #/defi/<carte>, #/prof)
import { session, garde, migrerAnciennesCles } from "./session.js";
import { appeler, ErreurApi } from "./api.js";
import { API_CONFIGUREE } from "./config.js";
import { CODES_DEMO, reinitialiserDemo } from "./serveur-demo.js";
import { el, chargerJson, notifier, confirmer } from "./outils.js";
import { fileEnvoi } from "./file-envoi.js";
import { progression } from "./progression.js";
import { vueAccueil } from "./vues/accueil.js";
import { vuePortail } from "./vues/portail.js";
import { vueLecon } from "../../modules/tableur/js/vues/lecon.js";
import { vueExercice } from "../../modules/tableur/js/vues/exercice.js";
import { vueSommatif } from "../../modules/tableur/js/vues/sommatif.js";
import { vueResultats } from "./vues/resultats.js";
import { vueProf } from "./vues/prof.js";
import { vueDonnees } from "./vues/donnees.js";
import { vueAlbum } from "./vues/album.js";
import { vueDefi } from "../../modules/tableur/js/vues/defi.js";
import { album, lienAlbum } from "./boosters.js";
import { vueLecon as vueLeconWeb } from "../../modules/html-css/js/vues/lecon.js";
import { vueExercice as vueExerciceWeb } from "../../modules/html-css/js/vues/exercice.js";
import { vueDefi as vueDefiWeb } from "../../modules/html-css/js/vues/defi.js";
import { MODULES_THEORIE } from "../../modules/theorie/js/modules.js";
import { afficherLancement } from "./lancement.js";
import { musique, boutonMusique } from "./musique.js";
import { academie, lienAcademie } from "./academie.js";
import { vueBoutique } from "./vues/boutique.js";
import { vueEquipage } from "./vues/equipage.js";
import { vueParchemin } from "./vues/parchemin.js";
import { vueProjection } from "./vues/projection.js";
import { boutonCentre } from "./navigation.js";

const racine = document.getElementById("app");
let vueCourante = null;
let catalogue = null;

export const contexte = {
  async catalogue() { return catalogue || (catalogue = await chargerJson("modules/tableur/contenu/catalogue.json")); },
  async etape(id) {
    const cat = await this.catalogue();
    for (const m of cat.modules) for (const e of m.etapes) if (e.id === id) return { module: m, etape: e };
    return null;
  },
  async rafraichirProgression() {
    const u = session.get();
    if (!u || u.role !== "eleve") return;
    const r = await appeler("connexion", {});
    u.progression = r.progression || {};
    u.activites = r.activites || {};
    u.essaisMax = r.essaisMax || 0;
    u.remediation = r.remediation || [];
    session.set(u);
  },
  naviguer(hash) { location.hash = hash; },
};

// Module HTML et CSS : même contexte, avec son propre catalogue (#/web, #/web/lecon/<id>, #/web/exercice/<id>)
let catalogueWeb = null;
const contexteWeb = Object.assign({}, contexte, {
  async catalogue() { return catalogueWeb || (catalogueWeb = await chargerJson("modules/html-css/contenu/catalogue.json")); },
  async etape(id) {
    const cat = await this.catalogue();
    for (const m of cat.modules) for (const e of m.etapes) if (e.id === id) return { module: m, etape: e };
    return null;
  },
});
// Le matériel (#/materiel…) et Logiciels et systèmes (#/logiciels…) : même noyau, chacun son catalogue.
// Les vues sont chargées à la demande (un élève qui n'ouvre pas ces modules ne les télécharge pas).
const contextesTheorie = {};
function contexteTheorie(mod) {
  if (contextesTheorie[mod.id]) return contextesTheorie[mod.id];
  let cat = null;
  return (contextesTheorie[mod.id] = Object.assign({}, contexte, {
    async catalogue() { return cat || (cat = await chargerJson(mod.contenu + "catalogue.json")); },
    async etape(id) {
      const c = await this.catalogue();
      for (const m of c.modules) for (const e of m.etapes) if (e.id === id) return { module: m, etape: e };
      return null;
    },
  }));
}
async function vueTheorie(mod, param, id) {
  const ctx = contexteTheorie(mod);
  if (param === "lecon") return (await import("../../modules/theorie/js/vues/lecon.js")).vueLecon(id, ctx, mod);
  if (param === "exercice") return (await import("../../modules/theorie/js/vues/exercice.js")).vueExercice(id, ctx, mod);
  if (param === "album") return vueAlbum(ctx, { app: mod.app });
  if (param === "defi") return (await import("../../modules/theorie/js/vues/defi.js")).vueDefi(id, ctx, mod);
  return vueAccueil(ctx, { titre: mod.titre, sansRaccourcis: true, album: mod.app, lien: (e) => e.type === "sommatif" ? "#/sommatif" : `${mod.route}/${e.type === "lecon" ? "lecon" : "exercice"}/${e.id}` });
}

// Un module « masque » (modules/modules.json) n'est ouvert qu'au professeur, pour la préparation.
async function moduleOuvert(id, u) {
  if (u.role === "prof") return true;
  const reg = await chargerJson("modules/modules.json").catch(() => null);
  const m = reg && reg.modules.find((x) => x.id === id);
  return !!m && m.etat === "actif";
}
async function vueWeb(param, id) {
  if (param === "lecon") return vueLeconWeb(id, contexteWeb);
  if (param === "exercice") return vueExerciceWeb(id, contexteWeb);
  if (param === "album") return vueAlbum(contexteWeb, { app: "web" });
  if (param === "defi") return vueDefiWeb(id, contexteWeb);
  return vueAccueil(contexteWeb, { titre: "HTML et CSS", sansRaccourcis: true, album: "web", lien: (e) => e.type === "sommatif" ? "#/sommatif" : `#/web/${e.type === "lecon" ? "lecon" : "exercice"}/${e.id}` });
}

// Indicateur d'enregistrement : « Enregistré » seulement quand le classeur a tout confirmé
const indicateur = el("button", { className: "etat-enregistrement", type: "button", id: "etatEnregistrement", title: "État de l'enregistrement dans le classeur" });
indicateur.addEventListener("click", () => fileEnvoi.relancer());
let desabonner = null, desabonnerAlbum = null, desabonnerMusique = null, desabonnerAcademie = null;
function majIndicateur(etat) {
  indicateur.classList.toggle("en-attente", etat.attente > 0);
  if (!etat.attente) { indicateur.textContent = "✔ Tout est enregistré"; return; }
  const s = etat.prochainEssai ? Math.max(0, Math.round((etat.prochainEssai - Date.now()) / 1000)) : 0;
  // Pas de réseau du tout : on le dit, et l'envoi repart tout seul au retour de la connexion (pas de faux « envoi en cours »).
  if (typeof navigator !== "undefined" && navigator.onLine === false) { indicateur.textContent = `⏳ ${etat.attente} envoi(s) en attente · pas de connexion, envoi dès son retour`; return; }
  indicateur.textContent = etat.enCours ? `⏳ Envoi en cours (${etat.attente})…` : `⏳ ${etat.attente} envoi(s) en attente · nouvel essai ${s ? "dans " + s + " s" : "imminent"} (cliquer pour réessayer)`;
}
setInterval(() => { if (!fileEnvoi.vide()) majIndicateur(fileEnvoi.etat()); }, 1000);

// message : affiché sur la page de connexion (déconnexion automatique, session perdue…)
async function deconnecter({ message = "", auto = false } = {}) {
  if (!auto && !fileEnvoi.vide()) {
    const ok = await confirmer("Des réponses ne sont pas encore enregistrées", "Si tu te déconnectes maintenant, elles resteront sur ce PC et partiront à ta prochaine connexion ici. Il vaut mieux attendre que l'indicateur affiche « Tout est enregistré ».", "Se déconnecter quand même");
    if (!ok) return;
  }
  const u = session.get();
  // Le jeton est annulé sur le serveur, sauf si des envois de cet élève attendent encore sur ce PC
  // (ils partent avec ce jeton dès que le réseau revient ; il expire seul 2 h après la dernière activité).
  if (u && u.jeton && fileEnvoi.vide()) appeler("deconnexion", { jeton: u.jeton }, { essais: 1 }).catch(() => {});
  musique.arreter();
  academie.oublier();
  session.clear();
  if (message) sessionStorage.setItem(CLE_MESSAGE, message);
  album.oublier();
  if (location.hash) location.hash = ""; else route();
fileEnvoi.relancer();
}

function afficherEntete(u) {
  const zone = document.getElementById("utilisateur");
  zone.innerHTML = "";
  if (desabonner) { desabonner(); desabonner = null; }
  if (desabonnerAlbum) { desabonnerAlbum(); desabonnerAlbum = null; }
  if (desabonnerMusique) { desabonnerMusique(); desabonnerMusique = null; }
  if (desabonnerAcademie) { desabonnerAcademie(); desabonnerAcademie = null; }
  if (!u) return;
  const la = lienAcademie();
  desabonnerAcademie = la.desabonner;
  zone.append(la.noeud);
  academie.charger();
  const bm = boutonMusique();
  desabonnerMusique = bm.desabonner;
  zone.append(bm.noeud);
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

const pourMoi = (item) => { const u = session.get(); return u && item.idLocal === u.idLocal; };
window.addEventListener("envoi-confirme", (e) => notifier(pourMoi(e.detail.item) ? `${libelleLisible(e.detail.item.libelle)} : enregistré dans le classeur ✔` : "Un envoi en attente d'un autre élève de ce PC vient d'être enregistré ✔", "succes"));
window.addEventListener("envoi-refuse", (e) => notifier(`${libelleLisible(e.detail.item.libelle)} : refusé par le serveur (${e.detail.erreur.message})`, "erreur"));
function libelleLisible(l) { return String(l).startsWith("progression:") ? "Progression" : l; }

// Session perdue (expirée, ou quelqu'un s'est connecté avec ce code ailleurs) : retour à la page de connexion.
// Pendant une épreuve, on ne coupe rien : la copie est signée par la clé de ce PC et part quand même.
window.addEventListener("session-perdue", (e) => {
  if (!session.get()) return;
  if (garde.epreuve) { notifier(e.detail.message, "erreur"); return; }
  deconnecter({ message: e.detail.message, auto: true });
});

// Déconnexion automatique après 20 minutes sans activité (PC de classe laissé ouvert), sauf pendant une épreuve.
// Le professeur a 2 heures : pendant un sommatif, il projette le code d'épreuve et suit les copies sans toucher la souris.
const INACTIVITE_MS = 20 * 60 * 1000;
const INACTIVITE_PROF_MS = 120 * 60 * 1000;
const CLE_ACTIVITE = "plateforme-calc-activite";
let derniereNote = 0;
function noterActivite() {
  const t = Date.now();
  if (t - derniereNote < 5000) return;
  derniereNote = t;
  sessionStorage.setItem(CLE_ACTIVITE, String(t));
}
["pointerdown", "keydown", "mousemove", "wheel", "touchstart", "scroll"].forEach((ev) => window.addEventListener(ev, noterActivite, { passive: true, capture: true }));
setInterval(() => {
  // Page du sommatif (attente de l'ouverture comprise) : pas de déconnexion, l'élève attend le signal du professeur.
  if (!session.get() || garde.epreuve || location.hash.startsWith("#/sommatif")) { noterActivite(); return; }
  const t = Number(sessionStorage.getItem(CLE_ACTIVITE) || Date.now());
  const prof = session.get().role === "prof";
  if (Date.now() - t > (prof ? INACTIVITE_PROF_MS : INACTIVITE_MS)) deconnecter({ message: prof ? "Déconnexion après 2 heures sans activité. Retape ton code pour continuer." : "Tu as été déconnecté après 20 minutes sans activité. Retape ton code pour continuer.", auto: true });
}, 30000);

// Toutes les minutes (et au retour sur l'onglet) : la session est-elle encore valable ? Si quelqu'un s'est connecté
// avec ce code ailleurs, la déconnexion se voit tout de suite (événement « session-perdue »), même sans rien toucher.
// Pendant une épreuve, les sauvegardes toutes les 30 s font déjà ce travail.
// La vérification se fait aussi quand l'onglet est caché : un navigateur est souvent considéré comme caché
// dès qu'une autre fenêtre le recouvre (PC de classe, deux navigateurs côte à côte…).
function verifierSession() {
  const u = session.get();
  if (!u || garde.epreuve) return;
  appeler("session", {}, { essais: 1 }).catch(() => {});
}
setInterval(verifierSession, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) verifierSession(); });

const CLE_MESSAGE = "plateforme-calc-message-connexion";

function vueConnexion() {
  // Champ masqué comme un mot de passe : le code ne se lit pas par-dessus l'épaule.
  const champ = el("input", { id: "champCode", type: "password", className: "champ-code", placeholder: "XXXX-XXXX", autocomplete: "off", spellcheck: false, maxLength: 20, "aria-label": "Code personnel" });
  const voir = el("button", { type: "button", className: "bouton lien voir-code", id: "voirCode", "aria-pressed": "false", onclick: () => {
    const visible = champ.type === "password";
    champ.type = visible ? "text" : "password";
    voir.textContent = visible ? "Masquer" : "Afficher";
    voir.setAttribute("aria-pressed", String(visible));
    champ.focus();
  } }, "Afficher");
  const erreur = el("p", { className: "message-erreur", id: "erreurConnexion", role: "alert", hidden: true });
  const messageAvant = sessionStorage.getItem(CLE_MESSAGE);
  sessionStorage.removeItem(CLE_MESSAGE);
  const info = messageAvant ? el("p", { className: "message-info", id: "messageConnexion", role: "status" }, messageAvant) : null;
  const bouton = el("button", { className: "bouton principal", type: "submit", id: "boutonConnexion" }, "Entrer");
  const form = el("form", { className: "carte connexion", id: "formConnexion" },
    el("h1", {}, "Atelier informatique"),
    el("p", { className: "sous-titre" }, "Théorie, démonstrations et exercices pour apprendre l'informatique pas à pas."),
    info,
    el("label", { htmlFor: "champCode" }, "Ton code personnel"),
    el("div", { className: "champ-code-ligne" }, champ, voir), erreur, bouton,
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
      migrerAnciennesCles(champ.value, r.idLocal, r.jeton);
      fileEnvoi.rattacher(r.idLocal, r.jeton);
      champ.value = "";
      sessionStorage.setItem(CLE_ACTIVITE, String(Date.now()));
      session.set({ jeton: r.jeton, idLocal: r.idLocal, role: r.role, prenom: r.prenom, nom: r.nom, classe: r.classe, progression: r.progression || {}, activites: r.activites || {}, essaisMax: r.essaisMax || 0, remediation: r.remediation || [] });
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

// Musique douce dans le parcours tableur (leçons, entraînements, album…), jamais pendant un formatif ou un sommatif.
async function choisirAmbiance(u, chemin, param, param2) {
  // Le matériel, Logiciels et systèmes : musique douce, silence pendant un formatif
  if (u && MODULES_THEORIE[chemin]) {
    const mod = MODULES_THEORIE[chemin];
    if (param !== "exercice") { musique.ambiance(mod.ambiance); return; }
    musique.ambiance(null);
    const info = await contexteTheorie(mod).etape(param2).catch(() => null);
    if (!info || ["formatif", "sommatif"].includes(info.etape.type) || location.hash !== `${mod.route}/exercice/${param2}`) return;
    musique.ambiance(mod.ambiance);
    return;
  }
  // Module HTML et CSS : même règle (musique douce, silence pendant un formatif)
  if (u && chemin === "web") {
    if (param !== "exercice") { musique.ambiance("web"); return; }
    musique.ambiance(null);
    const info = await contexteWeb.etape(param2).catch(() => null);
    if (!info || ["formatif", "sommatif"].includes(info.etape.type) || location.hash !== `#/web/exercice/${param2}`) return;
    musique.ambiance("web");
    return;
  }
  if (!u || !ROUTES_TABLEUR.has(chemin) || chemin === "sommatif") { musique.ambiance(null); return; }
  if (chemin === "exercice") {
    musique.ambiance(null); // silence le temps de vérifier le type de l'étape
    const info = await contexte.etape(param).catch(() => null);
    if (!info || ["formatif", "sommatif"].includes(info.etape.type)) return;
    const [, cheminActuel, paramActuel] = (location.hash || "").split("/");
    if (cheminActuel !== chemin || paramActuel !== param) return;
  }
  musique.ambiance("tableur");
}

const ROUTES_TABLEUR = new Set(["tableur", "lecon", "exercice", "sommatif", "resultats", "album", "defi"]);
let cheminPrecedent = null;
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
  const [, chemin = "", param, param2] = (location.hash || "").split("/");
  // L'album (lien de l'en-tête) appartient au module Tableur : pas sur le menu de départ.
  document.body.dataset.vue = chemin || "accueil";
  // Écran de lancement quand on ENTRE dans le parcours tableur (depuis le menu ou au chargement), pas en y naviguant.
  if (u && chemin === "tableur" && !ROUTES_TABLEUR.has(cheminPrecedent)) afficherLancement("tableur");
  if (u && chemin === "web" && !param && cheminPrecedent !== "web" && await moduleOuvert("html-css", u)) afficherLancement("html-css");
  if (u && MODULES_THEORIE[chemin] && !param && cheminPrecedent !== chemin && await moduleOuvert(chemin, u)) afficherLancement(chemin);
  cheminPrecedent = chemin;
  choisirAmbiance(u, chemin, param, param2);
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
    else if (chemin === "boutique") vueCourante = await vueBoutique(contexte);
    else if (chemin === "equipage") vueCourante = await vueEquipage(contexte);
    else if (chemin === "parchemin") vueCourante = await vueParchemin(contexte);
    else if (chemin === "projection") vueCourante = await vueProjection(contexte);
    else if (chemin === "tableur") vueCourante = await vueAccueil(contexte);
    else if (chemin === "web" && await moduleOuvert("html-css", u)) vueCourante = await vueWeb(param, param2);
    else if (MODULES_THEORIE[chemin] && await moduleOuvert(chemin, u)) vueCourante = await vueTheorie(MODULES_THEORIE[chemin], param, param2);
    else vueCourante = await vuePortail(contexte);
    if (monJeton !== jeton) { if (vueCourante.quitter) vueCourante.quitter(); return; }
    racine.innerHTML = "";
    racine.append(vueCourante.noeud);
    if (vueCourante.apresAffichage) await vueCourante.apresAffichage();
  } catch (err) {
    console.error(err);
    racine.append(el("div", { className: "carte" }, el("p", { className: "message-erreur" }, err.message || String(err)), boutonCentre()));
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
