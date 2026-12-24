import { waitForPendingWrites } from 'firebase/firestore'
import { db } from '../firebase.ts'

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
