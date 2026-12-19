// modules.js — Modules « théoriques » qui partagent le même noyau (activités, simulateurs, démonstrations, serveur Theorie.gs).
// id = identifiant du registre modules/modules.json ; app = album de cartes et préfixe des exercices (mat-…, log-…, cla-…, txt-…, dia-…).
export const MODULES_THEORIE = {
  materiel: { id: "materiel", app: "mat", route: "#/materiel", titre: "Le matériel", contenu: "modules/materiel/contenu/", ambiance: "materiel" },
  logiciels: { id: "logiciels", app: "log", route: "#/logiciels", titre: "Logiciels et systèmes", contenu: "modules/logiciels/contenu/", ambiance: "logiciels" },
  // Même noyau, avec leurs propres activités : clavier AZERTY belge dessiné (frappe, raccourcis, touches) et traitement de texte AstroTexte
  clavier: { id: "clavier", app: "cla", route: "#/clavier", titre: "Utiliser le clavier", contenu: "modules/clavier/contenu/", ambiance: "clavier" },
  "traitement-texte": { id: "traitement-texte", app: "txt", route: "#/traitement-texte", titre: "Traitement de texte", contenu: "modules/traitement-texte/contenu/", ambiance: "traitement-texte" },
  // Logiciel de présentation AstroDiapo (diapositives, transitions, animations, diaporama)
  presentations: { id: "presentations", app: "dia", route: "#/presentations", titre: "Présentations", contenu: "modules/presentations/contenu/", ambiance: "presentations" },
  // Galaxie des 4e : programmation (blocs → Python de l'éditeur → Python) avec la carte AstroBit, le rover et le drone simulés ;
  // sécurité (comptes, fichiers, données). Activité « programme » : modules/programmation/js/atelier.js.
  blocs: { id: "blocs", app: "blo", route: "#/blocs", titre: "Programmation par blocs", contenu: "modules/programmation/contenu/blocs/", ambiance: "blocs" },
  "python-editeur": { id: "python-editeur", app: "mpy", route: "#/python-editeur", titre: "Python de l'éditeur", contenu: "modules/programmation/contenu/python-editeur/", ambiance: "python-editeur" },
  python: { id: "python", app: "pyt", route: "#/python", titre: "Python", contenu: "modules/programmation/contenu/python/", ambiance: "python" },
  securite: { id: "securite", app: "sec", route: "#/securite", titre: "Sécurité", contenu: "modules/securite/contenu/", ambiance: "securite" },
  // Galaxie des 6e : réseau (vocabulaire, topologies, adressage, modèles, câbles, routage, dépannage) ; activité « reseau » : simulateur
  // AstroRéseau (modules/reseau/js/astroreseau.js), corrigé par le moteur partagé AstroReseau.
  reseau: { id: "reseau", app: "res", route: "#/reseau", titre: "Réseau", contenu: "modules/reseau/contenu/", ambiance: "reseau" },
};
export const moduleParApp = (app) => Object.values(MODULES_THEORIE).find((m) => m.app === app) || null;
