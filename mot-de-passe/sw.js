// Service worker du jeu : tout est mis en cache à l'installation, puis rafraîchi en arrière-plan.
// Le site héberge aussi Mr Cooook : on ne supprime ici que les anciens caches de ce jeu.
"use strict";
const PREFIXE = "motdepasse-";
const CACHE = PREFIXE + "v1";
const PRECACHE = ["./", "./index.html", "./styles.css", "./manifest.webmanifest", "./polices/anybody.woff2",
  "./js/mots.js", "./js/regles.js", "./js/sons.js", "./js/app.js", "./icones/icone-192.png", "./icones/icone-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(cles => Promise.all(cles.filter(k => k.startsWith(PREFIXE) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(cache => cache.match(req).then(enCache => {
    const reseau = fetch(req).then(rep => {
      if (rep && rep.ok) cache.put(req, rep.clone());
      return rep;
    });
    if (enCache) { e.waitUntil(reseau.catch(() => {})); return enCache; }
    return reseau;
  })));
});
