import { IconSettings } from '@tabler/icons-react'
import { type ReactNode, useEffect } from 'react'
import { Link } from 'react-router'
import styles from './Page.module.css'

type PageProps = {
  title: string
  children: ReactNode
}

/** Estructura común de cada pantalla: título, acceso a Ajustes y contenido. */
export function Page({ title, children }: PageProps) {
  useEffect(() => {
    document.title = `${title} · Mango`
  }, [title])

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <h1>{title}</h1>
        <Link to="/ajustes" className={styles.settings} aria-label="Abrir ajustes">
          <IconSettings aria-hidden="true" />
        </Link>
      </header>
      {children}
    </main>
  )
}
