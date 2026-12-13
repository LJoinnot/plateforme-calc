// vues/exercice.js — Entraînement (corrigé dans le navigateur, non noté) et formatif (corrigé par le serveur)
import { el, chargerJson, nombre, confirmer, notifier } from "../../../../noyau/js/outils.js";
import { session, brouillons } from "../../../../noyau/js/session.js";
import { appeler } from "../../../../noyau/js/api.js";
import { fileEnvoi } from "../../../../noyau/js/file-envoi.js";
import { progression } from "../../../../noyau/js/progression.js";
import { Tableur } from "../tableur.js";
import { annoncerGains } from "../../../../noyau/js/boosters.js";
import { remediation, encartRemediation } from "../../../../noyau/js/remediation.js";

const E = window.CalcEngine;

export async function vueExercice(id, ctx) {
  const info = await ctx.etape(id);
  if (!info) throw new Error("Exercice introuvable.");
  const ex = await chargerJson(`modules/tableur/contenu/${id}.json`);
  const formatif = info.etape.type === "formatif";
  const u = session.get();
  const prog = (u.progression || {})[id] || {};
  const cellules = ex.taches.filter((t) => t.cell && t.type !== "format" && t.type !== "recopie").map((t) => t.cell);
  const aMiseEnForme = ex.taches.some((t) => t.type === "format");
  const cleTache = (t) => t.cell || t.plage;
  const essaisLocaux = {};
  // Entraînement à données variables : nouvelles valeurs à chaque essai (graine gardée dans le brouillon)
  const variable = !formatif && E.aDonneesVariables(ex);
  let graine = null;
  let grilleCourante = ex.grille;
  const texte = (t) => (variable && t ? E.remplirTexte(t, grilleCourante, ex.origine) : t);

  const noeud = el("div", { className: "exercice " + (formatif ? "mode-formatif" : "mode-entrainement"), id: "vueExercice" });
  const hote = el("div", { className: "exercice-tableur", id: "exerciceTableur" });
  const retour = el("div", { className: "retour-correction", id: "retourCorrection", "aria-live": "polite" });
  const boutonVerifier = el("button", { className: "bouton principal", type: "button", id: "boutonVerifier" }, formatif ? "Vérifier et enregistrer" : "Vérifier");
  const boutonIndice = formatif ? el("button", { className: "bouton indice", type: "button", id: "boutonIndice" }, prog.indice ? "Revoir l'indice" : "Indice (−0,5 pt)") : null;
  const boutonReinit = el("button", { className: "bouton secondaire", type: "button", id: "boutonRecommencer", title: variable ? "Effacer et recommencer avec d'autres nombres" : "Effacer et recommencer" }, variable ? "🎲 Nouvelles données" : "Recommencer");
  const zoneConsigne = el("div", { id: "texteConsigne", html: ex.consigne });
  const bandeauRemediation = el("p", { className: "message-remediation", id: "bandeauRemediation", hidden: true });
  function majBandeauRemediation() {
    const comps = formatif ? [] : remediation.pourEntrainement(id);
    bandeauRemediation.hidden = !comps.length;
    bandeauRemediation.textContent = comps.length ? `🔁 Conseillé pour revoir : ${comps.join(", ")}. Réussis-le pour avancer dans ta remédiation.` : "";
  }
  const zoneIndice = el("div", { className: "indice-texte", id: "zoneIndice", hidden: true });
  const compteurEssais = formatif ? el("p", { className: "petit compteur-essais", id: "compteurEssais" }) : null;
  function majEssais(essais, max, valide) {
    if (!compteurEssais) return;
    if (!max) { compteurEssais.textContent = essais ? `Essais utilisés : ${essais} (sans limite).` : ""; return; }
    const reste = Math.max(0, max - essais);
    compteurEssais.textContent = `Essais : ${essais} sur ${max}` + (valide ? "." : reste === 1 ? " · dernier essai, vérifie bien avant d'envoyer." : reste === 0 ? " · plus d'essai. Ton meilleur score est gardé ; ton professeur peut t'en accorder d'autres." : ".");
    compteurEssais.classList.toggle("dernier", reste <= 1 && !valide);
    if (reste === 0 && !valide) { boutonVerifier.disabled = true; boutonVerifier.textContent = "Plus d'essai disponible"; }
  }

  const listeTaches = el("ol", { className: "liste-taches", id: "listeTaches" });
  function rendreTextes() {
    zoneConsigne.innerHTML = texte(ex.consigne);
    listeTaches.innerHTML = "";
    ex.taches.forEach((t) => listeTaches.append(el("li", { dataset: { cell: cleTache(t), tache: t.id } }, el("code", {}, cleTache(t)), " ", t.type === "format" ? el("span", { className: "etiquette-format" }, "Mise en forme") : t.type === "recopie" ? el("span", { className: "etiquette-format" }, "Recopie") : null, " ", texte(t.consigne) || "Recopie de la formule.")));
  }
  rendreTextes();

  noeud.append(
    el("div", { className: "exercice-entete" },
      el("a", { className: "retour", href: "#/tableur" }, "← Parcours"),
      el("span", { className: "pastille " + (formatif ? "pastille-formatif" : "pastille-entrainement") }, formatif ? "Formatif · compte pour la période" : "Entraînement · droit à l'erreur"),
      variable ? el("span", { className: "pastille pastille-variable", id: "pastilleVariable" }, "🎲 Nombres différents à chaque essai") : null,
      el("h1", {}, ex.titre)),
    el("div", { className: "exercice-corps" },
      el("aside", { className: "carte consigne", id: "consigne" },
        bandeauRemediation,
        el("h2", {}, "Consigne"), zoneConsigne,
        el("h3", {}, "Cellules à compléter"), listeTaches,
        el("div", { className: "actions" }, boutonVerifier, boutonIndice, boutonReinit),
        compteurEssais, zoneIndice, retour),
      hote),
  );

  let tableur = null;
  let sauvegarde = null;
  const instantane = () => ({ reponses: tableur.lireReponses(cellules), miseEnForme: aMiseEnForme ? tableur.lireMiseEnForme() : null });
  const sauverMaintenant = () => { if (tableur && !tableur.detruit) { const i = instantane(); brouillons.ecrire(id, i.reponses, i.miseEnForme, graine); } };
  const sauver = () => { clearTimeout(sauvegarde); sauvegarde = setTimeout(sauverMaintenant, 400); };

  function afficherResultats(resultats, opts = {}) {
    retour.innerHTML = "";
    const ok = resultats.filter((r) => r.ok).length;
    retour.append(el("p", { className: "bilan " + (ok === resultats.length ? "bilan-ok" : "bilan-ko") },
      ok === resultats.length ? "✔ Tout est juste, bravo !" : `${ok} réponse(s) juste(s) sur ${resultats.length}.`,
      opts.score !== undefined ? ` Score : ${nombre(opts.score)} / ${opts.max}` : ""));
    if (variable && ok === resultats.length) retour.append(el("p", { className: "petit", id: "conseilNouvellesDonnees" }, "🎲 Pour t'entraîner encore, clique sur « Nouvelles données » : mêmes calculs, autres nombres."));
    resultats.forEach((r) => {
      if (r.type !== "format" && r.type !== "recopie") tableur.marquer(r.cell, r.ok ? "ok" : "faux");
      const li = (r.id && listeTaches.querySelector(`[data-tache="${r.id}"]`)) || listeTaches.querySelector(`[data-cell="${r.cell}"]`);
      if (li) li.className = r.ok ? "tache-ok" : "tache-faux";
      if (r.ok) return;
      const bloc = el("div", { className: "conseil", dataset: { cell: r.cell } }, el("strong", {}, `${r.cell} `),
        r.type === "format" ? el("span", {}, "mise en forme à revoir") : r.type === "recopie" ? el("span", {}, "recopie à revoir") : el("span", {}, `affiche « ${r.valeur ?? ""} »`));
      (r.conseils || []).forEach((c) => bloc.append(el("p", {}, c)));
      if (r.astuce) bloc.append(el("p", { className: "astuce" }, "💡 " + r.astuce));
      retour.append(bloc);
    });
  }

  function afficherAttente() {
    retour.innerHTML = "";
    retour.append(el("div", { className: "attente-envoi", id: "attenteEnvoi" },
      el("strong", {}, "⏳ En attente d'enregistrement"),
      el("p", {}, "La connexion avec le classeur ne répond pas. Ta réponse est gardée sur cet ordinateur et sera envoyée automatiquement dès que possible. La correction s'affichera à ce moment-là."),
      el("p", {}, "Ne ferme pas cette page et ne te déconnecte pas.")));
  }

  function afficherFormatif(r) {
    afficherResultats(r.resultats, { score: r.score, max: r.max });
    annoncerGains(r.gains);
    if (r.remediation) {
      remediation.mettreAJour(r.remediation);
      const encart = encartRemediation(remediation.enCours());
      if (encart) retour.append(encart);
    }
    if (r.penalite) retour.append(el("p", { className: "petit" }, `Pénalité d'indice : −${nombre(r.penalite)} pt.`));
    if (r.valide) {
      boutonVerifier.disabled = true;
      boutonVerifier.textContent = "Exercice réussi et enregistré ✔";
      tableur.verrouiller(true);
      brouillons.effacer(id);
      ctx.rafraichirProgression().catch(() => {});
      return;
    }
    notifier(`Essai n° ${r.essai} enregistré dans le classeur.`, "succes");
    majEssais(r.essai, r.essaisMax, false);
  }

  async function verifier() {
    const { reponses, miseEnForme } = instantane();
    brouillons.ecrire(id, reponses, miseEnForme, graine);
    if (!formatif) {
      const grille = E.gridFromRows(grilleCourante, ex.origine || "A1");
      const res = E.gradeAll(ex.taches, reponses, grille, { variants: 3, format: miseEnForme || {} });
      const resultats = res.results.map((r) => {
        const t = ex.taches.find((x) => x.id === r.id);
        const k = r.cell;
        essaisLocaux[k] = (essaisLocaux[k] || 0) + (r.ok ? 0 : 1);
        // L'astuce n'apparaît qu'après deux essais ratés sur la même cellule
        return { ...r, valeur: r.value, astuce: !r.ok && essaisLocaux[k] >= 2 ? texte(t.astuce) : null };
      });
      afficherResultats(resultats);
      const reussi = res.total === res.max;
      // Le classeur recorrige lui-même l'entraînement : c'est lui qui le déclare réussi et qui donne le booster.
      // On envoie la réussite, et le premier essai raté (il montre que l'exercice n'a pas été réussi du premier coup).
      // Un entraînement déjà réussi est renvoyé s'il fait partie d'une remédiation en cours (il la fait avancer).
      const actuel = progression.lire(id);
      const remed = remediation.pourEntrainement(id);
      if (u.role !== "eleve") return;
      if (reussi ? actuel.etat === "reussi" && !remed.length : !!actuel.etat) return;
      const r = await fileEnvoi.envoyer("entrainement.valider", { exId: id, reponses, miseEnForme, graine }, { libelle: "progression:" + id }).catch((e) => { notifier(e.message, "erreur"); return null; });
      if (!r) return;
      const traiter = (rep) => {
        progression.mettreAJour(rep.activites);
        if (rep.remediation) { remediation.mettreAJour(rep.remediation); majBandeauRemediation(); }
        if (!reussi) return;
        if (rep.reussi) { notifier(remed.length ? `Entraînement réussi : remédiation ${remed.join(", ")} mise à jour ✔` : "Entraînement réussi et enregistré ✔", "succes"); annoncerGains(rep.gains); }
        else notifier("Le classeur n'a pas validé toutes tes réponses : vérifie-les encore.", "erreur");
      };
      if (r.statut === "enregistre") traiter(r.reponse);
      else {
        if (reussi) notifier("Entraînement réussi ! Enregistrement en attente : il partira dès que la connexion revient.", "info");
        r.confirmation.then(traiter).catch(() => {});
      }
      return;
    }
    boutonVerifier.disabled = true; boutonVerifier.textContent = "Correction en cours…";
    try {
      const r = await fileEnvoi.envoyer("formatif.soumettre", { exId: id, reponses, miseEnForme }, { libelle: `Formatif « ${ex.titre} »` });
      if (r.statut === "enregistre") { afficherFormatif(r.reponse); return; }
      afficherAttente();
      boutonVerifier.textContent = "En attente d'enregistrement…";
      r.confirmation.then((rep) => {
        if (!tableur || tableur.detruit) { notifier(`Formatif « ${ex.titre} » enregistré : ${nombre(rep.score)} / ${rep.max}.`, "succes"); annoncerGains(rep.gains); return; }
        boutonVerifier.disabled = false; boutonVerifier.textContent = "Vérifier et enregistrer";
        afficherFormatif(rep);
      }).catch((e) => { notifier(e.message, "erreur"); boutonVerifier.disabled = false; boutonVerifier.textContent = "Vérifier et enregistrer"; });
    } finally {
      if (boutonVerifier.textContent.startsWith("Correction")) { boutonVerifier.disabled = false; boutonVerifier.textContent = "Vérifier et enregistrer"; }
    }
  }

  async function indice() {
    if (!prog.indice) {
      const ok = await confirmer("Débloquer l'indice ?", "Ton score maximum pour cet exercice baissera de 0,5 point.", "Débloquer (−0,5 pt)");
      if (!ok) return;
    }
    const r = await appeler("formatif.indice", { exId: id });
    prog.indice = true;
    zoneIndice.hidden = false; zoneIndice.textContent = "💡 " + r.indice;
    boutonIndice.textContent = "Indice débloqué";
    ctx.rafraichirProgression().catch(() => {});
  }

  async function recommencer() {
    if (!(await confirmer(variable ? "Nouvelles données ?" : "Recommencer ?", variable ? "Tes formules seront effacées et de nouveaux nombres seront tirés." : "Tes formules seront effacées de la feuille.", variable ? "Tirer" : "Effacer"))) return;
    brouillons.effacer(id);
    tableur.detruire();
    await monter();
  }

  async function monter() {
    const b = brouillons.lire(id);
    if (variable) {
      graine = (b && b.graine) || (Math.floor(Math.random() * 2147483646) + 1);
      grilleCourante = E.genererGrille(ex, graine);
      rendreTextes();
      Object.keys(essaisLocaux).forEach((k) => delete essaisLocaux[k]);
    }
    majBandeauRemediation();
    tableur = new Tableur(hote, { titre: ex.titre, grille: grilleCourante, origine: ex.origine, largeurs: ex.largeurs, cibles: cellules, miseEnForme: ex.mise_en_forme, surChangement: sauver, outilsMiseEnForme: aMiseEnForme || ex.outils_mise_en_forme });
    await tableur.monter();
    if (b) { tableur.restaurer(b.reponses); if (b.miseEnForme) tableur.appliquerMiseEnForme(b.miseEnForme); }
    if (formatif && prog.valide) {
      tableur.verrouiller(true);
      boutonVerifier.disabled = true;
      boutonVerifier.textContent = `Déjà réussi : ${nombre(prog.score)} / ${prog.max}`;
    }
    if (formatif) majEssais(prog.essais || 0, prog.essaisMax !== undefined ? prog.essaisMax : (u.essaisMax || 0), !!prog.valide);
    retour.innerHTML = "";
  }

  boutonVerifier.addEventListener("click", () => verifier().catch((e) => notifier(e.message, "erreur")));
  if (boutonIndice) boutonIndice.addEventListener("click", () => indice().catch((e) => notifier(e.message, "erreur")));
  boutonReinit.addEventListener("click", () => recommencer());

  return {
    noeud,
    apresAffichage: monter,
    quitter() { clearTimeout(sauvegarde); if (tableur && !tableur.detruit) { sauverMaintenant(); tableur.detruire(); } },
  };
}
