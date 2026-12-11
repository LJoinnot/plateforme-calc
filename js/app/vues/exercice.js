// vues/exercice.js — Entraînement (corrigé dans le navigateur, non noté) et formatif (corrigé par le serveur)
import { el, chargerJson, nombre, confirmer, notifier } from "../outils.js";
import { session, brouillons, progresLocal } from "../session.js";
import { appeler } from "../api.js";
import { Tableur } from "../tableur.js";

const E = window.CalcEngine;

export async function vueExercice(id, ctx) {
  const info = await ctx.etape(id);
  if (!info) throw new Error("Exercice introuvable.");
  const ex = await chargerJson(`content/calc/${id}.json`);
  const formatif = info.etape.type === "formatif";
  const u = session.get();
  const prog = (u.progression || {})[id] || {};
  const cellules = ex.taches.map((t) => t.cell);
  const essaisLocaux = {};

  const noeud = el("div", { className: "exercice " + (formatif ? "mode-formatif" : "mode-entrainement"), id: "vueExercice" });
  const hote = el("div", { className: "exercice-tableur", id: "exerciceTableur" });
  const retour = el("div", { className: "retour-correction", id: "retourCorrection", "aria-live": "polite" });
  const boutonVerifier = el("button", { className: "bouton principal", type: "button", id: "boutonVerifier" }, formatif ? "Vérifier et enregistrer" : "Vérifier");
  const boutonIndice = formatif ? el("button", { className: "bouton indice", type: "button", id: "boutonIndice" }, prog.indice ? "Revoir l'indice" : "Indice (−0,5 pt)") : null;
  const boutonReinit = el("button", { className: "bouton secondaire", type: "button", id: "boutonRecommencer" }, "Recommencer");
  const zoneIndice = el("div", { className: "indice-texte", id: "zoneIndice", hidden: true });

  const listeTaches = el("ol", { className: "liste-taches", id: "listeTaches" });
  ex.taches.forEach((t) => listeTaches.append(el("li", { dataset: { cell: t.cell } }, el("code", {}, t.cell), " ", t.consigne || "Recopie de la formule.")));

  noeud.append(
    el("div", { className: "exercice-entete" },
      el("a", { className: "retour", href: "#/accueil" }, "← Parcours"),
      el("span", { className: "pastille " + (formatif ? "pastille-formatif" : "pastille-entrainement") }, formatif ? "Formatif · compte pour la période" : "Entraînement · droit à l'erreur"),
      el("h1", {}, ex.titre)),
    el("div", { className: "exercice-corps" },
      el("aside", { className: "carte consigne", id: "consigne" },
        el("h2", {}, "Consigne"), el("div", { html: ex.consigne }),
        el("h3", {}, "Cellules à compléter"), listeTaches,
        el("div", { className: "actions" }, boutonVerifier, boutonIndice, boutonReinit),
        zoneIndice, retour),
      hote),
  );

  let tableur = null;
  let sauvegarde = null;
  const sauver = () => { clearTimeout(sauvegarde); sauvegarde = setTimeout(() => tableur && !tableur.detruit && brouillons.ecrire(id, tableur.lireReponses(cellules)), 400); };

  function afficherResultats(resultats, opts = {}) {
    retour.innerHTML = "";
    const ok = resultats.filter((r) => r.ok).length;
    retour.append(el("p", { className: "bilan " + (ok === resultats.length ? "bilan-ok" : "bilan-ko") },
      ok === resultats.length ? "✔ Tout est juste, bravo !" : `${ok} cellule(s) juste(s) sur ${resultats.length}.`,
      opts.score !== undefined ? ` Score : ${nombre(opts.score)} / ${opts.max}` : ""));
    resultats.forEach((r) => {
      tableur.marquer(r.cell, r.ok ? "ok" : "faux");
      const li = listeTaches.querySelector(`[data-cell="${r.cell}"]`);
      if (li) li.className = r.ok ? "tache-ok" : "tache-faux";
      if (r.ok) return;
      const bloc = el("div", { className: "conseil", dataset: { cell: r.cell } }, el("strong", {}, `${r.cell} `), el("span", {}, `affiche « ${r.valeur ?? ""} »`));
      (r.conseils || []).forEach((c) => bloc.append(el("p", {}, c)));
      if (r.astuce) bloc.append(el("p", { className: "astuce" }, "💡 " + r.astuce));
      retour.append(bloc);
    });
  }

  async function verifier() {
    const reponses = tableur.lireReponses(cellules);
    brouillons.ecrire(id, reponses);
    if (!formatif) {
      const grille = E.gridFromRows(ex.grille, ex.origine || "A1");
      const res = E.gradeTasks(ex.taches, reponses, grille, { variants: 3 });
      const resultats = res.results.map((r) => {
        const t = ex.taches.find((x) => x.cell === r.cell);
        essaisLocaux[r.cell] = (essaisLocaux[r.cell] || 0) + (r.ok ? 0 : 1);
        // L'astuce n'apparaît qu'après deux essais ratés sur la même cellule
        return { ...r, valeur: r.value, astuce: !r.ok && essaisLocaux[r.cell] >= 2 ? t.astuce : null };
      });
      afficherResultats(resultats);
      if (res.total === res.max) { progresLocal.ecrire(id, "reussi"); notifier("Entraînement réussi !", "succes"); }
      return;
    }
    boutonVerifier.disabled = true; boutonVerifier.textContent = "Correction en cours…";
    try {
      const r = await appeler("formatif.soumettre", { code: u.code, exId: id, reponses });
      afficherResultats(r.resultats, { score: r.score, max: r.max });
      if (r.penalite) retour.append(el("p", { className: "petit" }, `Pénalité d'indice : −${nombre(r.penalite)} pt.`));
      if (r.valide) {
        boutonVerifier.textContent = "Exercice réussi et enregistré ✔";
        tableur.verrouiller(true);
        brouillons.effacer(id);
        ctx.rafraichirProgression().catch(() => {});
        return;
      }
      notifier(`Essai n° ${r.essai} enregistré.`, "info");
    } finally {
      if (boutonVerifier.textContent.startsWith("Correction")) { boutonVerifier.disabled = false; boutonVerifier.textContent = "Vérifier et enregistrer"; }
    }
  }

  async function indice() {
    if (!prog.indice) {
      const ok = await confirmer("Débloquer l'indice ?", "Ton score maximum pour cet exercice baissera de 0,5 point.", "Débloquer (−0,5 pt)");
      if (!ok) return;
    }
    const r = await appeler("formatif.indice", { code: u.code, exId: id });
    prog.indice = true;
    zoneIndice.hidden = false; zoneIndice.textContent = "💡 " + r.indice;
    boutonIndice.textContent = "Indice débloqué";
    ctx.rafraichirProgression().catch(() => {});
  }

  async function recommencer() {
    if (!(await confirmer("Recommencer ?", "Tes formules seront effacées de la feuille.", "Effacer"))) return;
    brouillons.effacer(id);
    tableur.detruire();
    await monter();
  }

  async function monter() {
    tableur = new Tableur(hote, { titre: ex.titre, grille: ex.grille, origine: ex.origine, largeurs: ex.largeurs, cibles: cellules, miseEnForme: ex.mise_en_forme, surChangement: sauver });
    await tableur.monter();
    const b = brouillons.lire(id);
    if (b) tableur.restaurer(b);
    if (formatif && prog.valide) {
      tableur.verrouiller(true);
      boutonVerifier.disabled = true;
      boutonVerifier.textContent = `Déjà réussi : ${nombre(prog.score)} / ${prog.max}`;
    }
    retour.innerHTML = "";
  }

  boutonVerifier.addEventListener("click", () => verifier().catch((e) => notifier(e.message, "erreur")));
  if (boutonIndice) boutonIndice.addEventListener("click", () => indice().catch((e) => notifier(e.message, "erreur")));
  boutonReinit.addEventListener("click", () => recommencer());

  return {
    noeud,
    apresAffichage: monter,
    quitter() { clearTimeout(sauvegarde); if (tableur && !tableur.detruit) { brouillons.ecrire(id, tableur.lireReponses(cellules)); tableur.detruire(); } },
  };
}
