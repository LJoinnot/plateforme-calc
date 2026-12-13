// vues/sommatif.js — Épreuve : ouverte par l'enseignant, aucune note ni correction affichée à l'élève
import { el, confirmer, notifier, chargerCss } from "../../../../noyau/js/outils.js";
import { session, brouillons, garde } from "../../../../noyau/js/session.js";
import { cleEpreuve, signer, envoiSigne } from "../../../../noyau/js/cle-epreuve.js";
import { appeler } from "../../../../noyau/js/api.js";
import { fileEnvoi } from "../../../../noyau/js/file-envoi.js";
import { Tableur } from "../tableur.js";

// Surface de travail de l'épreuve : le tableur, ou l'éditeur de code du module HTML et CSS (epreuve.moteur === "web").
// Interface commune : monter(), instantane() → { reponses, miseEnForme }, restaurer(), verrouiller(), detruire(), journal, detruit.
async function surfaceWeb(hote, epreuve, surChangement) {
  const { EditeurWeb } = await import("../../../html-css/js/editeur.js");
  const journal = { collages: 0 };
  hote.addEventListener("paste", () => { journal.collages++; }, true);
  const s = { journal, detruit: false, editeur: null };
  s.monter = async () => { s.editeur = window.__editeurWeb = await EditeurWeb.creer(hote, { projet: epreuve.projet, medias: epreuve.medias || {}, arborescence: !!epreuve.arborescence, onChange: () => surChangement() }); };
  s.instantane = () => ({ reponses: s.editeur.valeurs().projet, miseEnForme: null });
  s.restaurer = (rep) => { if (rep && typeof rep === "object" && !Array.isArray(rep) && Object.keys(rep).length) s.editeur.remplacerTout(rep); };
  s.appliquerMiseEnForme = () => {};
  s.verrouiller = (oui) => { if (s.editeur) s.editeur.verrouiller(oui); };
  s.detruire = () => { s.detruit = true; if (s.editeur) s.editeur.detruire(); };
  return s;
}

// Le matériel, Logiciels et systèmes (epreuve.moteur === "theorie") : activités (QCM, classer, explorateur simulé…).
// L'ordre des activités change d'un élève à l'autre (deux voisins ne voient pas la même question au même endroit).
async function surfaceTheorie(hote, epreuve, surChangement, graine) {
  const [{ zoneActivites, chargerMoteur }, { melanger }] = await Promise.all([import("../../../theorie/js/vues/exercice.js"), import("../../../theorie/js/activites.js")]);
  await Promise.all([chargerCss("modules/theorie/css/theorie.css"), chargerMoteur()]);
  const journal = { collages: 0 };
  hote.addEventListener("paste", () => { journal.collages++; }, true);
  const s = { journal, detruit: false, zone: null };
  s.monter = async () => {
    s.zone = zoneActivites(melanger(epreuve.taches, graine), { base: epreuve.base || "", onChange: () => surChangement(), points: true });
    window.__zoneTheorie = s.zone; // tests navigateur
    hote.append(s.zone.noeud);
    await s.zone.monter();
  };
  s.instantane = () => ({ reponses: s.zone.valeurs(), miseEnForme: null });
  s.restaurer = (rep) => { if (s.zone) s.zone.restaurer(rep); };
  s.appliquerMiseEnForme = () => {};
  s.verrouiller = (oui) => { if (s.zone) s.zone.verrouiller(oui); };
  s.detruire = () => { s.detruit = true; if (s.zone) s.zone.detruire(); };
  return s;
}

const heure = (iso) => new Date(iso).toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" });

export async function vueSommatif(ctx) {
  const u = session.get();
  const noeud = el("div", { className: "sommatif", id: "vueSommatif" });
  let tableur = null, minuterie = null, epreuve = null, cle = null, rendu = false, minuterieServeur = null, modifie = false, chrono = null, envoiEnCours = false, sauverSiCache = null;
  const journal = { sortiesOnglet: 0, collages: 0 };
  // Sortie d'onglet : comptée, puis envoyée à la sauvegarde suivante (le professeur la voit en direct).
  const surVisibilite = () => { if (document.hidden && epreuve && !rendu) { journal.sortiesOnglet++; modifie = true; } };

  async function attente() {
    noeud.innerHTML = "";
    if (fileEnvoi.etat().libelles.some((l) => l.startsWith("Copie «"))) {
      noeud.append(el("div", { className: "carte centre attente-envoi", id: "sommatifEnFile" }, el("h1", {}, "⏳ Copie en attente d'envoi"),
        el("p", {}, "Ta copie est gardée sur cet ordinateur et part automatiquement dès que le classeur répond. Ne te déconnecte pas et préviens ton professeur."),
        el("button", { className: "bouton secondaire", type: "button", onclick: () => fileEnvoi.relancer().then(() => attente()) }, "Réessayer maintenant")));
      return;
    }
    const etat = await appeler("sommatif.etat", {});
    if (etat.dejaRendu) {
      noeud.append(el("div", { className: "carte centre", id: "sommatifDejaRendu" }, el("h1", {}, "Copie reçue ✔"),
        el("p", {}, "Tu as déjà rendu cette épreuve. Les résultats seront visibles dans « Mes résultats » quand ton professeur les publiera."),
        el("a", { className: "bouton secondaire", href: "#/resultats" }, "Mes résultats")));
      return;
    }
    if (!etat.ouvert && u.role !== "prof") {
      noeud.append(el("div", { className: "carte centre", id: "sommatifFerme" }, el("h1", {}, "🔒 Évaluation pas encore ouverte"),
        el("p", {}, "Attends le signal de ton professeur. Cette page vérifie toute seule toutes les 15 secondes."),
        (etat.preparation || []).length ? el("div", { className: "preparation", id: "sommatifPreparation" },
          el("p", {}, el("strong", {}, "Pour te préparer :"), " cette épreuve reprend ce que tu as travaillé dans ces formatifs."),
          el("ul", { className: "liste-preparation" }, ...etat.preparation.map((f) => el("li", { className: f.valide ? "fait" : "" },
            el("a", { href: `#/exercice/${f.id}` }, f.titre), " ", el("span", {}, f.valide ? "✔ réussi" : "à terminer"))))) : null,
        el("button", { className: "bouton secondaire", type: "button", onclick: () => attente().catch((e) => notifier(e.message, "erreur")) }, "Vérifier maintenant")));
      minuterie = setTimeout(() => attente().catch(() => {}), 15000);
      return;
    }
    const codeEpreuve = el("input", { type: "text", id: "sommatifCodeEpreuve", className: "champ champ-code-epreuve", placeholder: "Code au tableau", autocomplete: "off", spellcheck: false, maxLength: 4, autocapitalize: "characters", "aria-label": "Code d'épreuve affiché au tableau" });
    const go = el("button", { className: "bouton principal", type: "button", id: "boutonCommencer" }, "Commencer l'épreuve");
    noeud.append(el("div", { className: "carte centre", id: "sommatifOuvert" }, el("h1", {}, "🎯 " + (etat.titre || "Évaluation sommative")),
      el("ul", { className: "regles" },
        el("li", {}, "Tu ne verras ni ta note ni la correction à la fin : ton professeur les publiera plus tard."),
        el("li", {}, "Ton travail est sauvegardé au fur et à mesure sur cet ordinateur et dans le classeur du professeur : en cas de coupure, reconnecte-toi, même sur un autre PC."),
        el("li", {}, "Reste sur cette page : les sorties d'onglet et les collages sont signalés au professeur.")),
      etat.fin ? el("p", { className: "heure-limite", id: "sommatifHeureLimite" }, "⏱ Heure limite : ", el("strong", {}, heure(etat.fin)), ". À cette heure, ta copie part automatiquement, même si tu n'as pas fini.") : null,
      etat.codeEpreuveRequis ? el("label", { className: "etiquette-code-epreuve", htmlFor: "sommatifCodeEpreuve" }, "Code d'épreuve affiché au tableau (il change toutes les 3 minutes)") : null,
      etat.codeEpreuveRequis ? codeEpreuve : null, go,
      u.role === "prof" ? el("p", { className: "message-info" }, "Mode test enseignant : l'épreuve s'ouvre même fermée et la copie n'est pas enregistrée.") : null));
    go.addEventListener("click", () => commencer(codeEpreuve.value, etat.exId).catch((e) => notifier(e.message, "erreur")));
    codeEpreuve.addEventListener("keydown", (ev) => { if (ev.key === "Enter") go.click(); });
  }

  async function commencer(codeEpreuve, exId) {
    // Clé de ce PC (créée au début de l'épreuve) : prouve au serveur que la reprise et la copie viennent d'ici.
    cle = u.role === "eleve" ? await cleEpreuve(u.idLocal, exId) : null;
    const preuve = cle ? { kid: cle.kid, cle: { x: cle.x, y: cle.y }, sig: await signer(cle, "ouvrir|" + exId + "|" + cle.kid + "|" + u.jeton) } : {};
    epreuve = await appeler("sommatif.ouvrir", { codeEpreuve: String(codeEpreuve || "").trim(), ...preuve });
    garde.epreuve = u.role === "eleve";
    const web = epreuve.moteur === "web";
    const theorie = epreuve.moteur === "theorie";
    const cellules = web || theorie ? [] : epreuve.taches.filter((t) => t.cell && t.type !== "format" && t.type !== "recopie").map((t) => t.cell);
    const aMiseEnForme = epreuve.taches.some((t) => t.type === "format");
    const cleBrouillon = "sommatif-" + epreuve.exId;
    noeud.innerHTML = "";
    const hote = el("div", { className: web ? "exercice-editeur" : theorie ? "exercice-theorie" : "exercice-tableur", id: "sommatifTableur" });
    const liste = el("ol", { className: "liste-taches" });
    if (theorie) liste.append(el("li", {}, `${epreuve.taches.length} activités, à faire dans l'ordre que tu veux `, el("small", {}, `(${epreuve.taches.reduce((x, t) => x + (t.points || 1), 0)} pts)`)));
    else if (web) epreuve.taches.forEach((t) => liste.append(el("li", {}, `${t.consigne} `, el("small", {}, `(${t.points} pt${t.points > 1 ? "s" : ""})`))));
    else epreuve.taches.forEach((t) => liste.append(el("li", {}, el("code", {}, t.cell || t.plage), " ", t.type === "format" ? el("span", { className: "etiquette-format" }, "Mise en forme") : t.type === "recopie" ? el("span", { className: "etiquette-format" }, "Recopie") : null, ` ${t.consigne} `, el("small", {}, `(${t.points} pt${t.points > 1 ? "s" : ""})`))));
    const rendre = el("button", { className: "bouton principal", type: "button", id: "boutonRendre" }, "Rendre ma copie");
    const etatSauvegarde = el("p", { className: "petit etat-sauvegarde", id: "etatSauvegarde", "aria-live": "polite" }, "");
    const compteur = el("div", { className: "compte-a-rebours", id: "compteARebours", role: "timer", "aria-live": "off" }, "");
    noeud.append(el("div", { className: "exercice-entete" }, el("span", { className: "pastille pastille-sommatif" }, "Évaluation sommative"), el("h1", {}, epreuve.titre), epreuve.fin ? compteur : null),
      theorie
        ? el("div", { className: "sommatif-theorie" },
          el("section", { className: "carte consigne consigne-theorie" }, el("h2", {}, "Consigne"), el("div", { html: epreuve.consigne || "" }), liste),
          hote,
          el("section", { className: "carte barre-verifier" }, el("div", { className: "actions" }, rendre), etatSauvegarde))
        : el("div", { className: web ? "exercice-web-corps" : "exercice-corps" },
          el("aside", { className: "carte consigne" + (web ? " consigne-web" : "") }, el("h2", {}, "Consigne"), web ? el("div", { html: epreuve.consigne || "" }) : el("p", {}, epreuve.consigne), el("h3", {}, "À réaliser"), liste, el("div", { className: "actions" }, rendre), etatSauvegarde),
          hote));
    const instantane = () => web || theorie ? tableur.instantane() : ({ reponses: tableur.lireReponses(cellules), miseEnForme: aMiseEnForme ? tableur.lireMiseEnForme() : null });
    const surChangement = () => { if (tableur && !tableur.detruit) { const i = instantane(); brouillons.ecrire(cleBrouillon, i.reponses, i.miseEnForme); modifie = true; } };
    if (web) { await chargerCss("modules/html-css/css/web.css"); tableur = await surfaceWeb(hote, epreuve, surChangement); }
    else if (theorie) tableur = await surfaceTheorie(hote, epreuve, surChangement, (u.idLocal || "prof") + "|" + epreuve.exId);
    else tableur = new Tableur(hote, { titre: epreuve.titre, grille: epreuve.grille, origine: epreuve.origine, cibles: cellules, miseEnForme: epreuve.mise_en_forme, largeurs: epreuve.largeurs, outilsMiseEnForme: aMiseEnForme, surChangement });
    await tableur.monter();
    // Reprise : on garde la version la plus récente entre ce PC et le classeur
    const local = brouillons.lire(cleBrouillon);
    const serveur = epreuve.brouillon;
    const tServeur = serveur && serveur.le ? new Date(serveur.le).getTime() : 0;
    // Page rechargée : les compteurs repartent de ceux déjà connus du classeur.
    if (serveur && serveur.journal) { journal.sortiesOnglet = Math.max(journal.sortiesOnglet, serveur.journal.sortiesOnglet || 0); journal.collages = Math.max(journal.collages, serveur.journal.collages || 0); }
    const choisi = local && local.le >= tServeur ? local : serveur;
    if (choisi) {
      tableur.restaurer(choisi.reponses);
      if (choisi.miseEnForme && Object.keys(choisi.miseEnForme).length) tableur.appliquerMiseEnForme(choisi.miseEnForme);
      if (choisi === serveur) notifier("Ton travail a été repris depuis la dernière sauvegarde.", "info");
    }
    // Toutes les 30 secondes : sauvegarde dans le classeur si quelque chose a changé, sinon un simple signe de vie
    // (très léger). Chaque réponse donne l'heure limite actuelle : « +5 min » ou une fermeture arrivent ainsi ici.
    let dernierEnvoi = Date.now();
    const sauverServeur = async () => {
      if (!tableur || tableur.detruit || rendu || envoiEnCours) return;
      const complet = modifie || Date.now() - dernierEnvoi >= 115000;
      if (complet) { modifie = false; dernierEnvoi = Date.now(); }
      try {
        if (tableur.journal) journal.collages = Math.max(journal.collages, tableur.journal.collages || 0);
        const corps = complet ? await envoiSigne(cle, "sauver", epreuve.exId, { ...instantane(), journal }) : { ping: true, kid: cle ? cle.kid : undefined };
        const r = await appeler("sommatif.sauver", { exId: epreuve.exId, ...corps }, { essais: 1 });
        if (r.enregistre) etatSauvegarde.textContent = "Sauvegardé dans le classeur à " + new Date().toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" });
        else if (r.delaiDepasse) { modifie = true; etatSauvegarde.textContent = "Heure limite atteinte : ta copie part maintenant."; }
        recalerHeure(r);
      } catch (e) {
        if (complet) modifie = true;
        etatSauvegarde.textContent = "⚠ Sauvegarde dans le classeur impossible pour l'instant (ton travail reste sur ce PC).";
      }
    };
    minuterieServeur = setInterval(sauverServeur, 30000);
    document.addEventListener("visibilitychange", surVisibilite);
    // Page cachée (onglet changé, PC mis en veille, fenêtre fermée) : sauvegarde immédiate si quelque chose a changé.
    sauverSiCache = () => { if (document.hidden && modifie) sauverServeur(); };
    document.addEventListener("visibilitychange", sauverSiCache);

    const afficherRecu = (message, auto) => {
      rendu = true;
      garde.epreuve = false;
      clearInterval(minuterieServeur);
      clearInterval(chrono);
      brouillons.effacer(cleBrouillon);
      if (tableur) { tableur.detruire(); tableur = null; }
      noeud.innerHTML = "";
      noeud.append(el("div", { className: "carte centre", id: "sommatifConfirmation" }, el("h1", {}, "Copie envoyée ✔"), auto ? el("p", {}, "L'heure limite était atteinte : ta copie est partie automatiquement.") : null, el("p", {}, message), el("a", { className: "bouton secondaire", href: "#/accueil" }, "Retour à l'accueil")));
    };

    // Envoi de la copie : par l'élève (après confirmation) ou automatiquement à l'heure limite.
    async function envoyerCopie(auto) {
      if (envoiEnCours || rendu) return;
      envoiEnCours = true;
      const i = instantane();
      rendre.disabled = true; rendre.textContent = auto ? "Temps écoulé : envoi…" : "Envoi…";
      tableur.verrouiller(true);
      try {
        journal.collages = Math.max(journal.collages, tableur.journal.collages || 0);
        const signe = await envoiSigne(cle, "rendre", epreuve.exId, { ...i, journal, auto: !!auto });
        const r = await fileEnvoi.envoyer("sommatif.rendre", { exId: epreuve.exId, ...signe }, { libelle: `Copie « ${epreuve.titre} »` });
        if (r.statut === "enregistre") { afficherRecu(r.reponse.message, auto); return; }
        // Pas de confirmation du classeur : la copie attend sur ce PC et part dès que possible.
        rendre.textContent = "Copie en attente d'envoi…";
        noeud.querySelector(".consigne").prepend(el("div", { className: "attente-envoi", id: "attenteCopie" },
          el("strong", {}, "⏳ Copie en attente d'envoi"),
          el("p", {}, "Le classeur du professeur n'a pas encore confirmé la réception. Ta copie est gardée sur cet ordinateur et sera envoyée automatiquement dès que la connexion revient."),
          el("p", {}, el("strong", {}, "Ne ferme pas cette page"), " et préviens ton professeur.")));
        r.confirmation.then((rep) => afficherRecu(rep.message, auto)).catch((e) => {
          notifier(e.message, "erreur");
          envoiEnCours = false;
          if (!auto && tableur) tableur.verrouiller(false);
          rendre.disabled = false; rendre.textContent = "Réessayer l'envoi";
        });
      } catch (e) {
        envoiEnCours = false;
        if (!auto && tableur) tableur.verrouiller(false);
        rendre.disabled = false; rendre.textContent = "Réessayer l'envoi";
        notifier(e.message + " Ton travail reste sauvegardé.", "erreur");
      }
    }

    rendre.addEventListener("click", async () => {
      const i = instantane();
      const vides = cellules.filter((c) => !i.reponses[c]).length;
      const ok = await confirmer("Rendre ta copie ?", (vides ? `Attention : ${vides} cellule(s) encore vide(s). ` : "") + "Après l'envoi, tu ne pourras plus modifier ton travail.", "Rendre ma copie");
      if (ok) envoyerCopie(false);
    });

    // Compte à rebours calé sur l'horloge du serveur (l'heure du PC peut être fausse), recalé à chaque sauvegarde.
    let finLocale = null, finServeur = epreuve.fin;
    let prevenu = {}, termine = false;
    function recalerHeure(r) {
      // Mode test enseignant : l'épreuve peut être fermée, rien n'est envoyé automatiquement.
      if (u.role === "prof" || !r || rendu || envoiEnCours || termine || !r.fin || !r.maintenant) return;
      const nouvelle = new Date(r.fin).getTime() - (new Date(r.maintenant).getTime() - Date.now());
      finLocale = nouvelle;
      if (r.fin !== finServeur) {
        const plusTard = new Date(r.fin) > new Date(finServeur);
        finServeur = r.fin;
        epreuve.fin = r.fin;
        if (plusTard) { prevenu = {}; notifier("Ton professeur a repoussé l'heure limite : fin à " + heure(r.fin) + ".", "info"); }
      }
      // Épreuve fermée par le professeur ou heure limite déjà passée : la copie part tout de suite.
      if (r.ouvert === false || r.delaiDepasse || nouvelle <= Date.now()) {
        termine = true;
        clearInterval(chrono);
        compteur.textContent = "⏱ Épreuve terminée";
        notifier("L'épreuve est terminée : ta copie est envoyée automatiquement.", "info");
        if (tableur) tableur.verrouiller(true);
        rendre.disabled = true; rendre.textContent = "Temps écoulé : envoi…";
        setTimeout(() => envoyerCopie(true), Math.floor(Math.random() * 5000));
      }
    }
    function demarrerChrono() {
      const tic = () => {
        if (rendu) { clearInterval(chrono); return; }
        const reste = Math.max(0, Math.round((finLocale - Date.now()) / 1000));
        const m = Math.floor(reste / 60), sec = reste % 60;
        compteur.textContent = `⏱ ${m} min ${String(sec).padStart(2, "0")} s · fin à ${heure(epreuve.fin)}`;
        compteur.classList.toggle("urgent", reste <= 300);
        if (reste <= 300 && reste > 60 && !prevenu[5]) { prevenu[5] = true; notifier("Plus que 5 minutes : ta copie partira automatiquement à " + heure(epreuve.fin) + ".", "info"); }
        if (reste <= 60 && reste > 0 && !prevenu[1]) { prevenu[1] = true; notifier("Plus qu'une minute !", "info"); }
        if (reste === 0 && !termine) {
          termine = true;
          clearInterval(chrono);
          notifier("Temps écoulé : ta copie est envoyée automatiquement.", "info");
          // La grille est figée tout de suite ; l'envoi part dans les 15 s pour ne pas saturer le classeur
          // quand toute la classe rend à la même seconde (le serveur l'accepte à l'heure limite).
          if (tableur) tableur.verrouiller(true);
          rendre.disabled = true; rendre.textContent = "Temps écoulé : envoi…";
          setTimeout(() => envoyerCopie(true), Math.floor(Math.random() * 15000));
        }
      };
      tic();
      chrono = setInterval(tic, 1000);
    }
    if (epreuve.fin) {
      finLocale = new Date(epreuve.fin).getTime() - (new Date(epreuve.maintenant).getTime() - Date.now());
      demarrerChrono();
    }
  }

  return {
    noeud,
    apresAffichage: () => attente(),
    async quitter() {
      if (epreuve && !rendu && tableur) {
        const ok = await confirmer("Quitter l'épreuve ?", "Ta copie n'est pas encore rendue. Ton travail reste sauvegardé sur cet ordinateur.", "Quitter");
        if (!ok) { history.replaceState(null, "", "#/sommatif"); return false; }
      }
      garde.epreuve = false;
      clearTimeout(minuterie);
      clearInterval(minuterieServeur);
      clearInterval(chrono);
      document.removeEventListener("visibilitychange", surVisibilite);
      if (sauverSiCache) document.removeEventListener("visibilitychange", sauverSiCache);
      if (tableur) tableur.detruire();
    },
  };
}
