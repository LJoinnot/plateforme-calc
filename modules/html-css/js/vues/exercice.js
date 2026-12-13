// vues/exercice.js (HTML et CSS) — Entraînement (corrigé dans le navigateur, non noté) et formatif (corrigé par le serveur).
// Même déroulement que le tableur : consignes numérotées, « Vérifier », conseils, astuce après deux essais ratés,
// brouillon gardé sur le PC, formatif envoyé par la file d'envoi (rien n'est « validé » avant la réponse du classeur).
import { el, chargerJson, nombre, confirmer, notifier, chargerCss } from "../../../../noyau/js/outils.js";
import { session, brouillons } from "../../../../noyau/js/session.js";
import { appeler } from "../../../../noyau/js/api.js";
import { fileEnvoi } from "../../../../noyau/js/file-envoi.js";
import { progression } from "../../../../noyau/js/progression.js";
import { annoncerGains } from "../../../../noyau/js/boosters.js";
import { EditeurWeb } from "../editeur.js";

export async function vueExercice(id, ctx) {
  const info = ctx && ctx.etape ? await ctx.etape(id) : null;
  if (ctx && ctx.etape && !info) throw new Error("Exercice introuvable.");
  await chargerCss("modules/html-css/css/web.css");
  const ex = await chargerJson(`modules/html-css/contenu/${id}.json`);
  const formatif = (info ? info.etape.type : ex.type) === "formatif";
  const u = session.get() || { role: "visiteur" };
  const prog = (u.progression || {})[id] || {};
  const ratesParTache = {};

  const noeud = el("div", { className: "exercice exercice-web " + (formatif ? "mode-formatif" : "mode-entrainement"), id: "vueExercice" });
  const hote = el("div", { className: "exercice-editeur", id: "exerciceEditeur" });
  const retour = el("div", { className: "retour-correction", id: "retourCorrection", "aria-live": "polite" });
  const boutonVerifier = el("button", { className: "bouton principal", type: "button", id: "boutonVerifier" }, formatif ? "Vérifier et enregistrer" : "Vérifier");
  const boutonIndice = formatif ? el("button", { className: "bouton indice", type: "button", id: "boutonIndice" }, prog.indice ? "Revoir l'indice" : "Indice (−0,5 pt)") : null;
  const boutonReinit = el("button", { className: "bouton secondaire", type: "button", id: "boutonRecommencer" }, "Recommencer");
  const zoneIndice = el("div", { className: "indice-texte", id: "zoneIndice", hidden: true });
  const compteurEssais = formatif ? el("p", { className: "petit compteur-essais", id: "compteurEssais" }) : null;
  const listeTaches = el("ol", { className: "liste-taches liste-taches-web", id: "listeTaches" });
  ex.taches.forEach((t) => listeTaches.append(el("li", { dataset: { tache: t.id } }, el("span", { className: "tache-texte" }, t.consigne))));

  function majEssais(essais, max, valide) {
    if (!compteurEssais) return;
    if (!max) { compteurEssais.textContent = essais ? `Essais utilisés : ${essais} (sans limite).` : ""; return; }
    const reste = Math.max(0, max - essais);
    compteurEssais.textContent = `Essais : ${essais} sur ${max}` + (valide ? "." : reste === 1 ? " · dernier essai, vérifie bien avant d'envoyer." : reste === 0 ? " · plus d'essai. Ton meilleur score est gardé ; ton professeur peut t'en accorder d'autres." : ".");
    compteurEssais.classList.toggle("dernier", reste <= 1 && !valide);
    if (reste === 0 && !valide) { boutonVerifier.disabled = true; boutonVerifier.textContent = "Plus d'essai disponible"; }
  }

  noeud.append(
    el("div", { className: "exercice-entete" },
      el("a", { className: "retour", href: "#/web" }, "← Parcours"),
      el("span", { className: "pastille " + (formatif ? "pastille-formatif" : "pastille-entrainement") }, formatif ? "Formatif · compte pour la période" : "Entraînement · droit à l'erreur"),
      el("h1", {}, ex.titre)),
    el("div", { className: "exercice-web-corps" },
      el("section", { className: "carte consigne consigne-web", id: "consigne" },
        el("h2", {}, "Consigne"), el("div", { id: "texteConsigne", html: ex.enonce || "" }),
        listeTaches,
        el("div", { className: "actions" }, boutonVerifier, boutonIndice, boutonReinit),
        compteurEssais, zoneIndice, retour),
      hote));

  let editeur = null, sauvegarde = null;
  const sauverMaintenant = () => { if (editeur) brouillons.ecrire(id, editeur.valeurs().projet, null, null); };
  const sauver = () => { clearTimeout(sauvegarde); sauvegarde = setTimeout(sauverMaintenant, 400); };

  function afficherResultats(details, opts = {}) {
    retour.innerHTML = "";
    const ok = details.filter((d) => d.ok).length;
    retour.append(el("p", { className: "bilan " + (ok === details.length ? "bilan-ok" : "bilan-ko") },
      ok === details.length ? "✔ Tout est juste, bravo !" : `${ok} consigne(s) réussie(s) sur ${details.length}.`,
      opts.score !== undefined ? ` Score : ${nombre(opts.score)} / ${opts.max}` : ""));
    details.forEach((d, k) => {
      const li = listeTaches.querySelector(`[data-tache="${d.id}"]`);
      if (li) li.className = d.ok ? "tache-ok" : "tache-faux";
      if (d.ok) return;
      const bloc = el("div", { className: "conseil" }, el("strong", {}, `Consigne ${(ex.taches.findIndex((t) => t.id === d.id) + 1) || k + 1} : `), el("span", {}, d.message || "à revoir"));
      if (d.astuce) bloc.append(el("p", { className: "astuce" }, "💡 " + d.astuce));
      retour.append(bloc);
    });
  }

  function afficherFormatif(r) {
    afficherResultats(r.resultats, { score: r.score, max: r.max });
    annoncerGains(r.gains);
    if (r.penalite) retour.append(el("p", { className: "petit" }, `Pénalité d'indice : −${nombre(r.penalite)} pt.`));
    if (r.valide) {
      boutonVerifier.disabled = true;
      boutonVerifier.textContent = "Exercice réussi et enregistré ✔";
      brouillons.effacer(id);
      if (ctx && ctx.rafraichirProgression) ctx.rafraichirProgression().catch(() => {});
      return;
    }
    notifier(`Essai n° ${r.essai} enregistré dans le classeur.`, "succes");
    majEssais(r.essai, r.essaisMax, false);
  }

  async function verifier() {
    const { projet } = editeur.valeurs();
    brouillons.ecrire(id, projet, null, null);
    if (!formatif) {
      const res = window.WebEngine.gradeAll(ex.taches, { projet });
      const details = res.details.map((d) => {
        const t = ex.taches.find((x) => x.id === d.id);
        ratesParTache[d.id] = (ratesParTache[d.id] || 0) + (d.ok ? 0 : 1);
        return { ...d, astuce: !d.ok && ratesParTache[d.id] >= 2 ? t.astuce : null };
      });
      afficherResultats(details);
      const reussi = res.score === res.max;
      const actuel = progression.lire(id);
      if (u.role !== "eleve") return;
      if (reussi ? actuel.etat === "reussi" : !!actuel.etat) return;
      const r = await fileEnvoi.envoyer("entrainement.valider", { exId: id, projet }, { libelle: "progression:" + id }).catch((e) => { notifier(e.message, "erreur"); return null; });
      if (!r) return;
      const traiter = (rep) => {
        progression.mettreAJour(rep.activites);
        if (!reussi) return;
        if (rep.reussi) { notifier("Entraînement réussi et enregistré ✔", "succes"); annoncerGains(rep.gains); }
        else notifier("Le classeur n'a pas validé toutes tes réponses : vérifie-les encore.", "erreur");
      };
      if (r.statut === "enregistre") traiter(r.reponse);
      else { if (reussi) notifier("Entraînement réussi ! Enregistrement en attente : il partira dès que la connexion revient.", "info"); r.confirmation.then(traiter).catch(() => {}); }
      return;
    }
    boutonVerifier.disabled = true; boutonVerifier.textContent = "Correction en cours…";
    try {
      const r = await fileEnvoi.envoyer("formatif.soumettre", { exId: id, projet }, { libelle: `Formatif « ${ex.titre} »` });
      if (r.statut === "enregistre") { afficherFormatif(r.reponse); return; }
      retour.innerHTML = "";
      retour.append(el("div", { className: "attente-envoi", id: "attenteEnvoi" }, el("strong", {}, "⏳ En attente d'enregistrement"),
        el("p", {}, "La connexion avec le classeur ne répond pas. Ton travail est gardé sur cet ordinateur et sera envoyé automatiquement dès que possible. La correction s'affichera à ce moment-là."),
        el("p", {}, "Ne ferme pas cette page et ne te déconnecte pas.")));
      boutonVerifier.textContent = "En attente d'enregistrement…";
      r.confirmation.then((rep) => { boutonVerifier.disabled = false; boutonVerifier.textContent = "Vérifier et enregistrer"; afficherFormatif(rep); })
        .catch((e) => { notifier(e.message, "erreur"); boutonVerifier.disabled = false; boutonVerifier.textContent = "Vérifier et enregistrer"; });
    } finally {
      if (boutonVerifier.textContent.startsWith("Correction")) { boutonVerifier.disabled = false; boutonVerifier.textContent = "Vérifier et enregistrer"; }
    }
  }

  async function indice() {
    if (!prog.indice && !(await confirmer("Débloquer l'indice ?", "Ton score maximum pour cet exercice baissera de 0,5 point.", "Débloquer (−0,5 pt)"))) return;
    const r = await appeler("formatif.indice", { exId: id });
    prog.indice = true;
    zoneIndice.hidden = false; zoneIndice.textContent = "💡 " + r.indice;
    boutonIndice.textContent = "Indice débloqué";
  }

  async function recommencer() {
    if (!(await confirmer("Recommencer ?", "Tout ce que tu as écrit dans les fichiers sera effacé.", "Effacer"))) return;
    brouillons.effacer(id);
    editeur.remplacerTout(ex.projet);
    retour.innerHTML = "";
    listeTaches.querySelectorAll("li").forEach((li) => (li.className = ""));
  }

  async function monter() {
    const b = brouillons.lire(id);
    editeur = window.__editeurWeb = await EditeurWeb.creer(hote, { projet: (b && b.reponses && typeof b.reponses === "object" && !Array.isArray(b.reponses)) ? b.reponses : ex.projet, medias: ex.medias || {}, arborescence: !!ex.arborescence, onChange: sauver, lectureSeule: formatif && !!prog.valide });
    if (formatif && prog.valide) { boutonVerifier.disabled = true; boutonVerifier.textContent = `Déjà réussi : ${nombre(prog.score)} / ${prog.max}`; }
    if (formatif) majEssais(prog.essais || 0, prog.essaisMax !== undefined ? prog.essaisMax : (u.essaisMax || 0), !!prog.valide);
  }

  boutonVerifier.addEventListener("click", () => verifier().catch((e) => notifier(e.message, "erreur")));
  if (boutonIndice) boutonIndice.addEventListener("click", () => indice().catch((e) => notifier(e.message, "erreur")));
  boutonReinit.addEventListener("click", () => recommencer());

  return { noeud, apresAffichage: monter, quitter() { clearTimeout(sauvegarde); if (editeur) { sauverMaintenant(); editeur.detruire(); } } };
}
