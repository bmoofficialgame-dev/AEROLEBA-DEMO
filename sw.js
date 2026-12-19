/* AEROLEBA Vuelo · Service worker
   - Guarda la app para que abra sin conexión.
   - La página principal se pide primero a la red (así llegan las versiones nuevas)
     y, si no hay red, se sirve la copia guardada.
   - Nunca guarda las llamadas al servidor de Google ni a servicios externos.
   Cambia el número de VERSION cada vez que subas un index.html nuevo. */
const PREFIJO = 'aeroleba-vuelo-';
const VERSION = PREFIJO + 'v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'apple-touch-icon.png',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIJO) && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Google Apps Script, meteo, CDN: siempre a la red

  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone(); caches.open(VERSION).then(c => c.put('index.html', copy)); return res;
    }).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  })));
});
