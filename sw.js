const CACHE_VERSION = '2026-05-06-apostrophe';
const CACHE_NAME = 'spelling-star-' + CACHE_VERSION;
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './js/app.js',
  './js/db.js',
  './js/home.js',
  './js/parent.js',
  './js/rewards.js',
  './js/speech.js',
  './js/audio.js',
  './js/games/wordsearch.js',
  './js/games/jumble.js',
  './js/games/lostletters.js',
  './js/games/hangman.js',
  './js/games/spellingtest.js',
  './js/components/letterbuttons.js',
  './js/components/starreward.js',
  './js/components/mascot.js',
  './assets/icons/icon-192.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request))
  );
});
