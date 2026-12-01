// Funzionamento senza internet. Cambia VERSIONE a ogni pubblicazione.
const VERSIONE = 'pdp-v5';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/styles.css',
  'js/main.js', 'js/defaults.js', 'js/logic.js', 'js/timer.js', 'js/store.js', 'js/audio.js',
  'js/figures.js', 'js/music.js', 'js/wav.js', 'js/dom.js', 'js/player.js', 'js/views.js', 'js/editor.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSIONE)
    .then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  // su GitHub Pages più app condividono l'origine: si eliminano solo le proprie cache
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('pdp-') && k !== VERSIONE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(caches.open(VERSIONE).then(async cache =>
    (await cache.match(event.request, { ignoreSearch: true })) || fetch(event.request)));
});
