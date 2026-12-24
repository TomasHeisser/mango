import { useSyncExternalStore } from 'react'

const KEY = 'mango:ocultar-montos'
const listeners = new Set<() => void>()

/** La preferencia es de este dispositivo: no se sincroniza. */
let hidden = localStorage.getItem(KEY) === 'sí'

export function toggleHiddenAmounts() {
  hidden = !hidden
  localStorage.setItem(KEY, hidden ? 'sí' : 'no')
  for (const listener of listeners) listener()
}

export function useHiddenAmounts(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => hidden,
  )
}
