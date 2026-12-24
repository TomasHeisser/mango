import { useSyncExternalStore } from 'react'

export type NoticeContent = {
  text: string
  isError?: boolean
  action?: { label: string; run: () => void }
}

const VISIBLE_MS = 5000
// Más tiempo si hay algo para tocar, como Deshacer.
const VISIBLE_WITH_ACTION_MS = 10_000

/** Con un número propio: si se repite el mismo texto, es otro aviso y se vuelve a anunciar. */
type OpenNotice = NoticeContent & { id: number }

let count = 0
let current: OpenNotice | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(notice: OpenNotice | null) {
  current = notice
  for (const listener of listeners) listener()
}

/** Muestra un aviso breve. Los errores quedan hasta que se cierran, para que no pasen inadvertidos. */
export function showNotice(notice: NoticeContent) {
  count += 1
  set({ ...notice, id: count })
  resumeNotice()
}

/** Mientras se lo está leyendo o por tocar, el aviso no se va. */
export function pauseNotice() {
  clearTimeout(timer)
}

export function resumeNotice() {
  clearTimeout(timer)
  if (current && !current.isError) {
    timer = setTimeout(closeNotice, current.action ? VISIBLE_WITH_ACTION_MS : VISIBLE_MS)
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
