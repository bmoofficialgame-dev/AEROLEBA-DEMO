/* Service worker del Planificador Aeroleba.
   Cambia VERSION cada vez que subas un index.html nuevo: así los
   dispositivos instalados detectan la actualización y la aplican
   al volver a abrir la app. */
const VERSION = 'v1';
const CACHE = 'aeroleba-' + VERSION;
const CDN_CACHE = 'aeroleba-cdn';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith('aeroleba-') && k !== CACHE && k !== CDN_CACHE).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Archivos de la propia app: primero la copia guardada (funciona sin conexión).
  if (url.origin === location.origin) {
    if (req.mode === 'navigate') {
      e.respondWith(caches.match('./index.html').then(r => r || fetch(req)));
      return;
    }
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
    return;
  }

  // Librerías del CDN (p. ej. el lector de texto OCR): se guardan la primera vez que se usan.
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.open(CDN_CACHE).then(c => c.match(req).then(r => r || fetch(req).then(res => {
      if (res.ok) c.put(req, res.clone());
      return res;
    }))));
  }
  // El resto (meteorología, NOTAM…) va siempre a la red, sin guardar.
});
