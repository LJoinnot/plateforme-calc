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
};
export const moduleParApp = (app) => Object.values(MODULES_THEORIE).find((m) => m.app === app) || null;
