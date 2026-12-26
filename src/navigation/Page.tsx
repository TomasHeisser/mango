import { IconCloudOff, IconSettings } from '@tabler/icons-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { useUnsynced } from '../shared/unsynced.ts'
import { BackLink, fromHere } from './BackLink.tsx'
import styles from './Page.module.css'
import { useScroll } from './useScroll.ts'

type PageProps = {
  title: string
  /**
   * La sección a la que pertenece una pantalla interna, que siempre muestra Volver. Las demás lo
   * muestran solo si se llegó desde otra pantalla.
   */
  back?: string
  /** Lo que va en lugar del título, como el mes que se mira. El título queda para los lectores. */
  lead?: ReactNode
  /**
   * Algo que se hace y se termina, como cargar un gasto. En el teléfono ocupa toda la pantalla, sin
   * la barra, y se sale con una cruz.
   */
  isTask?: boolean
  /** Los botones de esa pantalla, a la derecha. */
  actions?: ReactNode
  children: ReactNode
}

// Sirve para distinguir un cambio de pantalla de la primera que se abre.
let lastPath: string | undefined

/** Al cambiar de pantalla, el foco va al título: así un lector anuncia dónde se está. */
function useFocusOnTitle() {
  const { pathname } = useLocation()
  const title = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const isChange = lastPath !== undefined && lastPath !== pathname
    lastPath = pathname
    // Si la pantalla ya puso el foco en un campo, se queda ahí.
    const main = title.current?.closest('main')
    if (isChange && !main?.contains(document.activeElement)) {
      title.current?.focus({ preventScroll: true })
    }
  }, [pathname])

  return title
}

/** Estructura común de cada pantalla: título, botones, sincronización y contenido. */
export function Page({ title, back, lead, isTask = false, actions, children }: PageProps) {
  const heading = useFocusOnTitle()
  useScroll()
  const { pathname, state } = useLocation()
  const cameFromApp = Boolean(state?.cameFromApp)
  const hasSettings = pathname === '/' && !cameFromApp
  const isUnsynced = useUnsynced()

  useEffect(() => {
    document.title = `${title} · Mango`
  }, [title])

  return (
    <main className={styles.main} data-task={isTask || undefined}>
      <header className={styles.header}>
        {(back || cameFromApp) && <BackLink to={back ?? '/'} isClose={isTask} />}
        <h1 ref={heading} tabIndex={-1} className={lead ? 'visually-hidden' : undefined}>
          {title}
        </h1>
        {lead}
        <div className={styles.actions}>{actions}</div>
      </header>
      {/* En la computadora está en el menú. En el teléfono, solo en el inicio, y se va al bajar. */}
      {hasSettings && (
        <Link
          to="/ajustes"
          state={fromHere}
          className={`${styles.settings} pressable`}
          aria-label="Abrir ajustes"
        >
          <IconSettings aria-hidden="true" />
        </Link>
      )}
      {isUnsynced && (
        <p className={styles.unsynced}>
          <IconCloudOff aria-hidden="true" size={20} />
          Hay cambios sin sincronizar. Se envían solos al volver la conexión.
        </p>
      )}
      {children}
    </main>
  )
}
