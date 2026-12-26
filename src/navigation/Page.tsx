import { IconCloudOff, IconEye, IconEyeOff, IconSettings } from '@tabler/icons-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { toggleHiddenAmounts, useHiddenAmounts } from '../shared/hiddenAmounts.ts'
import { useUnsynced } from '../shared/unsynced.ts'
import { BackLink } from './BackLink.tsx'
import styles from './Page.module.css'
import { useScroll } from './useScroll.ts'

type PageProps = {
  title: string
  /** La sección a la que pertenece una pantalla interna. Con esto aparece Volver. */
  back?: string
  /** Lo que va en lugar del título, como el mes que se mira. El título queda para los lectores. */
  lead?: ReactNode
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
export function Page({ title, back, lead, actions, children }: PageProps) {
  const heading = useFocusOnTitle()
  useScroll()
  const { pathname } = useLocation()
  const isHidden = useHiddenAmounts()
  const isUnsynced = useUnsynced()

  useEffect(() => {
    document.title = `${title} · Mango`
  }, [title])

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        {back && <BackLink to={back} />}
        <h1 ref={heading} tabIndex={-1} className={lead ? 'visually-hidden' : undefined}>
          {title}
        </h1>
        {lead}
        <div className={styles.actions}>
          {actions}
          <button
            type="button"
            className={styles.action}
            aria-label={isHidden ? 'Mostrar montos' : 'Ocultar montos'}
            onClick={toggleHiddenAmounts}
          >
            {isHidden ? <IconEyeOff aria-hidden="true" /> : <IconEye aria-hidden="true" />}
          </button>
          {/* En la computadora está en el menú. En el teléfono, solo en el inicio. */}
          {pathname === '/' && (
            <Link
              to="/ajustes"
              className={`${styles.action} ${styles.settings} pressable`}
              aria-label="Abrir ajustes"
            >
              <IconSettings aria-hidden="true" />
            </Link>
          )}
        </div>
      </header>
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
