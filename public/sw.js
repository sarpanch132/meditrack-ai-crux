const VERSION = 'meditrack-v1'
const APP_SHELL_CACHE = `${VERSION}-shell`
const OFFLINE_URL = '/offline.html'

const APP_SHELL = [
  '/',
  OFFLINE_URL,
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP_SHELL_CACHE).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== APP_SHELL_CACHE).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  )
})

function shouldBypass(requestUrl) {
  return (
    requestUrl.pathname.startsWith('/api/') ||
    requestUrl.pathname.startsWith('/api/openai/') ||
    requestUrl.pathname.startsWith('/api/places/') ||
    requestUrl.pathname.includes('/openai') ||
    requestUrl.pathname.includes('/places')
  )
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  if (request.method !== 'GET' || url.origin !== self.location.origin || shouldBypass(url)) {
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(APP_SHELL_CACHE)
        return (await cache.match('/')) || (await cache.match(OFFLINE_URL))
      }),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') return response
        const responseClone = response.clone()
        void caches.open(APP_SHELL_CACHE).then((cache) => cache.put(request, responseClone))
        return response
      })
    }),
  )
})
