import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router'
import { usePane } from './pane.ts'

/** Hasta dónde se había bajado en cada pantalla visitada, y la última vez en cada dirección. */
const positions = new Map<string, number>()

/** El `state` de un enlace que vuelve a una pantalla donde se la había dejado. */
export const resuming = { resume: true }

/** Cuánto se espera a que lleguen los datos para volver al lugar. */
const PATIENCE_MS = 1000

/**
 * Una pantalla nueva empieza desde arriba, y al volver se queda donde estaba. El navegador lo intenta
 * antes de que la lista tenga sus datos, cuando todavía no hay a dónde bajar.
 */
export function useScroll() {
  const { key, pathname, state } = useLocation()
  const isOwn = usePane().place !== 'detail'

  // biome-ignore lint/correctness/useExhaustiveDependencies: cambiar de mes no cambia de pantalla.
  useLayoutEffect(() => {
    // En la computadora, el detalle tiene su propio desplazamiento.
    if (!isOwn) return
    // Cada visita tiene su clave: si ya hay una posición con esa, es que se está volviendo.
    const before = positions.get(key) ?? (state?.resume && positions.get(pathname))
    return scrollWhenReady(before || 0)
  }, [pathname])

  useLayoutEffect(() => {
    if (!isOwn) return
    const remember = () => {
      positions.set(key, window.scrollY)
      positions.set(pathname, window.scrollY)
    }
    window.addEventListener('scroll', remember, { passive: true })
    return () => window.removeEventListener('scroll', remember)
  }, [key, pathname, isOwn])
}

/** Baja en cuanto el contenido alcanza, salvo que mientras tanto se empiece a usar la pantalla. */
function scrollWhenReady(target: number) {
  const reach = () => {
    if (window.scrollY !== target) window.scrollTo(0, target)
    return Math.abs(window.scrollY - target) <= 1
  }
  if (reach()) return

  const stop = () => {
    observer.disconnect()
    clearTimeout(timer)
    for (const type of ['pointerdown', 'wheel', 'keydown']) window.removeEventListener(type, stop)
  }
  const observer = new ResizeObserver(() => reach() && stop())
  observer.observe(document.body)
  const timer = setTimeout(stop, PATIENCE_MS)
  for (const type of ['pointerdown', 'wheel', 'keydown']) window.addEventListener(type, stop)
  return stop
}

/** Sube al principio, sin desplazamiento si se prefiere menos movimiento. */
export function scrollToTop() {
  if (window.scrollY === 0) return
  const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: isCalm ? 'instant' : 'smooth' })
}
