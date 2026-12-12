// cle-epreuve.js — Clé de l'épreuve, propre à CE PC (sommatif lié au PC de départ).
//
// Au début d'une épreuve, le navigateur crée une paire de clés ECDSA P-256 avec la partie privée « non extractable » :
// elle est rangée dans la base IndexedDB de ce navigateur et ne peut ni être lue ni copiée, même par cette page.
// Le serveur ne reçoit que la partie publique ; il vérifie ensuite que chaque sauvegarde et la copie sont signées
// par ce PC. Avec le code d'un camarade, on peut se connecter ailleurs, mais pas reprendre ni rendre son épreuve.
const BASE = "plateforme-calc-cles", MAGASIN = "cles";

function ouvrir() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}
async function operation(mode, fn) {
  const db = await ouvrir();
  try {
    return await new Promise((ok, ko) => {
      const tx = db.transaction(MAGASIN, mode);
      const req = fn(tx.objectStore(MAGASIN));
      tx.oncomplete = () => ok(req && req.result);
      tx.onerror = () => ko(tx.error);
      tx.onabort = () => ko(tx.error);
    });
  } finally { db.close(); }
}

const b64url = (tampon) => btoa(String.fromCharCode(...new Uint8Array(tampon))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function clesDisponibles() {
  return typeof indexedDB !== "undefined" && typeof crypto !== "undefined" && !!crypto.subtle && typeof isSecureContext !== "undefined" && isSecureContext;
}

/** Clé de cet élève pour cette épreuve sur ce PC (créée au premier appel). null si le navigateur ne sait pas faire. */
export async function cleEpreuve(idLocal, exId) {
  if (!clesDisponibles()) return null;
  const id = idLocal + "|" + exId;
  try {
    const existante = await operation("readonly", (m) => m.get(id));
    if (existante && existante.privee) return existante;
    const paire = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
    const jwk = await crypto.subtle.exportKey("jwk", paire.publicKey); // seule la partie publique est exportable
    const kid = b64url(crypto.getRandomValues(new Uint8Array(18)));
    const cle = { kid, privee: paire.privateKey, x: jwk.x, y: jwk.y, creee: Date.now() };
    await operation("readwrite", (m) => m.put(cle, id));
    // Demande au navigateur de ne pas effacer ce stockage pour faire de la place (sans effet si le PC efface tout à la fermeture).
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* ignore */ }
    return cle;
  } catch (e) {
    console.warn("Clé d'épreuve indisponible", e);
    return null;
  }
}

/** Signature ECDSA P-256 / SHA-256 du texte (format r||s en base64url, vérifié par apps-script/noyau/Crypto.gs). */
export async function signer(cle, texte) {
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cle.privee, new TextEncoder().encode(texte));
  return b64url(sig);
}

/** Envoi signé du sommatif : { kid, contenu, sig } (contenu = texte JSON exact qui a été signé). */
export async function envoiSigne(cle, action, exId, donnees) {
  const contenu = JSON.stringify(donnees);
  if (!cle) return { contenu };
  return { kid: cle.kid, contenu, sig: await signer(cle, action + "|" + exId + "|" + cle.kid + "|" + contenu) };
}
