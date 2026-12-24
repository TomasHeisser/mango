import {
  IconCalendar,
  IconChartBar,
  IconList,
  IconPlus,
  IconSettings,
  IconUsers,
} from '@tabler/icons-react'
import { NavLink } from 'react-router'
import styles from './Navigation.module.css'

const sections = [
  { to: '/', label: 'Mes', Icon: IconCalendar },
  { to: '/movimientos', label: 'Movimientos', Icon: IconList },
  { to: '/personas', label: 'Personas', Icon: IconUsers },
  { to: '/analisis', label: 'Análisis', Icon: IconChartBar },
]

/** Barra inferior en pantallas angostas y menú lateral en las anchas. */
export function Navigation() {
  return (
    <nav className={styles.nav} aria-label="Principal">
      <span className={styles.brand}>Mango</span>
      <NavLink to="/nuevo" className={`${styles.add} pressable`}>
        <IconPlus aria-hidden="true" />
        <span className={styles.addLabel}>Nuevo movimiento</span>
      </NavLink>
      {sections.map(({ to, label, Icon }) => (
        // Las pantallas internas marcan su sección. Mes es `/`, que si no coincidiría con todas.
        <NavLink key={to} to={to} end={to === '/'} className={`${styles.link} pressable`}>
          <Icon aria-hidden="true" />
          {label}
        </NavLink>
      ))}
      <NavLink to="/ajustes" className={`${styles.link} ${styles.settings} pressable`}>
        <IconSettings aria-hidden="true" />
        Ajustes
      </NavLink>
    </nav>
  )
}
