// config.js — Adresse du serveur Apps Script (à remplacer après le déploiement, voir docs/installation.md)
const URL_APPS_SCRIPT = "https://script.google.com/macros/s/A_REMPLACER_PAR_VOTRE_ID/exec";

// En développement local, ?api=/api permet d'utiliser le simulateur (tools/dev-server.js).
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
const surcharge = local ? new URLSearchParams(location.search).get("api") : null;

export const API_URL = surcharge || URL_APPS_SCRIPT;
export const API_CONFIGUREE = !API_URL.includes("A_REMPLACER");
