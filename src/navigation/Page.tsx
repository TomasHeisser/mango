import { IconCloudOff, IconEye, IconEyeOff, IconSettings } from '@tabler/icons-react'
import { type ReactNode, useEffect } from 'react'
import { Link } from 'react-router'
import { toggleHiddenAmounts, useHiddenAmounts } from '../shared/hiddenAmounts.ts'
import { useUnsynced } from '../shared/unsynced.ts'
import styles from './Page.module.css'

type PageProps = {
  title: string
  children: ReactNode
}

/** Estructura común de cada pantalla: título, acceso a Ajustes, sincronización y contenido. */
export function Page({ title, children }: PageProps) {
  const isHidden = useHiddenAmounts()
  const isUnsynced = useUnsynced()

  useEffect(() => {
    document.title = `${title} · Mango`
  }, [title])

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <h1>{title}</h1>
        <button
          type="button"
          className={styles.action}
          aria-label={isHidden ? 'Mostrar montos' : 'Ocultar montos'}
          onClick={toggleHiddenAmounts}
        >
          {isHidden ? <IconEyeOff aria-hidden="true" /> : <IconEye aria-hidden="true" />}
        </button>
        <Link
          to="/ajustes"
          className={`${styles.action} ${styles.settings}`}
          aria-label="Abrir ajustes"
        >
          <IconSettings aria-hidden="true" />
        </Link>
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
