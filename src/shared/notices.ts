import { useSyncExternalStore } from 'react'

export type NoticeContent = {
  text: string
  isError?: boolean
  action?: { label: string; run: () => void }
}

const VISIBLE_MS = 5000
// Más tiempo si hay algo para tocar, como Deshacer.
const VISIBLE_WITH_ACTION_MS = 10_000

let current: NoticeContent | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(notice: NoticeContent | null) {
  current = notice
  for (const listener of listeners) listener()
}

/** Muestra un aviso breve. Los errores quedan hasta que se cierran, para que no pasen inadvertidos. */
export function showNotice(notice: NoticeContent) {
  clearTimeout(timer)
  set(notice)
  if (!notice.isError) {
    timer = setTimeout(closeNotice, notice.action ? VISIBLE_WITH_ACTION_MS : VISIBLE_MS)
  }
}

/** Para cuando el servidor no acepta un cambio que ya se había mostrado como hecho. */
export function warnRejected() {
  showNotice({ text: 'El último cambio no se pudo guardar. Hacelo de nuevo.', isError: true })
}

export function closeNotice() {
  clearTimeout(timer)
  set(null)
}

export function useNotice() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}
