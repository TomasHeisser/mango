import { useSyncExternalStore } from 'react'

/** Entran el menú, una lista y su detalle. Un teléfono horizontal es ancho, pero muy bajo. */
const query = () => window.matchMedia?.('(width >= 64rem) and (height >= 30rem)')

function subscribe(listener: () => void) {
  const media = query()
  media?.addEventListener('change', listener)
  return () => media?.removeEventListener('change', listener)
}

export const useIsWide = () => useSyncExternalStore(subscribe, () => query()?.matches ?? false)
