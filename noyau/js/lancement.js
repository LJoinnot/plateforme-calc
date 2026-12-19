// lancement.js — Écran de lancement d'un module (« mission spatiale ») : ciel étoilé, planète du module,
// petite scène propre au module, messages de chargement et barre de progression.
// Il se pose PAR-DESSUS la page pendant qu'elle se charge, dure ~1,8 s et se passe d'un clic ou d'une touche.
// Mouvement réduit (réglage du système) : version courte, sans animation.
//
// Ajouter un module : une entrée dans SCENES (scene = "grille", "code" ou "orbite" par défaut).
import { el } from "./outils.js";

const SCENES = {
  tableur: {
    titre: "AstroTableur",
    icone: "▦",
    scene: "grille",
    messages: ["Allumage des cellules…", "Chargement des formules…", "Calibrage des colonnes…", "Feuille de calcul prête !"],
  },
  "html-css": {
    titre: "HTML et CSS",
    icone: "🌐",
    scene: "code",
    messages: ["Ouverture de l'éditeur…", "Connexion au serveur de la station…", "Chargement des balises…", "Atelier web prêt !"],
  },
  materiel: {
    titre: "Forge Matérielle",
    icone: "🖥️",
    scene: "puce",
    messages: ["Mise sous tension…", "Test de la mémoire vive…", "Détection des périphériques…", "Forge prête !"],
  },
  logiciels: {
    titre: "Nébuleuse Logicielle",
    icone: "💿",
    scene: "demarrage",
    messages: ["Chargement du système…", "Démarrage des services…", "Ouverture de la session…", "Bureau prêt !"],
  },
  clavier: {
    titre: "Lune Clavier",
    icone: "⌨️",
    scene: "touches",
    messages: ["Repérage des touches F et J…", "Échauffement des dix doigts…", "Calibrage AZERTY belge…", "Clavier prêt !"],
  },
  "traitement-texte": {
    titre: "Planète Plume",
    icone: "📄",
    scene: "page",
    messages: ["Ouverture d'AstroTexte…", "Chargement des polices…", "Réglage des marges…", "Page blanche prête !"],
  },
  presentations: {
    titre: "Planète Diapo",
    icone: "📽️",
    scene: "ecran",
    messages: ["Allumage du projecteur…", "Chargement des thèmes…", "Mise au point de l'écran…", "Diaporama prêt !"],
  },
  blocs: { titre: "Astéroïde Pixel", icone: "🧩", scene: "code", messages: ["Branchement de la carte AstroBit…", "Allumage des 25 LED…", "Assemblage des blocs…", "Prêt à programmer !"] },
  "python-editeur": { titre: "Lune Traduction", icone: "🔁", scene: "code", messages: ["Traduction des blocs en Python…", "Vérification de l'indentation…", "Connexion au rover…", "Éditeur prêt !"] },
  python: { titre: "Planète Serpent", icone: "🐍", scene: "code", messages: ["Réveil de l'interpréteur…", "Chargement de la console…", "Échauffement des boucles…", "Python prêt !"] },
  reseau: { titre: "Nébuleuse Réseau", icone: "🌐", scene: "orbite", messages: ["Déploiement des antennes…", "Branchement des câbles en fibre…", "Attribution des adresses IP…", "Ping… réponse reçue ! Réseau prêt !"] },
  securite: { titre: "Bouclier Quantique", icone: "🛡️", scene: "orbite", messages: ["Activation du bouclier…", "Analyse des mots de passe…", "Chiffrement des communications…", "Station sécurisée !"] },
};

const DUREE_MS = 1800;
const DUREE_REDUITE_MS = 500;

function sceneGrille() {
  // 4 lignes × 5 colonnes : les cellules s'allument une à une, la dernière reçoit le total
  const cases = [];
  for (let i = 0; i < 20; i++) {
    const derniere = i === 19;
    cases.push(el("span", { className: "lancement-case" + (derniere ? " lancement-total" : ""), style: `--i:${i}` }, derniere ? "Σ" : ""));
  }
  return el("div", { className: "lancement-grille", "aria-hidden": "true" }, ...cases);
}

function sceneCode() {
  const lignes = ["<html>", "  <body>", "    <h1>Bonjour</h1>", "  </body>", "</html>"];
  return el("div", { className: "lancement-code", "aria-hidden": "true" },
    ...lignes.map((l, i) => el("span", { style: `--i:${i}` }, l)));
}

function scenePuce() {
  // Un processeur : ses broches s'allument une à une autour de la puce
  const broches = Array.from({ length: 16 }, (_, i) => el("span", { className: "lancement-broche", style: `--i:${i}` }));
  return el("div", { className: "lancement-puce", "aria-hidden": "true" }, ...broches, el("span", { className: "lancement-coeur" }, "CPU"));
}

function sceneDemarrage() {
  // Démarrage du système : les étapes défilent comme sur un écran de démarrage
  const lignes = ["Micrologiciel… OK", "Chargeur de démarrage… OK", "Noyau du système… OK", "Pilotes… OK", "Session ouverte"];
  return el("div", { className: "lancement-code lancement-demarrage", "aria-hidden": "true" }, ...lignes.map((l, i) => el("span", { style: `--i:${i}` }, l)));
}

function sceneTouches() {
  // Clavier : la rangée de repos s'allume touche après touche (F et J avec leur repère)
  const touches = "QSDFGHJKLM".split("");
  return el("div", { className: "lancement-touches", "aria-hidden": "true" },
    ...touches.map((t, i) => el("span", { className: t === "F" || t === "J" ? "lancement-ergot" : "", style: `--i:${i}` }, t)));
}

function scenePage() {
  // Traitement de texte : une page blanche dont les lignes s'écrivent une à une
  return el("div", { className: "lancement-page", "aria-hidden": "true" },
    el("span", { className: "lancement-titre-page", style: "--i:0" }), ...[1, 2, 3, 4, 5].map((i) => el("span", { style: `--i:${i};--l:${[92, 86, 95, 70, 55][i - 1]}%` })));
}

function sceneEcran() {
  // Présentations : un écran de projection où défilent trois diapositives
  return el("div", { className: "lancement-ecran", "aria-hidden": "true" },
    ...[0, 1, 2].map((i) => el("span", { className: "lancement-diapo", style: `--i:${i}` }, el("i"), el("b"), el("b"))));
}

function sceneOrbite() {
  return el("div", { className: "lancement-orbite", "aria-hidden": "true" }, el("span", { className: "lancement-satellite" }));
}

// Renvoie une promesse résolue quand l'écran a disparu.
export function afficherLancement(idModule) {
  const conf = SCENES[idModule];
  if (!conf) return Promise.resolve();
  // Navigateur piloté par les tests automatiques : pas d'écran par-dessus la page, sauf avec ?lancement dans l'adresse.
  if (navigator.webdriver && !/[?&]lancement\b/.test(location.search)) return Promise.resolve();
  const reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duree = reduit ? DUREE_REDUITE_MS : DUREE_MS;
  const message = el("p", { className: "lancement-message", role: "status" }, conf.messages[0]);
  const remplissage = el("span", { className: "lancement-barre-remplie", style: `animation-duration:${duree}ms` });
  const scene = conf.scene === "grille" ? sceneGrille() : conf.scene === "code" ? sceneCode() : conf.scene === "puce" ? scenePuce() : conf.scene === "demarrage" ? sceneDemarrage() : conf.scene === "touches" ? sceneTouches() : conf.scene === "page" ? scenePage() : conf.scene === "ecran" ? sceneEcran() : sceneOrbite();
  const fond = el("div", { className: "lancement-fond" + (reduit ? " lancement-reduit" : ""), id: "ecranLancement", title: "Clique pour passer" },
    el("div", { className: "lancement-etoiles", "aria-hidden": "true" }),
    el("div", { className: "lancement-etoiles lancement-etoiles-proches", "aria-hidden": "true" }),
    el("div", { className: "lancement-contenu" },
      el("div", { className: "lancement-planete", "aria-hidden": "true" }, el("span", {}, conf.icone)),
      el("p", { className: "lancement-surtitre" }, "Lancement du module"),
      el("h2", { className: "lancement-titre" }, conf.titre),
      scene,
      el("div", { className: "lancement-barre", "aria-hidden": "true" }, remplissage),
      message,
      el("p", { className: "lancement-passer" }, "Clique ou appuie sur une touche pour passer")));
  document.body.append(fond);

  return new Promise((resolve) => {
    let fini = false;
    const minuteurs = conf.messages.slice(1).map((m, i) =>
      setTimeout(() => { message.textContent = m; }, ((i + 1) * duree) / conf.messages.length));
    const finir = () => {
      if (fini) return;
      fini = true;
      minuteurs.forEach(clearTimeout);
      clearTimeout(fin);
      window.removeEventListener("keydown", finir, true);
      fond.classList.add("lancement-sortie");
      setTimeout(() => { fond.remove(); resolve(); }, reduit ? 0 : 300);
    };
    const fin = setTimeout(finir, duree + 150);
    fond.addEventListener("click", finir);
    window.addEventListener("keydown", finir, true);
  });
}
