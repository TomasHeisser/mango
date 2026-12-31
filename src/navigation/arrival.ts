import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router'

/** En el orden de la barra. Ajustes se abre desde la derecha. */
const sections = ['', 'movimientos', 'personas', 'analisis', 'ajustes']

/** Lo que tarda en entrar una pantalla, con margen para que lleguen sus datos. */
const ARRIVAL_MS = 450

/** Qué tan a la derecha está una pantalla: su sección, y dentro de ella, cuánto se entró. */
function placeOf(pathname: string) {
  const [, section = '', ...inside] = pathname.split('/')
  return sections.indexOf(section) + inside.length / 10
}

/** De qué lado entra la pantalla nueva. Cargar no está en ninguno: sale del botón +. */
export function sideOf(from: string, to: string): 'left' | 'right' | undefined {
  const [before, after] = [placeOf(from), placeOf(to)]
  if (before < 0 || after < 0 || before === after) return undefined
  return after > before ? 'right' : 'left'
}

/** Anota de qué lado entra cada pantalla, para que el estilo la mueva desde ahí. */
export function useArrival() {
  const { pathname } = useLocation()
  const last = useRef(pathname)
  // Al volver deslizando el dedo, el teléfono ya la movió: hacerlo otra vez se vería doble.
  const isMovedByPhone = useRef(false)

  useLayoutEffect(() => {
    const note = (event: PopStateEvent) => {
      isMovedByPhone.current = Boolean(event.hasUAVisualTransition)
    }
    // Antes que las rutas, que también lo escuchan.
    window.addEventListener('popstate', note, { capture: true })
    return () => window.removeEventListener('popstate', note, { capture: true })
  }, [])

  useLayoutEffect(() => {
    const side = isMovedByPhone.current ? undefined : sideOf(last.current, pathname)
    last.current = pathname
    isMovedByPhone.current = false
    if (!side) return
    const { dataset } = document.documentElement
    dataset.arriving = side
    const timer = setTimeout(() => delete dataset.arriving, ARRIVAL_MS)
    return () => {
      clearTimeout(timer)
      delete dataset.arriving
    }
  }, [pathname])
}
