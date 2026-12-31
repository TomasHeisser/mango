import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { monthOf, today } from '../shared/dates.ts'

/** En el orden de la barra. Ajustes se abre desde la derecha. */
const sections = ['', 'movimientos', 'personas', 'analisis', 'ajustes']

/** Lo que tarda en entrar una pantalla, con margen para que lleguen sus datos. */
const ARRIVAL_MS = 450

/** Qué tan a la derecha está una pantalla: su sección, y dentro de ella, cuánto se entró. */
function placeOf(pathname: string) {
  const [, section = '', ...inside] = pathname.split('/')
  return sections.indexOf(section) + inside.length / 10
}

/** Las vistas de Análisis, en el orden en que se ven. */
const views = [null, 'evolucion', 'anual']

/** Dentro de una sección, qué tan a la derecha está lo que se mira: el mes, o la vista. */
function pageOf(search: string) {
  const params = new URLSearchParams(search)
  return [params.get('mes') ?? monthOf(today()), views.indexOf(params.get('vista'))] as const
}

/** Al pasar a otro mes entra desde su lado, igual que al pasar a otra vista. */
export function sideOfPage(from: string, to: string): 'left' | 'right' | undefined {
  const [[monthBefore, viewBefore], [monthAfter, viewAfter]] = [pageOf(from), pageOf(to)]
  if (viewBefore !== viewAfter) return viewAfter > viewBefore ? 'right' : 'left'
  if (monthBefore === monthAfter) return undefined
  return monthAfter > monthBefore ? 'right' : 'left'
}

/** De qué lado entra la pantalla nueva. Cargar no está en ninguno: sale del botón +. */
export function sideOf(from: string, to: string): 'left' | 'right' | undefined {
  const [before, after] = [placeOf(from), placeOf(to)]
  if (before < 0 || after < 0 || before === after) return undefined
  return after > before ? 'right' : 'left'
}

/** Anota de qué lado entra cada pantalla, para que el estilo la mueva desde ahí. */
export function useArrival() {
  const { pathname, search } = useLocation()
  const last = useRef({ pathname, search })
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
    const before = last.current
    const side = isMovedByPhone.current
      ? undefined
      : before.pathname === pathname
        ? sideOfPage(before.search, search)
        : sideOf(before.pathname, pathname)
    last.current = { pathname, search }
    isMovedByPhone.current = false
    if (!side) return
    const { dataset } = document.documentElement
    dataset.arriving = side
    const timer = setTimeout(() => delete dataset.arriving, ARRIVAL_MS)
    return () => {
      clearTimeout(timer)
      delete dataset.arriving
    }
  }, [pathname, search])
}
