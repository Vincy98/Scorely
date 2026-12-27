/* Scorely service worker: app shell offline, aggiornamenti automatici. */
const CACHE = 'scorely-v9';
const SHELL = ['./', './index.html', './manifest.webmanifest', './app.css', './sec.js', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

SHELL.push('./giochi.js');

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // broker MQTT e servizi esterni: sempre rete

  if (req.mode === 'navigate') {
    // Pagina: prima la rete (versione nuova), offline la copia salvata.
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Codice e stili: prima la rete, per non mescolare versioni diverse
  // (index nuovo con sec.js/giochi.js vecchi rompeva l'online).
  if (/\.(js|css)$/.test(url.pathname)) {
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy));
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // Icone e manifest: cache prima, poi rete.
  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(cache => cache.put(req, copy));
      return res;
    }))
  );
});
