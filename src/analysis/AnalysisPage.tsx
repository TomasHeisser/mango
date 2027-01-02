import { useState } from 'react'
import { Link, type To, useSearchParams } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { useClosings } from '../control/useClosings.ts'
import { useMarket } from '../market/useMarket.ts'
import { MonthPicker, useSelectedMonth } from '../month/MonthPicker.tsx'
import { watchAll } from '../movements/store.ts'
import { Page } from '../navigation/Page.tsx'
import { useRecurring } from '../recurring/useRecurring.ts'
import { Glide } from '../shared/Glide.tsx'
import { Loading } from '../shared/Loading.tsx'
import { useWatched } from '../shared/useWatched.ts'
import styles from './Analysis.module.css'
import { Evolution } from './Evolution.tsx'
import { Months } from './Months.tsx'
import { Salary } from './Salary.tsx'
import { explain } from './units.ts'
import { useBasis, useUnit } from './useUnit.ts'
import { ViewButton, ViewOptions } from './ViewOptions.tsx'
import { YearPicker, YearView } from './YearView.tsx'

/** Qué se ve está en la dirección, así Volver regresa a lo mismo. */
export function AnalysisPage({ userId }: { userId: string }) {
  const movements = useWatched(watchAll, userId)
  const categories = useCategories(userId)
  const closings = useClosings(userId)
  const recurring = useRecurring(userId)
  const market = useMarket()
  const [params] = useSearchParams()
  const view = params.get('vista')
  const month = useSelectedMonth()
  const [unit] = useUnit()
  const [basis] = useBasis()
  const [isChoosing, setIsChoosing] = useState(false)

  const isMonths = view !== 'anual' && view !== 'evolucion'
  const hasCredit =
    isMonths && Array.isArray(movements) && movements.some(({ purchasedOn }) => purchasedOn)
  // Con las opciones cerradas, esto dice qué se está viendo.
  const notes = [
    explain(unit, market),
    hasCredit && basis === 'bought' && 'Las compras con crédito cuentan cuando se hicieron.',
  ].filter(Boolean)

  // El mes no se ve en las otras vistas, pero sigue elegido para cuando se vuelva.
  const keptMonth = params.get('mes')
  function linkTo(next?: 'evolucion' | 'anual') {
    const target = new URLSearchParams()
    if (next) target.set('vista', next)
    if (keptMonth) target.set('mes', keptMonth)
    return { pathname: '/analisis', search: target.toString() }
  }

  // Lo que se mira va en el encabezado. La evolución abarca todos los meses.
  let lead = view ? null : <MonthPicker selected={month} shown={month} />
  let content = <Loading />
  if (movements === 'error' || categories === 'error' || closings === 'error') {
    content = <p>No pudimos leer tus movimientos. Cerrá Mango y volvé a abrirlo.</p>
  } else if (movements && categories && closings && recurring) {
    if (view === 'anual') lead = <YearPicker movements={movements} />
    content =
      view === 'anual' ? (
        <YearView movements={movements} categories={categories} market={market} />
      ) : view === 'evolucion' ? (
        <div className={styles.sections}>
          <Evolution closings={closings} market={market} />
          <Salary userId={userId} movements={movements} categories={categories} market={market} />
        </div>
      ) : (
        <Months
          movements={movements}
          categories={categories}
          // Sin los fijos la comparación es menos justa, pero sirve igual.
          recurring={recurring === 'error' ? [] : recurring}
          market={market}
        />
      )
  }

  return (
    <Page
      title="Análisis"
      lead={lead}
      actions={<ViewButton isOpen={isChoosing} onToggle={() => setIsChoosing(!isChoosing)} />}
    >
      {isChoosing && <ViewOptions hasCredit={hasCredit} />}
      <nav className={styles.tabs} aria-label="Vistas de Análisis">
        <Glide on={view ?? ''} />
        <Tab to={linkTo()} isCurrent={isMonths}>
          Meses
        </Tab>
        <Tab to={linkTo('evolucion')} isCurrent={view === 'evolucion'}>
          Evolución
        </Tab>
        <Tab to={linkTo('anual')} isCurrent={view === 'anual'}>
          Año
        </Tab>
      </nav>
      {notes.length > 0 && (
        <p className={`${styles.note} ${styles.explained}`}>{notes.join(' ')}</p>
      )}
      {content}
    </Page>
  )
}

type TabProps = { to: To; isCurrent: boolean; children: string }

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
