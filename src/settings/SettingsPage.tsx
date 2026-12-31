import { IconChevronRight } from '@tabler/icons-react'
import { Link } from 'react-router'
import { Account } from '../auth/Account.tsx'
import type { Session } from '../auth/session.ts'
import { startOf } from '../control/closing.ts'
import { useClosings } from '../control/useClosings.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { setShortcuts, useShortcutsOn } from '../navigation/shortcuts.ts'
import { Options } from '../shared/fields.tsx'
import { setTheme, themeOptions, useTheme } from '../shared/theme.ts'
import styles from './SettingsPage.module.css'

const sections = [
  { to: '/ajustes/fijos', name: 'Fijos', details: 'Lo que pagás o cobrás todos los meses' },
  { to: '/ajustes/categorias', name: 'Categorías', details: 'Agregar, renombrar o archivar' },
  { to: '/ajustes/etiquetas', name: 'Etiquetas', details: 'Agrupar gastos, como los de un viaje' },
  { to: '/ajustes/datos', name: 'Datos', details: 'Descargar todo, restaurar o importar' },
]

// Se puede corregir hasta que se cierra el primer mes.
const start = {
  to: '/ajustes/saldo-inicial',
  name: 'Saldo inicial',
  details: 'Con cuánta plata empezaste',
}
const guests = { to: '/ajustes/invitados', name: 'Invitados', details: 'Quiénes pueden usar Mango' }

export function SettingsPage({ session, isAdmin }: { session: Session; isAdmin: boolean }) {
  const theme = useTheme()
  const closings = useClosings(session.userId)
  const hasStart = Array.isArray(closings) && startOf(closings) !== undefined
  const links = [...sections, ...(hasStart ? [start] : []), ...(isAdmin ? [guests] : [])]
  const hasShortcuts = useShortcutsOn()
  return (
    <Page title="Ajustes">
      <nav className={styles.links} aria-label="Ajustes">
        {links.map(({ to, name, details }) => (
          <Link key={to} to={to} state={fromHere} className={`${styles.link} pressable-row`}>
            <span>
              {name}
              <span className={styles.details}>{details}</span>
            </span>
            <IconChevronRight aria-hidden="true" size={20} />
          </Link>
        ))}
      </nav>
      <section className={styles.section}>
        <h2>Apariencia</h2>
        <Options isJoined legend="Tema" options={themeOptions} value={theme} onChange={setTheme} />
        <div className={styles.shortcuts}>
          <Options
            isJoined
            legend="Atajos de teclado"
            options={[
              ['yes', 'Activados'],
              ['no', 'Desactivados'],
            ]}
            value={hasShortcuts ? 'yes' : 'no'}
            onChange={(value) => setShortcuts(value === 'yes')}
          />
          <p>
            <kbd>N</kbd> carga un movimiento y <kbd>/</kbd> abre Buscar.
          </p>
        </div>
      </section>
      <Account session={session} />
    </Page>
  )
}
