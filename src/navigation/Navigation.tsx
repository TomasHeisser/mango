import {
  IconCalendar,
  IconCalendarFilled,
  IconChartBar,
  IconList,
  IconListFilled,
  IconPlus,
  IconSettings,
  IconUsers,
} from '@tabler/icons-react'
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { Glide } from '../shared/Glide.tsx'
import { useArrival } from './arrival.ts'
import styles from './Navigation.module.css'
import { startNew, useShortcutsOn } from './shortcuts.ts'
import { resuming, scrollToTop } from './useScroll.ts'

/** El segundo dibujo es el mismo relleno. Los que no lo traen se rellenan con el estilo. */
const sections = [
  { to: '/', label: 'Mes', Icon: IconCalendar, Full: IconCalendarFilled },
  { to: '/movimientos', label: 'Movimientos', Icon: IconList, Full: IconListFilled },
  { to: '/personas', label: 'Personas', Icon: IconUsers, Full: IconUsers },
  { to: '/analisis', label: 'Análisis', Icon: IconChartBar, Full: IconChartBar },
]

/** Barra inferior en pantallas angostas, solo con dibujos, y menú lateral con nombres en las anchas. */
export function Navigation() {
  const location = useLocation()
  const { pathname, search } = location
  // Análisis vuelve a la vista, el mes y la moneda que se estaban mirando. Mes y Movimientos no: se
  // entra para ver lo de ahora.
  const [analysis, setAnalysis] = useState('')
  useArrival()
  if (pathname === '/analisis' && search !== analysis) setAnalysis(search)
  const { isDebt, state } = startNew(location)
  const hasShortcuts = useShortcutsOn()

  return (
    <nav className={styles.nav} aria-label="Principal">
      <span className={styles.brand}>Mango</span>
      <NavLink
        to="/nuevo"
        state={state}
        className={`${styles.add} pressable`}
        aria-keyshortcuts={hasShortcuts ? 'N' : undefined}
      >
        <IconPlus aria-hidden="true" />
        <span className={styles.addLabel}>{isDebt ? 'Nueva deuda' : 'Nuevo movimiento'}</span>
      </NavLink>
      <div className={styles.sections}>
        <Glide on={pathname} className={styles.glide} />
        {sections.map(({ to, label, Icon, Full }) => (
          // Las pantallas internas marcan su sección. Mes es `/`, que si no coincidiría con todas.
          <NavLink
            key={to}
            to={to === '/analisis' ? { pathname: to, search: analysis } : to}
            state={to === '/analisis' ? resuming : undefined}
            end={to === '/'}
            className={`${styles.link} pressable`}
            onClick={() => pathname === to && scrollToTop()}
          >
            <span className={styles.icon} aria-hidden="true">
              <Icon />
              <Full />
            </span>
            <span className={styles.label}>{label}</span>
          </NavLink>
        ))}
      </div>
      <NavLink to="/ajustes" className={`${styles.link} ${styles.settings} pressable`}>
        <IconSettings aria-hidden="true" />
        Ajustes
      </NavLink>
    </nav>
  )
}
