import { waitForPendingWrites } from 'firebase/firestore'
import { db } from '../firebase.ts'
import { setUnsynced } from './unsynced.ts'

/** Se cumple cuando el servidor recibió todos los cambios hechos hasta ahora. */
export const whenSynced = () => waitForPendingWrites(db)

const PATIENCE_MS = 1500

/** Si el servidor ya recibió todos los cambios de este dispositivo. Sin conexión no hay respuesta. */
export function isSynced(): Promise<boolean> {
  return new Promise((resolve) => {
    setTimeout(resolve, PATIENCE_MS, false)
    whenSynced().then(
      () => resolve(true),
      () => resolve(false),
    )
  })
}

let latest = 0

/**
 * Sigue si el servidor recibió los cambios. Se llama al abrir la app, por si quedaron de antes, y
 * después de cada cambio. Con conexión la respuesta llega enseguida y no se avisa nada.
 */
export function trackSync() {
  // Esperar al último cambio incluye a todos los anteriores.
  const current = ++latest
  const isLatest = () => current === latest
  const late = setTimeout(() => isLatest() && setUnsynced(true), PATIENCE_MS)
  whenSynced()
    .then(() => isLatest() && setUnsynced(false))
    // Falla solo al cambiar de cuenta, y ahí los datos del dispositivo se borran.
    .catch(() => {})
    .finally(() => clearTimeout(late))
}
