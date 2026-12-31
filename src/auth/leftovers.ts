import { clearUnusedData, LOCAL_COPY } from '../firebase.ts'

const PATIENCE_MS = 2000

let areKept = false

/** Si al abrir sin sesión quedó una copia que podría tener cambios sin enviar. */
export const hasLeftovers = () => areKept

/**
 * Al abrir sin sesión, borra lo que haya quedado de la última cuenta: por ejemplo, si le quitaron el
 * acceso con la app cerrada. Lo conserva si hay cambios que no llegaron al servidor, o si no se puede
 * saber: esos no están en ningún otro lado.
 */
export async function clearLeftovers(): Promise<void> {
  // Si el navegador no contesta, igual hay que poder entrar.
  const tooLong = new Promise<boolean>((resolve) => setTimeout(resolve, PATIENCE_MS, false))
  areKept = !(await Promise.race([clearIfSent().catch(() => false), tooLong]))
}

/** Si pudo comprobar que no se pierde nada, y borrar. */
async function clearIfSent(): Promise<boolean> {
  if ((await countUnsent()) > 0) return false
  await clearUnusedData()
  return true
}

/**
 * Cuántos cambios esperan ser enviados, de cualquier cuenta. Firestore solo contesta por la que está
 * adentro, así que se mira en su copia. Si una versión nueva la guardara de otra forma, esto falla y no
 * se borra nada.
 */
function countUnsent(): Promise<number> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(LOCAL_COPY)
    // Solo pasa si no había copia. Se cancela para no dejar una vacía, que Firestore no podría usar.
    opening.onupgradeneeded = () => {
      opening.transaction?.abort()
      resolve(0)
    }
    opening.onerror = () => reject(opening.error)
    opening.onsuccess = () => {
      const copy = opening.result
      try {
        const counting = copy.transaction('mutations').objectStore('mutations').count()
        counting.onsuccess = () => resolve(counting.result)
        counting.onerror = () => reject(counting.error)
      } catch (error) {
        reject(error)
      } finally {
        // Se cierra al terminar de contar. Abierta, no dejaría borrar.
        copy.close()
      }
    }
  })
}
