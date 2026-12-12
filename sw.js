// sw.js — Cache hors ligne de la plateforme.
// - Tableur (vendor/) : servi depuis le cache, mis à jour en arrière-plan (téléchargé une seule fois, ≈ 1,7 Mo compressé).
// - Fichiers du site : réseau d'abord (toujours la dernière version), cache si la connexion tombe.
// - Les échanges avec Google (script.google.com) ne passent jamais par ce cache.
const CACHE = "plateforme-calc-v3"; // à changer à chaque reconstruction de vendor/univer (sinon l'ancien tableur reste servi depuis le cache)
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["vendor/univer/univer.js", "vendor/univer/univer.css"]).catch(() => {}))); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("plateforme-calc-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.includes("/api")) return;
  if (url.pathname.includes("/vendor/")) {
    e.respondWith(caches.open(CACHE).then(async (c) => {
      const enCache = await c.match(req);
      const frais = fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => enCache);
      return enCache || frais;
    }));
    return;
  }
  e.respondWith(fetch(req).then((r) => { if (r.ok) { const copie = r.clone(); caches.open(CACHE).then((c) => c.put(req, copie)); } return r; }).catch(() => caches.match(req)));
});
