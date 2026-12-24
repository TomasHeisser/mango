// Guarda la app en el dispositivo para que abra sin conexión.
// plugin.ts reemplaza estos dos valores al generar la versión para publicar.
const VERSION = '__VERSION__'
const FILES = ['__FILES__']

const PREFIX = 'mango-'
const CACHE = PREFIX + VERSION

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(FILES.map((f) => save(cache, f)))))
})

async function save(cache, file) {
  // El nombre de estos archivos cambia con su contenido: si ya está, es el mismo y no se descarga.
  const saved = file.startsWith('/assets/') && (await caches.match(file))
  if (saved) return cache.put(file, saved)
  // "reload" evita guardar una copia vieja que tenga el navegador.
  return cache.add(new Request(file, { cache: 'reload' }))
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => names.filter((name) => name.startsWith(PREFIX) && name !== CACHE))
      .then((old) => Promise.all(old.map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  )
})

// La versión nueva espera a que el usuario acepte, para no recargar en medio de una carga.
self.addEventListener('message', (event) => {
  if (event.origin !== self.location.origin) return
  if (event.data === 'activate-update') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  // Rutas reservadas de Firebase, que usa el login.
  if (url.pathname.startsWith('/__/')) return

  // Todas las pantallas comparten el mismo HTML.
  const key = request.mode === 'navigate' ? '/index.html' : url.pathname
  if (!FILES.includes(key)) return

  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(key))
      .then((cached) => cached ?? fetch(request)),
  )
})
