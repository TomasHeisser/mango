import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type Location, Routes, useLocation } from 'react-router'
import styles from './Panes.module.css'
import { PaneContext } from './pane.ts'
import { useIsWide } from './useIsWide.ts'

const isDetail = (pathname: string) =>
  pathname === '/nuevo' || /^\/(personas|movimientos(?!\/buscar))\/./.test(pathname)

const sectionOf = (pathname: string) => pathname.split('/')[1]

/** Las listas que en la computadora dejan un lugar para el detalle, aunque no haya nada abierto. */
const empty: Record<string, string> = {
  '/movimientos': 'Elegí un movimiento para verlo o corregirlo.',
  '/movimientos/buscar': 'Elegí un resultado para verlo o corregirlo.',
  '/personas': 'Elegí una persona para ver su cuenta.',
}

/** La lista que va al lado de un detalle: la última que se vio, si es de esa sección. */
function listFor(location: Location, last: Location): Location {
  const { pathname, search } = location
  const isNew = pathname === '/nuevo'
  // Al cargar algo sigue a la vista lo que se estaba mirando, sea lo que sea.
  if (!isDetail(last.pathname) && (isNew || sectionOf(last.pathname) === sectionOf(pathname))) {
    return last
  }
  const path = isNew ? '/' : `/${sectionOf(pathname)}`
  return { ...location, pathname: path, search: isNew ? '' : search, state: null, key: path }
}

/**
 * Las pantallas. En la computadora, el detalle se abre al lado de su lista; en el teléfono, la
 * reemplaza. Son las mismas direcciones, así que Volver y los enlaces funcionan igual en los dos.
 */
export function Panes({ children }: { children: ReactNode }) {
  const location = useLocation()
  const isWide = useIsWide()
  const [last, setLast] = useState(location)
  const { pathname } = location
  if (!isDetail(pathname) && last !== location) setLast(location)

  const isOpen = isWide && isDetail(pathname)
  const list = isOpen ? listFor(location, last) : location
  const hint = isWide && !isOpen ? empty[pathname] : undefined
  const isSplit = isOpen || hint !== undefined
  useReturnToRow(isOpen ? pathname : undefined)

  return (
    <div className={isSplit ? styles.split : undefined} data-split={isSplit || undefined}>
      <PaneContext
        value={isSplit ? { place: 'list', openPath: isOpen ? pathname : undefined } : {}}
      >
        <Routes location={list}>{children}</Routes>
      </PaneContext>
      {isOpen && (
        // Con otra clave, cada detalle empieza de cero.
        <div key={pathname} className={styles.detail}>
          <PaneContext value={{ place: 'detail' }}>
            <Routes>{children}</Routes>
          </PaneContext>
        </div>
      )}
      {hint && (
        <div className={styles.detail}>
          <p className={styles.hint}>
            {hint}
            <span className={styles.keys}>
              <kbd>↑</kbd> <kbd>↓</kbd> para recorrerlos y <kbd>Esc</kbd> para cerrar
            </span>
          </p>
        </div>
      )}
    </div>
  )
}

/** Al cerrar un detalle, el foco vuelve a su fila: desde ahí se sigue con el teclado. */
function useReturnToRow(openPath: string | undefined) {
  const previous = useRef<string>(undefined)
  useEffect(() => {
    const closed = previous.current
    previous.current = openPath
    if (!closed || openPath || document.activeElement !== document.body) return
    document
      .querySelector<HTMLElement>(`[data-split] [data-row="${CSS.escape(closed)}"]`)
      ?.focus({ preventScroll: true })
  }, [openPath])
}
