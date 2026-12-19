// vues/exercice.js (Le matériel, Logiciels et systèmes) — Entraînement (corrigé dans le navigateur, non noté) et formatif
// (corrigé par le serveur). Même déroulement que le tableur et le HTML/CSS : activités numérotées, « Vérifier », conseils,
// astuce après deux essais ratés, brouillon gardé sur le PC, formatif envoyé par la file d'envoi (rien n'est « validé »
// avant la réponse du classeur).
import { el, chargerJson, chargerScript, nombre, confirmer, notifier, chargerCss } from "../../../../noyau/js/outils.js";
import { session, brouillons } from "../../../../noyau/js/session.js";
import { appeler } from "../../../../noyau/js/api.js";
import { fileEnvoi } from "../../../../noyau/js/file-envoi.js";
import { progression } from "../../../../noyau/js/progression.js";
import { annoncerGains } from "../../../../noyau/js/boosters.js";
import { academie } from "../../../../noyau/js/academie.js";
import { blocActivite } from "../activites.js";

// Le moteur Python (AstroPython) corrige les activités « programme », le simulateur AstroReseau les activités « reseau » :
// chargés avec le moteur des activités.
export const chargerMoteur = () => Promise.all([chargerScript("modules/theorie/js/moteur/theorie-engine.js"), chargerScript("modules/programmation/js/moteur/astro-python.js"), chargerScript("modules/reseau/js/moteur/astro-reseau.js")]);

// Missions chronométrées (rover, drone) : la correction donne le temps de la mission et une médaille
const MEDAILLES = { bronze: { rang: 1, icone: "🥉", nom: "de bronze" }, argent: { rang: 2, icone: "🥈", nom: "d'argent" }, or: { rang: 3, icone: "🥇", nom: "d'or" } };
const enSecondes = (ms) => (ms / 1000).toFixed(1).replace(".", ",") + " s";
function texteMedaille(d, t) {
  const m = MEDAILLES[d.medaille], seuils = t.medailles || {};
  const suite = d.medaille === "or" ? " Le meilleur niveau : bravo, pilote !" : d.medaille === "argent" ? ` Pour l'or : moins de ${enSecondes(seuils.or)}.` : ` Pour l'argent : moins de ${enSecondes(seuils.argent)}.`;
  return `${m.icone} Médaille ${m.nom} : mission accomplie en ${enSecondes(d.temps)}.${suite}`;
}

/** Zone d'activités : un bloc par tâche ; valeurs() → { idTâche: réponse }. */
export function zoneActivites(taches, { base, onChange, points = false } = {}) {
  const blocs = taches.map((t, i) => blocActivite(t, i + 1, { base, onChange, points }));
  return {
    noeud: el("div", { className: "activites" }, ...blocs.map((b) => b.noeud)),
    blocs,
    monter: () => Promise.all(blocs.map((b) => b.monter())),
    valeurs: () => Object.fromEntries(blocs.map((b) => [b.tache.id, b.valeur()])),
    restaurer: (v) => { if (v && typeof v === "object" && !Array.isArray(v)) blocs.forEach((b) => { if (v[b.tache.id] !== undefined && v[b.tache.id] !== null) b.restaurer(v[b.tache.id]); }); },
    verrouiller: (oui) => blocs.forEach((b) => b.verrouiller(oui)),
    effacerRetours: () => blocs.forEach((b) => { b.retour.innerHTML = ""; b.noeud.classList.remove("tache-ok", "tache-faux"); }),
    marquer(details) {
      details.forEach((d) => {
        const b = blocs.find((x) => x.tache.id === d.id);
        if (!b) return;
        b.noeud.classList.toggle("tache-ok", !!d.ok);
        b.noeud.classList.toggle("tache-faux", !d.ok);
        b.retour.replaceChildren(d.ok ? el("p", { className: "retour-ok" }, "✔ Juste !") : el("p", { className: "retour-faux" }, "✘ " + (d.message || "À revoir.")),
          d.ok && d.medaille && MEDAILLES[d.medaille] ? el("p", { className: "retour-medaille medaille-" + d.medaille }, texteMedaille(d, b.tache)) : "",
          d.astuce ? el("p", { className: "astuce" }, "💡 " + d.astuce) : "");
      });
    },
    detruire: () => blocs.forEach((b) => { const s = b.activite; if (s.explorateur) s.explorateur.detruire(); if (s.gestionnaire) s.gestionnaire.detruire(); if (s.detruire) s.detruire(); }),
  };
}

export async function vueExercice(id, ctx, mod) {
  const info = ctx && ctx.etape ? await ctx.etape(id) : null;
  if (ctx && ctx.etape && !info) throw new Error("Exercice introuvable.");
  await Promise.all([chargerCss("modules/theorie/css/theorie.css"), chargerMoteur()]);
  const ex = await chargerJson(`${mod.contenu}${id}.json`);
  const formatif = (info ? info.etape.type : ex.type) === "formatif";
  const u = session.get() || { role: "visiteur" };
  const prog = (u.progression || {})[id] || {};
  const ratesParTache = {};

  const noeud = el("div", { className: "exercice exercice-theorie " + (formatif ? "mode-formatif" : "mode-entrainement"), id: "vueExercice", dataset: { module: mod.id } });
  const retour = el("div", { className: "retour-correction", id: "retourCorrection", "aria-live": "polite" });
  const boutonVerifier = el("button", { className: "bouton principal", type: "button", id: "boutonVerifier" }, formatif ? "Vérifier et enregistrer" : "Vérifier");
  const boutonIndice = formatif ? el("button", { className: "bouton indice", type: "button", id: "boutonIndice" }, prog.indice ? "Revoir l'indice" : "Indice (−0,5 pt)") : null;
  const boutonReinit = el("button", { className: "bouton secondaire", type: "button", id: "boutonRecommencer" }, "Recommencer");
  const zoneIndice = el("div", { className: "indice-texte", id: "zoneIndice", hidden: true });
  const compteurEssais = formatif ? el("p", { className: "petit compteur-essais", id: "compteurEssais" }) : null;

  let sauvegarde = null;
  const zone = zoneActivites(ex.taches, { base: mod.contenu, points: formatif, onChange: () => { clearTimeout(sauvegarde); sauvegarde = setTimeout(sauverMaintenant, 400); } });
  const sauverMaintenant = () => brouillons.ecrire(id, zone.valeurs(), null, null);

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
      el("a", { className: "retour", href: mod.route }, "← Parcours"),
      el("span", { className: "pastille " + (formatif ? "pastille-formatif" : "pastille-entrainement") }, formatif ? "Formatif · compte pour la période" : "Entraînement · droit à l'erreur"),
      el("h1", {}, ex.titre)),
    ex.enonce ? el("section", { className: "carte consigne consigne-theorie", id: "consigne" }, el("div", { id: "texteConsigne", html: ex.enonce })) : null,
    zone.noeud,
    el("section", { className: "carte barre-verifier" }, el("div", { className: "actions" }, boutonVerifier, boutonIndice, boutonReinit), compteurEssais, zoneIndice, retour));

  // Médailles des missions : la meilleure déjà gagnée (classeur) s'affiche dans le bandeau de la mission ; une meilleure
  // médaille est envoyée au serveur, qui rejoue le programme avant de l'inscrire au profil (crédits, cristal pour l'or).
  const medaillesIci = {};
  function majRecords() {
    const connues = (academie.etat() || {}).medailles || {};
    zone.blocs.forEach((b) => {
      const a = b.activite && b.activite.atelier;
      if (!a || !b.tache.medailles) return;
      const serveur = connues[id + "/" + b.tache.id], ici = medaillesIci[b.tache.id];
      a.montrerRecord(serveur && (!ici || MEDAILLES[serveur].rang >= MEDAILLES[ici].rang) ? serveur : ici || "");
    });
  }
  function traiterMedailles(details, reponses) {
    details.forEach((d) => {
      if (!d.ok || !MEDAILLES[d.medaille]) return;
      const connue = ((academie.etat() || {}).medailles || {})[id + "/" + d.id];
      if (!medaillesIci[d.id] || MEDAILLES[d.medaille].rang > MEDAILLES[medaillesIci[d.id]].rang) medaillesIci[d.id] = d.medaille;
      if (u.role !== "eleve" || (connue && MEDAILLES[connue].rang >= MEDAILLES[d.medaille].rang)) return;
      fileEnvoi.envoyer("mission.medaille", { exId: id, tache: d.id, reponse: reponses[d.id] }, { libelle: "médaille:" + id + "/" + d.id })
        .then((r) => (r.statut === "enregistre" ? r.reponse : r.confirmation))
        .then((rep) => { if (rep && rep.medaille) notifier(`${MEDAILLES[rep.medaille].icone} Médaille ${MEDAILLES[rep.medaille].nom} enregistrée dans ton profil !`, "succes"); return academie.charger(true); })
        .then(majRecords).catch(() => {});
    });
    majRecords();
  }

  function bilan(details, opts = {}) {
    retour.innerHTML = "";
    const ok = details.filter((d) => d.ok).length;
    retour.append(el("p", { className: "bilan " + (ok === details.length ? "bilan-ok" : "bilan-ko") },
      ok === details.length ? "✔ Tout est juste, bravo !" : `${ok} activité(s) réussie(s) sur ${details.length}. Regarde les conseils sous chaque activité.`,
      opts.score !== undefined ? ` Score : ${nombre(opts.score)} / ${opts.max}` : ""));
  }

  function afficherFormatif(r) {
    zone.marquer(r.resultats.map((x) => ({ id: x.id, ok: x.ok, message: x.message })));
    bilan(r.resultats, { score: r.score, max: r.max });
    annoncerGains(r.gains);
    if (r.penalite) retour.append(el("p", { className: "petit" }, `Pénalité d'indice : −${nombre(r.penalite)} pt.`));
    if (r.valide) {
      boutonVerifier.disabled = true;
      boutonVerifier.textContent = "Exercice réussi et enregistré ✔";
      zone.verrouiller(true);
      brouillons.effacer(id);
      if (ctx && ctx.rafraichirProgression) ctx.rafraichirProgression().catch(() => {});
      return;
    }
    notifier(`Essai n° ${r.essai} enregistré dans le classeur.`, "succes");
    majEssais(r.essai, r.essaisMax, false);
  }

  async function verifier() {
    const reponses = zone.valeurs();
    brouillons.ecrire(id, reponses, null, null);
    if (!formatif) {
      const res = window.TheorieEngine.gradeAll(ex.taches, reponses, { detail: true });
      const details = res.details.map((d) => {
        const t = ex.taches.find((x) => x.id === d.id);
        ratesParTache[d.id] = (ratesParTache[d.id] || 0) + (d.ok ? 0 : 1);
        return { ...d, astuce: !d.ok && ratesParTache[d.id] >= 2 ? t.astuce : null };
      });
      zone.marquer(details);
      bilan(details);
      traiterMedailles(details, reponses);
      const reussi = res.score === res.max;
      const actuel = progression.lire(id);
      if (u.role !== "eleve") return;
      if (reussi ? actuel.etat === "reussi" : !!actuel.etat) return;
      const r = await fileEnvoi.envoyer("entrainement.valider", { exId: id, reponses }, { libelle: "progression:" + id }).catch((e) => { notifier(e.message, "erreur"); return null; });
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
      const r = await fileEnvoi.envoyer("formatif.soumettre", { exId: id, reponses }, { libelle: `Formatif « ${ex.titre} »` });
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
    if (!(await confirmer("Recommencer ?", "Toutes tes réponses de cet exercice seront effacées.", "Effacer"))) return;
    brouillons.effacer(id);
    clearTimeout(sauvegarde);
    const parent = zone.noeud.parentNode;
    const nouvelle = zoneActivites(ex.taches, { base: mod.contenu, points: formatif, onChange: () => { clearTimeout(sauvegarde); sauvegarde = setTimeout(() => brouillons.ecrire(id, nouvelle.valeurs(), null, null), 400); } });
    zone.detruire();
    parent.replaceChild(nouvelle.noeud, zone.noeud);
    Object.assign(zone, nouvelle);
    await zone.monter();
    retour.innerHTML = "";
    majRecords();
  }

  boutonVerifier.addEventListener("click", () => verifier().catch((e) => notifier(e.message, "erreur")));
  if (boutonIndice) boutonIndice.addEventListener("click", () => indice().catch((e) => notifier(e.message, "erreur")));
  boutonReinit.addEventListener("click", () => recommencer());

  return {
    noeud,
    async apresAffichage() {
      await zone.monter();
      window.__zoneTheorie = zone; // tests navigateur (comme window.__editeurWeb)
      const b = brouillons.lire(id);
      if (b && b.reponses) zone.restaurer(b.reponses);
      if (formatif && prog.valide) { zone.verrouiller(true); boutonVerifier.disabled = true; boutonVerifier.textContent = `Déjà réussi : ${nombre(prog.score)} / ${prog.max}`; }
      if (formatif) majEssais(prog.essais || 0, prog.essaisMax !== undefined ? prog.essaisMax : (u.essaisMax || 0), !!prog.valide);
      if (ex.taches.some((t) => t.medailles)) { majRecords(); academie.charger().then(majRecords).catch(() => {}); }
    },
    quitter() { clearTimeout(sauvegarde); sauverMaintenant(); zone.detruire(); },
  };
}
