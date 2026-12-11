// vues/sommatif.js — Épreuve : ouverte par l'enseignant, aucune note ni correction affichée à l'élève
import { el, confirmer, notifier } from "../outils.js";
import { session, brouillons } from "../session.js";
import { appeler } from "../api.js";
import { Tableur } from "../tableur.js";

export async function vueSommatif(ctx) {
  const u = session.get();
  const noeud = el("div", { className: "sommatif", id: "vueSommatif" });
  let tableur = null, minuterie = null, epreuve = null, rendu = false;
  const journal = { sortiesOnglet: 0, collages: 0 };
  const surVisibilite = () => { if (document.hidden && epreuve && !rendu) journal.sortiesOnglet++; };

  async function attente() {
    noeud.innerHTML = "";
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
        el("li", {}, "Ton travail est sauvegardé sur cet ordinateur au fur et à mesure (en cas de coupure, reviens sur cette page)."),
        el("li", {}, "Reste sur cette page : les sorties d'onglet et les collages sont signalés au professeur.")),
      etat.motDePasseRequis ? mdp : null, go,
      u.role === "prof" ? el("p", { className: "message-info" }, "Mode test enseignant : l'épreuve s'ouvre même fermée et la copie n'est pas enregistrée.") : null));
    go.addEventListener("click", () => commencer(mdp.value).catch((e) => notifier(e.message, "erreur")));
  }

  async function commencer(motDePasse) {
    epreuve = await appeler("sommatif.ouvrir", { code: u.code, motDePasse });
    const cellules = epreuve.taches.map((t) => t.cell);
    const cleBrouillon = "sommatif-" + epreuve.exId;
    noeud.innerHTML = "";
    const hote = el("div", { className: "exercice-tableur", id: "sommatifTableur" });
    const liste = el("ol", { className: "liste-taches" });
    epreuve.taches.forEach((t) => liste.append(el("li", {}, el("code", {}, t.cell), ` ${t.consigne} `, el("small", {}, `(${t.points} pt${t.points > 1 ? "s" : ""})`))));
    const rendre = el("button", { className: "bouton principal", type: "button", id: "boutonRendre" }, "Rendre ma copie");
    noeud.append(el("div", { className: "exercice-entete" }, el("span", { className: "pastille pastille-sommatif" }, "Évaluation sommative"), el("h1", {}, epreuve.titre)),
      el("div", { className: "exercice-corps" },
        el("aside", { className: "carte consigne" }, el("h2", {}, "Consigne"), el("p", {}, epreuve.consigne), el("h3", {}, "Cellules à compléter"), liste, el("div", { className: "actions" }, rendre)),
        hote));
    tableur = new Tableur(hote, { titre: epreuve.titre, grille: epreuve.grille, origine: epreuve.origine, cibles: cellules, miseEnForme: epreuve.mise_en_forme, largeurs: epreuve.largeurs,
      surChangement: () => { if (tableur && !tableur.detruit) brouillons.ecrire(cleBrouillon, tableur.lireReponses(cellules)); } });
    await tableur.monter();
    tableur.restaurer(brouillons.lire(cleBrouillon));
    document.addEventListener("visibilitychange", surVisibilite);
    rendre.addEventListener("click", async () => {
      const reponses = tableur.lireReponses(cellules);
      const vides = cellules.filter((c) => !reponses[c]).length;
      const ok = await confirmer("Rendre ta copie ?", (vides ? `Attention : ${vides} cellule(s) encore vide(s). ` : "") + "Après l'envoi, tu ne pourras plus modifier ton travail.", "Rendre ma copie");
      if (!ok) return;
      rendre.disabled = true; rendre.textContent = "Envoi…";
      try {
        journal.collages = tableur.journal.collages;
        const r = await appeler("sommatif.rendre", { code: u.code, exId: epreuve.exId, reponses, journal }, { essais: 5 });
        rendu = true;
        brouillons.effacer(cleBrouillon);
        tableur.detruire(); tableur = null;
        noeud.innerHTML = "";
        noeud.append(el("div", { className: "carte centre", id: "sommatifConfirmation" }, el("h1", {}, "Copie envoyée ✔"), el("p", {}, r.message), el("a", { className: "bouton secondaire", href: "#/accueil" }, "Retour à l'accueil")));
      } catch (e) {
        rendre.disabled = false; rendre.textContent = "Réessayer l'envoi";
        notifier(e.message + " Ton travail reste sauvegardé sur cet ordinateur.", "erreur");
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
      document.removeEventListener("visibilitychange", surVisibilite);
      if (tableur) tableur.detruire();
    },
  };
}
