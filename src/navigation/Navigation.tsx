import {
  IconCalendar,
  IconChartBar,
  IconList,
  IconPlus,
  IconSettings,
  IconUsers,
} from '@tabler/icons-react'
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { fromHere } from './BackLink.tsx'
import styles from './Navigation.module.css'
import { resuming, scrollToTop } from './useScroll.ts'
import { useShrink } from './useShrink.ts'

const sections = [
  { to: '/', label: 'Mes', Icon: IconCalendar },
  { to: '/movimientos', label: 'Movimientos', Icon: IconList },
  { to: '/personas', label: 'Personas', Icon: IconUsers },
  { to: '/analisis', label: 'Análisis', Icon: IconChartBar },
]

/** Barra inferior en pantallas angostas y menú lateral en las anchas. */
export function Navigation() {
  const { pathname, search, state } = useLocation()
  // Análisis vuelve a la vista, el mes y la moneda que se estaban mirando. Mes y Movimientos no: se
  // entra para ver lo de ahora.
  const [analysis, setAnalysis] = useState('')
  const isSmall = useShrink()
  if (pathname === '/analisis' && search !== analysis) setAnalysis(search)

  return (
    <nav className={styles.nav} aria-label="Principal" data-small={isSmall || undefined}>
      <span className={styles.brand}>Mango</span>
      <NavLink
        to="/nuevo"
        // Se carga algo y se sigue con lo que se estaba mirando.
        state={pathname === '/nuevo' ? state : fromHere}
        className={`${styles.add} pressable`}
      >
        <IconPlus aria-hidden="true" />
        <span className={styles.addLabel}>Nuevo movimiento</span>
      </NavLink>
      {sections.map(({ to, label, Icon }) => (
        // Las pantallas internas marcan su sección. Mes es `/`, que si no coincidiría con todas.
        <NavLink
          key={to}
          to={to === '/analisis' ? { pathname: to, search: analysis } : to}
          state={to === '/analisis' ? resuming : undefined}
          end={to === '/'}
          className={`${styles.link} pressable`}
          onClick={() => pathname === to && scrollToTop()}
        >
          <Icon aria-hidden="true" />
          <span className={styles.label}>{label}</span>
        </NavLink>
      ))}
      <NavLink to="/ajustes" className={`${styles.link} ${styles.settings} pressable`}>
        <IconSettings aria-hidden="true" />
        Ajustes
      </NavLink>
    </nav>
  )
}
