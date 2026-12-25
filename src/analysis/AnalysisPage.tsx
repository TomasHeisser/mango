import { Link, useSearchParams } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { useClosings } from '../control/useClosings.ts'
import { useMarket } from '../market/useMarket.ts'
import { watchAll } from '../movements/store.ts'
import { Page } from '../navigation/Page.tsx'
import { useWatched } from '../shared/useWatched.ts'
import styles from './Analysis.module.css'
import { Evolution } from './Evolution.tsx'
import { Months } from './Months.tsx'
import { Salary } from './Salary.tsx'
import { YearView } from './YearView.tsx'

/** Qué se ve está en la dirección, así Volver regresa a lo mismo. */
export function AnalysisPage({ userId }: { userId: string }) {
  const movements = useWatched(watchAll, userId)
  const categories = useCategories(userId)
  const closings = useClosings(userId)
  const market = useMarket()
  const [params] = useSearchParams()
  const view = params.get('vista')

  let content = null
  if (movements === 'error' || categories === 'error' || closings === 'error') {
    content = <p>No pudimos leer tus movimientos. Cerrá Mango y volvé a abrirlo.</p>
  } else if (movements && categories && closings) {
    content =
      view === 'anual' ? (
        <YearView movements={movements} categories={categories} market={market} />
      ) : view === 'evolucion' ? (
        <div className={styles.sections}>
          <Evolution closings={closings} market={market} />
          <Salary userId={userId} movements={movements} categories={categories} market={market} />
        </div>
      ) : (
        <Months movements={movements} categories={categories} market={market} />
      )
  }

  return (
    <Page title="Análisis">
      <nav className={styles.tabs} aria-label="Vistas de Análisis">
        <Tab to="/analisis" isCurrent={view !== 'anual' && view !== 'evolucion'}>
          Meses
        </Tab>
        <Tab to="/analisis?vista=evolucion" isCurrent={view === 'evolucion'}>
          Evolución
        </Tab>
        <Tab to="/analisis?vista=anual" isCurrent={view === 'anual'}>
          Año
        </Tab>
      </nav>
      {content}
    </Page>
  )
}

type TabProps = { to: string; isCurrent: boolean; children: string }

function Tab({ to, isCurrent, children }: TabProps) {
  return (
    <Link
      to={to}
      replace
      className={`${styles.tab} pressable`}
      aria-current={isCurrent ? 'page' : undefined}
    >
      {children}
    </Link>
  )
}
