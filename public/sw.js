// Service worker: aplikasi tetap bisa dibuka saat sinyal di mal hilang.
// Halaman: ambil dari jaringan dulu supaya versi baru langsung terpakai, cadangan dari cache saat offline.
// Aset (nama file berisi hash): ambil dari cache dulu, simpan saat pertama kali diambil.
const CACHE = 'ak-velvet-crimson-v7'
const SHELL = [
  '/',
  '/favicon.png',
  '/logo.png',
  '/art/card-back.jpg',
  '/audio/intro-arena.mp3',
  '/audio/deck-lock.mp3',
  '/audio/card-flip.mp3',
  '/audio/coin-plus.mp3',
  '/audio/mismatch.mp3',
  '/manifest.webmanifest',
  '/icon-192.png',
]

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/card-art/')) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put('/', copy))
          return response
        })
        .catch(() => caches.match('/')),
    )
    return
  }

  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy))
          }
          return response
        }),
    ),
  )
})
