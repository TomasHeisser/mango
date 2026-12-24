import { useSyncExternalStore } from 'react'

let unsynced = false
const listeners = new Set<() => void>()

export function setUnsynced(next: boolean) {
  unsynced = next
  for (const listener of listeners) listener()
}

/** Si hay cambios en este dispositivo que el servidor todavía no recibió. */
export function useUnsynced(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => unsynced,
  )
}
