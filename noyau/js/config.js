// config.js — Adresse du serveur Apps Script (à remplacer après le déploiement, voir docs/installation.md)
const URL_APPS_SCRIPT = "https://script.google.com/macros/s/AKfycbzSE2OZiIfhYs71WmTgmx48isBiEOLNTKEZRqUbJpnkyI2ypOHPSraS15O7I_k8iNSwTQ/exec";

// En développement local, ?api=/api permet d'utiliser le simulateur (tools/dev-server.js).
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
const surcharge = local ? new URLSearchParams(location.search).get("api") : null;

export const API_URL = surcharge || URL_APPS_SCRIPT;
// ?demo dans l'adresse (par ex. https://…/plateforme-calc/?demo) : mode démonstration, sans toucher au vrai classeur.
const demo = new URLSearchParams(location.search).has("demo");
export const API_CONFIGUREE = !demo && !API_URL.includes("A_REMPLACER");
