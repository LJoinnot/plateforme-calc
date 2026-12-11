// vues/sommatif.js — Épreuve : ouverte par l'enseignant, aucune note ni correction affichée à l'élève
import { el, confirmer, notifier } from "../outils.js";
import { session, brouillons } from "../session.js";
import { appeler } from "../api.js";
import { fileEnvoi } from "../file-envoi.js";
import { Tableur } from "../tableur.js";

export async function vueSommatif(ctx) {
  const u = session.get();
  const noeud = el("div", { className: "sommatif", id: "vueSommatif" });
  let tableur = null, minuterie = null, epreuve = null, rendu = false, minuterieServeur = null, modifie = false;
  const journal = { sortiesOnglet: 0, collages: 0 };
  const surVisibilite = () => { if (document.hidden && epreuve && !rendu) journal.sortiesOnglet++; };

  async function attente() {
    noeud.innerHTML = "";
    if (fileEnvoi.etat().libelles.some((l) => l.startsWith("Copie «"))) {
      noeud.append(el("div", { className: "carte centre attente-envoi", id: "sommatifEnFile" }, el("h1", {}, "⏳ Copie en attente d'envoi"),
        el("p", {}, "Ta copie est gardée sur cet ordinateur et part automatiquement dès que le classeur répond. Ne te déconnecte pas et préviens ton professeur."),
        el("button", { className: "bouton secondaire", type: "button", onclick: () => fileEnvoi.relancer().then(() => attente()) }, "Réessayer maintenant")));
      return;
    }
    const etat = await appeler("sommatif.etat", { code: u.code });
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
    const mdp = el("input", { type: "password", id: "sommatifMotDePasse", className: "champ", placeholder: "Mot de passe donné en classe", autocomplete: "off" });
    const go = el("button", { className: "bouton principal", type: "button", id: "boutonCommencer" }, "Commencer l'épreuve");
    noeud.append(el("div", { className: "carte centre", id: "sommatifOuvert" }, el("h1", {}, "🎯 " + (etat.titre || "Évaluation sommative")),
      el("ul", { className: "regles" },
        el("li", {}, "Tu ne verras ni ta note ni la correction à la fin : ton professeur les publiera plus tard."),
        el("li", {}, "Ton travail est sauvegardé au fur et à mesure sur cet ordinateur et dans le classeur du professeur : en cas de coupure, reconnecte-toi, même sur un autre PC."),
        el("li", {}, "Reste sur cette page : les sorties d'onglet et les collages sont signalés au professeur.")),
      etat.motDePasseRequis ? mdp : null, go,
      u.role === "prof" ? el("p", { className: "message-info" }, "Mode test enseignant : l'épreuve s'ouvre même fermée et la copie n'est pas enregistrée.") : null));
    go.addEventListener("click", () => commencer(mdp.value).catch((e) => notifier(e.message, "erreur")));
  }

  async function commencer(motDePasse) {
    epreuve = await appeler("sommatif.ouvrir", { code: u.code, motDePasse });
    const cellules = epreuve.taches.filter((t) => t.type !== "format").map((t) => t.cell);
    const aMiseEnForme = epreuve.taches.some((t) => t.type === "format");
    const cleBrouillon = "sommatif-" + epreuve.exId;
    noeud.innerHTML = "";
    const hote = el("div", { className: "exercice-tableur", id: "sommatifTableur" });
    const liste = el("ol", { className: "liste-taches" });
    epreuve.taches.forEach((t) => liste.append(el("li", {}, el("code", {}, t.cell || t.plage), " ", t.type === "format" ? el("span", { className: "etiquette-format" }, "Mise en forme") : null, ` ${t.consigne} `, el("small", {}, `(${t.points} pt${t.points > 1 ? "s" : ""})`))));
    const rendre = el("button", { className: "bouton principal", type: "button", id: "boutonRendre" }, "Rendre ma copie");
    const etatSauvegarde = el("p", { className: "petit etat-sauvegarde", id: "etatSauvegarde", "aria-live": "polite" }, "");
    noeud.append(el("div", { className: "exercice-entete" }, el("span", { className: "pastille pastille-sommatif" }, "Évaluation sommative"), el("h1", {}, epreuve.titre)),
      el("div", { className: "exercice-corps" },
        el("aside", { className: "carte consigne" }, el("h2", {}, "Consigne"), el("p", {}, epreuve.consigne), el("h3", {}, "À réaliser"), liste, el("div", { className: "actions" }, rendre), etatSauvegarde),
        hote));
    const instantane = () => ({ reponses: tableur.lireReponses(cellules), miseEnForme: aMiseEnForme ? tableur.lireMiseEnForme() : null });
    tableur = new Tableur(hote, { titre: epreuve.titre, grille: epreuve.grille, origine: epreuve.origine, cibles: cellules, miseEnForme: epreuve.mise_en_forme, largeurs: epreuve.largeurs, outilsMiseEnForme: aMiseEnForme,
      surChangement: () => { if (tableur && !tableur.detruit) { const i = instantane(); brouillons.ecrire(cleBrouillon, i.reponses, i.miseEnForme); modifie = true; } } });
    await tableur.monter();
    // Reprise : on garde la version la plus récente entre ce PC et le classeur
    const local = brouillons.lire(cleBrouillon);
    const serveur = epreuve.brouillon;
    const tServeur = serveur && serveur.le ? new Date(serveur.le).getTime() : 0;
    const choisi = local && local.le >= tServeur ? local : serveur;
    if (choisi) {
      tableur.restaurer(choisi.reponses);
      if (choisi.miseEnForme && Object.keys(choisi.miseEnForme).length) tableur.appliquerMiseEnForme(choisi.miseEnForme);
      if (choisi === serveur) notifier("Ton travail a été repris depuis la dernière sauvegarde.", "info");
    }
    // Sauvegarde dans le classeur toutes les 30 secondes si quelque chose a changé
    const sauverServeur = async () => {
      if (!tableur || tableur.detruit || rendu || !modifie) return;
      modifie = false;
      try {
        const i = instantane();
        await appeler("sommatif.sauver", { code: u.code, exId: epreuve.exId, ...i }, { essais: 1 });
        etatSauvegarde.textContent = "Sauvegardé dans le classeur à " + new Date().toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" });
      } catch (e) {
        modifie = true;
        etatSauvegarde.textContent = "⚠ Sauvegarde dans le classeur impossible pour l'instant (ton travail reste sur ce PC).";
      }
    };
    minuterieServeur = setInterval(sauverServeur, 30000);
    document.addEventListener("visibilitychange", surVisibilite);

    const afficherRecu = (message) => {
      rendu = true;
      clearInterval(minuterieServeur);
      brouillons.effacer(cleBrouillon);
      if (tableur) { tableur.detruire(); tableur = null; }
      noeud.innerHTML = "";
      noeud.append(el("div", { className: "carte centre", id: "sommatifConfirmation" }, el("h1", {}, "Copie envoyée ✔"), el("p", {}, message), el("a", { className: "bouton secondaire", href: "#/accueil" }, "Retour à l'accueil")));
    };

    rendre.addEventListener("click", async () => {
      const i = instantane();
      const vides = cellules.filter((c) => !i.reponses[c]).length;
      const ok = await confirmer("Rendre ta copie ?", (vides ? `Attention : ${vides} cellule(s) encore vide(s). ` : "") + "Après l'envoi, tu ne pourras plus modifier ton travail.", "Rendre ma copie");
      if (!ok) return;
      rendre.disabled = true; rendre.textContent = "Envoi…";
      try {
        journal.collages = tableur.journal.collages;
        const r = await fileEnvoi.envoyer("sommatif.rendre", { exId: epreuve.exId, ...i, journal }, { libelle: `Copie « ${epreuve.titre} »` });
        if (r.statut === "enregistre") { afficherRecu(r.reponse.message); return; }
        // Pas de confirmation du classeur : la copie attend sur ce PC et part dès que possible.
        tableur.verrouiller(true);
        rendre.textContent = "Copie en attente d'envoi…";
        noeud.querySelector(".consigne").prepend(el("div", { className: "attente-envoi", id: "attenteCopie" },
          el("strong", {}, "⏳ Copie en attente d'envoi"),
          el("p", {}, "Le classeur du professeur n'a pas encore confirmé la réception. Ta copie est gardée sur cet ordinateur et sera envoyée automatiquement dès que la connexion revient."),
          el("p", {}, el("strong", {}, "Ne ferme pas cette page"), " et préviens ton professeur.")));
        r.confirmation.then((rep) => afficherRecu(rep.message)).catch((e) => {
          notifier(e.message, "erreur");
          tableur && tableur.verrouiller(false);
          rendre.disabled = false; rendre.textContent = "Réessayer l'envoi";
        });
      } catch (e) {
        rendre.disabled = false; rendre.textContent = "Réessayer l'envoi";
        notifier(e.message + " Ton travail reste sauvegardé.", "erreur");
      }
    });
  }

  return {
    noeud,
    apresAffichage: () => attente(),
    async quitter() {
      if (epreuve && !rendu && tableur) {
        const ok = await confirmer("Quitter l'épreuve ?", "Ta copie n'est pas encore rendue. Ton travail reste sauvegardé sur cet ordinateur.", "Quitter");
        if (!ok) { history.replaceState(null, "", "#/sommatif"); return false; }
      }
      clearTimeout(minuterie);
      clearInterval(minuterieServeur);
      document.removeEventListener("visibilitychange", surVisibilite);
      if (tableur) tableur.detruire();
    },
  };
}
