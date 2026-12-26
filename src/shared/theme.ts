import { useSyncExternalStore } from 'react'

export type Theme = 'auto' | 'light' | 'dark'
export const themeOptions: [Theme, string][] = [
  ['auto', 'Automático'],
  ['light', 'Claro'],
  ['dark', 'Oscuro'],
]

const KEY = 'mango:tema'
const listeners = new Set<() => void>()

function readTheme(): Theme {
  const saved = localStorage.getItem(KEY)
  return saved === 'light' || saved === 'dark' ? saved : 'auto'
}

/** La preferencia es de este dispositivo: no se sincroniza. */
let theme = readTheme()

/** Los colores salen de `light-dark()`, así que alcanza con decir qué modo usa la página. */
export function applyTheme() {
  const root = document.documentElement
  if (theme === 'auto') delete root.dataset.theme
  else root.dataset.theme = theme

  // La franja de la hora y la batería usa la etiqueta del modo elegido, y no la del dispositivo.
  for (const mode of ['light', 'dark'] as const) {
    const media =
      theme === 'auto' ? `(prefers-color-scheme: ${mode})` : mode === theme ? 'all' : 'not all'
    document.querySelector(`meta[data-mode="${mode}"]`)?.setAttribute('media', media)
  }
}

export function setTheme(next: Theme) {
  theme = next
  if (next === 'auto') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, next)
  applyTheme()
  for (const listener of listeners) listener()
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => theme,
  )
}
