import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router'

/** Si la pantalla nueva no llegara, no se queda esperando. */
const PATIENCE_MS = 400

let arrive: (() => void) | undefined

/** Avisa que la pantalla nueva ya está. Va una sola vez, junto a la barra. */
export function useArrivalFromPlus() {
  const { key } = useLocation()
  // biome-ignore lint/correctness/useExhaustiveDependencies: cada cambio de dirección es una llegada.
  useLayoutEffect(() => {
    arrive?.()
    arrive = undefined
  }, [key])
}

const canGrow = () =>
  typeof document.startViewTransition === 'function' &&
  matchMedia('(width < 48rem) and (prefers-reduced-motion: no-preference)').matches

/**
 * La carga sale del botón + y al terminar vuelve ahí: se ve de dónde vino y a dónde fue lo que se anotó.
 * Solo en el teléfono, donde ocupa toda la pantalla. Si no se puede, la pantalla cambia y nada más.
 *
 * @param go cambia la dirección.
 */
export function growFromPlus(way: 'open' | 'close', go: () => void) {
  if (!canGrow()) return go()
  const { dataset, style } = document.documentElement
  const plus = document.querySelector('[data-plus]')?.getBoundingClientRect()
  // Al volver la barra todavía no está: sirve el lugar de donde salió.
  if (plus && plus.width > 0) {
    style.setProperty('--plus-top', `${plus.top}px`)
    style.setProperty('--plus-left', `${plus.left}px`)
    style.setProperty('--plus-size', `${plus.width}px`)
    style.setProperty('--plus-right', `${innerWidth - plus.right}px`)
    style.setProperty('--plus-bottom', `${innerHeight - plus.bottom}px`)
  } else if (!style.getPropertyValue('--plus-size')) {
    return go()
  }
  dataset.task = way
  const change = document.startViewTransition(() => {
    const arrived = new Promise<void>((resolve) => {
      arrive = resolve
      setTimeout(resolve, PATIENCE_MS)
    })
    go()
    return arrived
  })
  const end = () => {
    if (dataset.task === way) delete dataset.task
  }
  change.finished.then(end, end)
}
