import { useSyncExternalStore } from 'react'

const SHOWN_MS = 1300

let isSaved = false
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(next: boolean) {
  isSaved = next
  for (const listener of listeners) listener()
}

/** Se acaba de guardar algo cargado con el +: el botón lo confirma por un instante. */
export function markSaved() {
  clearTimeout(timer)
  set(true)
  timer = setTimeout(set, SHOWN_MS, false)
}

export const useJustSaved = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => isSaved,
  )
