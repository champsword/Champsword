/* ============================================================
   CHAMPSWORD v0.9.0 — SERVICE WORKER
   Precache the whole app shell; offline-first for the game
   ============================================================ */

const CACHE_VERSION = 'champsword-v0.14.9';
const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './css/fonts.css',
  './css/base.css',
  './css/splash.css',
  './css/lobby.css',
  './css/game.css',
  './css/overlays.css',
  './css/v03.css',
  './css/v04.css',
  './css/v06.css',
  './css/v07.css',
  './css/v08.css',
  './css/v10.css',
  './css/v11.css',
  './css/v12.css',
  './css/v13.css',
  './css/v14.css',
  './css/cosmetics.css',
  './js/config.js',
  './js/audio.js',
  './js/fx.js',
  './js/ui.js',
  './js/game.js',
  './js/missions.js',
  './js/tutorial.js',
  './js/share.js',
  './js/main.js',
  './js/cosmetics.js',
  './fonts/fredoka-latin-var.woff2',
  './fonts/nunito-latin-var.woff2',
  './assets/room.jpg',
  './assets/table-3d.jpg',
  './assets/sounds/play-card.mp3',
  './assets/sounds/draw-card.mp3',
  './assets/sounds/color-red.mp3',
  './assets/sounds/color-blue.mp3',
  './assets/sounds/color-green.mp3',
  './assets/sounds/color-yellow.mp3',
  './assets/sounds/skip-card.mp3',
  './assets/sounds/reverse-card.mp3',
  './assets/og-image.png',
  './assets/icons/favicon.svg',
  './assets/icons/favicon-32.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf('champsword-') === 0 && k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigations: fresh page when online, cached shell when offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  // Everything else: cache first, then network, and keep a copy
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
