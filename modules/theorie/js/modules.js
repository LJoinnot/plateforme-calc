// modules.js — Modules « théoriques » qui partagent le même noyau (activités, simulateurs, démonstrations, serveur Theorie.gs).
// id = identifiant du registre modules/modules.json ; app = album de cartes et préfixe des exercices (mat-…, log-…).
export const MODULES_THEORIE = {
  materiel: { id: "materiel", app: "mat", route: "#/materiel", titre: "Le matériel", contenu: "modules/materiel/contenu/", ambiance: "materiel" },
  logiciels: { id: "logiciels", app: "log", route: "#/logiciels", titre: "Logiciels et systèmes", contenu: "modules/logiciels/contenu/", ambiance: "logiciels" },
};
export const moduleParApp = (app) => Object.values(MODULES_THEORIE).find((m) => m.app === app) || null;
