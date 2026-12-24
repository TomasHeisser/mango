type OnReady = (worker: ServiceWorker) => void

/** Registra el service worker y avisa cuando hay una versión nueva lista para usar. */
export function watchForUpdates(onReady: OnReady): () => void {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return () => {}

  let registration: ServiceWorkerRegistration | undefined
  // Una app instalada puede quedar abierta días: se revisa cada vez que vuelve a la vista.
  const check = () => {
    // Sin conexión falla, y está bien: se reintenta la próxima vez.
    if (document.visibilityState === 'visible') registration?.update().catch(() => {})
  }
  document.addEventListener('visibilitychange', check)

  navigator.serviceWorker
    .register('/sw.js', { updateViaCache: 'none' })
    .then((result) => {
      registration = result
      // Sin un service worker anterior es la primera instalación, no una actualización.
      const notify = (worker: ServiceWorker | null) => {
        if (worker?.state === 'installed' && navigator.serviceWorker.controller) onReady(worker)
      }
      notify(result.waiting)
      result.addEventListener('updatefound', () => {
        const worker = result.installing
        worker?.addEventListener('statechange', () => notify(worker))
      })
    })
    // La app funciona igual sin service worker, solo que necesita conexión para abrir.
    .catch(() => {})

  return () => document.removeEventListener('visibilitychange', check)
}

export function applyUpdate(worker: ServiceWorker) {
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {
    once: true,
  })
  worker.postMessage('activate-update')
}
