// vues/donnees.js — Données personnelles (accessible sans connexion) et aide au clavier
import { el } from "../outils.js";

export function vueDonnees() {
  const li = (...x) => el("li", {}, ...x);
  const noeud = el("div", { className: "donnees", id: "vueDonnees" },
    el("a", { className: "retour", href: "#/accueil" }, "← Retour"),
    el("h1", {}, "Données personnelles"),
    el("section", { className: "carte" },
      el("h2", {}, "Ce qui est enregistré"),
      el("ul", {},
        li("Ton nom, ton prénom, ta classe et ton code personnel, encodés par ton professeur."),
        li("Tes réponses aux formatifs et aux évaluations, les scores, le nombre d'essais et l'heure de chaque envoi."),
        li("Pendant une évaluation : l'heure de début et de fin, le nombre de sorties de la page et de collages (signalés au professeur)."),
        li("Les leçons vues et les entraînements réussis (ta progression).")),
      el("h2", {}, "Où et pour qui"),
      el("p", {}, "Ces informations sont rangées dans un classeur Google Sheets qui appartient à ton professeur, dans son Google Drive. Seul ton professeur y a accès. Elles servent uniquement à suivre ton apprentissage et à calculer tes points (période et délibération)."),
      el("h2", {}, "Sur cet ordinateur"),
      el("p", {}, "Le site garde dans le navigateur (stockage local, pas de cookie) : ton brouillon en cours, les envois qui attendent la connexion, et un identifiant aléatoire de l'ordinateur qui sert à bloquer les essais de codes au hasard. Aucun outil de publicité ni de mesure d'audience n'est utilisé."),
      el("h2", {}, "Combien de temps"),
      el("p", {}, "Les données sont effacées à la fin de l'année scolaire (purge annuelle du classeur par ton professeur). Les notes reportées dans ton bulletin sont conservées par l'école selon ses propres règles."),
      el("h2", {}, "Tes droits"),
      el("p", {}, "Tu peux demander à voir, corriger ou effacer tes données en t'adressant à ton professeur ou à la direction de l'école. Tes résultats publiés sont visibles dans « Mes résultats ».")),
    el("section", { className: "carte", id: "aideClavier" },
      el("h2", {}, "Utiliser le tableur au clavier"),
      el("ul", {},
        li(el("strong", {}, "Zone de nom"), " (à gauche de ƒx) : tape une adresse, par exemple B6, puis Entrée pour aller à cette cellule."),
        li(el("strong", {}, "Ligne de saisie"), " : tape le contenu ou la formule (en français), puis Entrée (cellule du dessous) ou Tab (cellule de droite)."),
        li("Flèches : se déplacer ; F2 : modifier la cellule ; Ctrl+Z / Ctrl+Y : annuler / rétablir ; Ctrl+1 : formater les cellules ; Ctrl+B, Ctrl+I, Ctrl+U : gras, italique, souligné ; Ctrl+F2 : assistant fonctions ; Ctrl+Maj+O : aperçu."),
        li("Toutes les commandes de la barre d'outils et des menus ont un nom lu par les lecteurs d'écran."))));
  return { noeud };
}
