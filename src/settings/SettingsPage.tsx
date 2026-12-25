import { IconChevronRight } from '@tabler/icons-react'
import { Link } from 'react-router'
import { Account } from '../auth/Account.tsx'
import type { Session } from '../auth/session.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import styles from './SettingsPage.module.css'

const sections = [
  { to: '/ajustes/fijos', name: 'Fijos', details: 'Lo que pagás o cobrás todos los meses' },
  { to: '/ajustes/categorias', name: 'Categorías', details: 'Agregar, renombrar o archivar' },
  { to: '/ajustes/etiquetas', name: 'Etiquetas', details: 'Agrupar gastos, como los de un viaje' },
  { to: '/ajustes/datos', name: 'Tus datos', details: 'Descargar todo, restaurar o importar' },
]

const guests = { to: '/ajustes/invitados', name: 'Invitados', details: 'Quiénes pueden usar Mango' }

export function SettingsPage({ session, isAdmin }: { session: Session; isAdmin: boolean }) {
  return (
    <Page title="Ajustes">
      <nav className={styles.links} aria-label="Ajustes">
        {(isAdmin ? [...sections, guests] : sections).map(({ to, name, details }) => (
          <Link key={to} to={to} state={fromHere} className={`${styles.link} pressable-row`}>
            <span>
              {name}
              <span className={styles.details}>{details}</span>
            </span>
            <IconChevronRight aria-hidden="true" size={20} />
          </Link>
        ))}
      </nav>
      <Account session={session} />
    </Page>
  )
}
