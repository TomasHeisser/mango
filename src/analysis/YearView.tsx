import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { Link, useSearchParams } from 'react-router'
import type { Category } from '../categories/category.ts'
import type { Market } from '../market/market.ts'
import pickerStyles from '../month/MonthPicker.module.css'
import { type Filters, noFilters } from '../movements/search.ts'
import type { SavedMovement } from '../movements/store.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Amount } from '../shared/Amount.tsx'
import { Disclosure } from '../shared/Disclosure.tsx'
import { formatMonth, type Month, monthNameOf, monthOf, today } from '../shared/dates.ts'
import { Options } from '../shared/fields.tsx'
import { HideButton } from '../shared/HideButton.tsx'
import ledger from '../shared/ledger.module.css'
import type { Currency } from '../shared/money.ts'
import styles from './Analysis.module.css'
import { Difference } from './Difference.tsx'
import { converter, currencyOf, explain, type Unit, unitOptions } from './units.ts'
import { useParam, useUnit } from './useUnit.ts'
import {
  type Comparison,
  type Flows,
  flowsOf,
  summarize,
  type Year,
  type YearSummary,
} from './year.ts'

/** Cuántas categorías se ven de entrada, y cuántas de las que más cambiaron. */
const SHOWN = 8
const SHOWN_CHANGES = 3

type YearViewProps = {
  movements: SavedMovement[]
  categories: Category[]
  market: Market | undefined
}

/** Un año entero: cuánto entró, cuánto se fue y en qué, contra el anterior. */
export function YearView({ movements, categories, market }: YearViewProps) {
  const now = monthOf(today())
  const [unit, setUnit] = useUnit()
  const pick = useYearIn()
  const currency = currencyOf(unit)
  const note = explain(unit, market)
  const flows = flowsOf(movements, converter(unit, market), now)
  if (!flows) {
    return <p className={styles.note}>Acá vas a ver cada año completo, a medida que cargues.</p>
  }

  const { year } = pick(flows)
  const summary = summarize(year, flows, now)
  const names = new Map(categories.map(({ id, name }) => [id, name]))
  const nameOf = (id: string) => names.get(id) ?? 'Sin categoría'

  return (
    <div className={styles.sections}>
      <div className={ledger.page}>
        <div className={styles.controls}>
          <Options legend="Mostrar en" options={unitOptions} value={unit} onChange={setUnit} />
          {note && <p className={styles.note}>{note}</p>}
        </div>
        <Total year={year} summary={summary} currency={currency} now={now} />
        {summary.comparison && (
          <Against year={year} comparison={summary.comparison} unit={unit} now={now} />
        )}
        <Extremes summary={summary} currency={currency} />
      </div>
      <div className={ledger.page}>
        <ByCategory year={year} summary={summary} currency={currency} nameOf={nameOf} />
        {summary.comparison && (
          <Changes comparison={summary.comparison} currency={currency} nameOf={nameOf} />
        )}
      </div>
    </div>
  )
}

/** El año elegido, si tiene datos, o el último. */
function useYearIn() {
  const [chosen] = useParam('anio')
  return (flows: Flows) => {
    const [first, last] = [flows.first.slice(0, 4), flows.last.slice(0, 4)]
    return { first, last, year: chosen && chosen >= first && chosen <= last ? chosen : last }
  }
}

/** Va en el encabezado. */
export function YearPicker({ movements }: { movements: SavedMovement[] }) {
  const [params] = useSearchParams()
  const pick = useYearIn()
  // Qué años hay no depende de cómo se vean los montos.
  const flows = flowsOf(movements, (cents) => cents, monthOf(today()))
  if (!flows) return null
  const { year, first, last } = pick(flows)

  function arrow(by: -1 | 1) {
    const next = String(Number(year) + by)
    // El lugar queda igual, para que el nombre no se mueva al llegar al primero o al último.
    if (next < first || next > last) return <span className={pickerStyles.arrow} />
    const target = new URLSearchParams(params)
    target.set('anio', next)
    const Icon = by < 0 ? IconChevronLeft : IconChevronRight
    return (
      <Link
        to={`?${target}`}
        className={`${pickerStyles.arrow} pressable`}
        aria-label={`Ir a ${next}`}
      >
        <Icon aria-hidden="true" />
      </Link>
    )
  }

  return (
    <div className={pickerStyles.picker}>
      {arrow(-1)}
      <h2 className={pickerStyles.name} aria-live="polite">
        {year}
      </h2>
      {arrow(1)}
    </div>
  )
}

/** `noviembre y diciembre`, o `enero a agosto` si son más. */
function rangeOf(months: Month[]): string {
  const [first, last] = [monthNameOf(months[0] ?? ''), monthNameOf(months.at(-1) ?? '')]
  if (months.length === 1) return first
  return months.length === 2 ? `${first} y ${last}` : `${first} a ${last}`
}

type TotalProps = { year: Year; summary: YearSummary; currency: Currency; now: Month }

function Total({ year, summary, currency, now }: TotalProps) {
  const { net, income, expenses, months, carried } = summary
  const perMonth = (cents: number) => Math.round(cents / months.length / 100) * 100
  const rows: [string, number][] = [
    ['Ingresos', income],
    ['Gastos', expenses],
  ]
  return (
    <>
      <div className={ledger.figure}>
        <div className={ledger.corner}>
          <HideButton />
        </div>
        {net >= 0 ? 'Te quedó' : 'Gastaste de más'}
        <strong>
          <Amount cents={Math.abs(net)} currency={currency} isPrivate />
        </strong>
        {months.length < 12 && `Con datos de ${rangeOf(months)}. `}
        {year === now.slice(0, 4) && 'El año todavía no terminó.'}
      </div>
      <section>
        <ul>
          {rows.map(([name, cents]) => (
            <li key={name} className={ledger.row}>
              <span className={ledger.name}>
                {name}
                {months.length > 1 && (
                  <span className={ledger.details}>
                    <Amount cents={perMonth(cents)} currency={currency} isPrivate /> por mes, en
                    promedio
                  </span>
                )}
              </span>
              <strong>
                <Amount cents={cents} currency={currency} isPrivate />
              </strong>
            </li>
          ))}
        </ul>
      </section>
      {carried > 0 && (
        <p className={styles.note}>
          No cuenta <Amount cents={carried} currency={currency} isPrivate /> que la planilla sumaba
          como ingreso y eran del mes anterior.
        </p>
      )}
    </>
  )
}

type AgainstProps = { year: Year; comparison: Comparison; unit: Unit; now: Month }

/** El año contra el anterior, en los meses que tienen los dos. */
function Against({ year, comparison, unit, now }: AgainstProps) {
  const { months, current, previous } = comparison
  const last = String(Number(year) - 1)
  const currency = currencyOf(unit)
  const rows: [string, number][] = [
    ['Ingresos', current.income - previous.income],
    ['Gastos', current.expenses - previous.expenses],
    ['Neto', current.net - previous.net],
  ]
  return (
    <section className={styles.section}>
      <h2>Contra {last}</h2>
      <ul>
        {rows.map(([name, cents]) => (
          <li key={name} className={ledger.row}>
            <span className={ledger.name}>{name}</span>
            <span>
              <Difference cents={cents} currency={currency} to="" />
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.note}>
        {months.length < 12 && `Compara solo ${rangeOf(months)} de cada año. `}
        {months.includes(now) && `${formatMonth(now).split(' ')[0]} todavía no terminó. `}
        {unit === 'pesos' &&
          'Los pesos de un año y otro no valen lo mismo: para comparar, mirá Con inflación.'}
      </p>
    </section>
  )
}

function Extremes({ summary, currency }: Pick<TotalProps, 'summary' | 'currency'>) {
  const { best, worst, nets } = summary
  const byMonth = new Map(nets.map(({ month, net }) => [month, net]))

  const row = (month: Month, title: string, details?: string) => (
    <li key={month}>
      <Link to={`/?mes=${month}`} state={fromHere} className={`${ledger.row} pressable-row`}>
        <span className={ledger.name}>
          {title}
          {details && <span className={ledger.details}>{details}</span>}
        </span>
        <NetAmount cents={byMonth.get(month) ?? 0} currency={currency} isPrivate />
      </Link>
    </li>
  )

  return (
    <section className={styles.section}>
      <h2>Neto de cada mes</h2>
      {best && worst && (
        <ul>
          {row(best, formatMonth(best), 'El mejor')}
          {row(worst, formatMonth(worst), 'El peor')}
        </ul>
      )}
      <Disclosure summary="Ver todos los meses" isQuiet startsOpen={!best}>
        <ul>{nets.map(({ month }) => row(month, formatMonth(month)))}</ul>
      </Disclosure>
    </section>
  )
}

type NetAmountProps = { cents: number; currency: Currency; isPrivate?: boolean }

const NetAmount = ({ cents, currency, isPrivate = false }: NetAmountProps) => (
  <Amount
    cents={Math.abs(cents)}
    currency={currency}
    isPrivate={isPrivate}
    {...(cents !== 0 && { sign: cents < 0 ? '−' : '+' })}
  />
)

type NameOf = (categoryId: string) => string
type ByCategoryProps = { year: Year; summary: YearSummary; currency: Currency; nameOf: NameOf }

function ByCategory({ year, summary, currency, nameOf }: ByCategoryProps) {
  const { categories, expenses } = summary
  if (categories.length === 0) return <p className={styles.note}>No hay gastos en este año.</p>

  const filters: Filters = {
    ...noFilters,
    status: 'confirmed',
    period: 'custom',
    from: `${year}-01-01`,
    to: `${year}-12-31`,
  }
  const rows = categories.map(({ categoryId, cents }) => (
    <li key={categoryId}>
      <Link
        to="/movimientos/buscar"
        state={{ ...fromHere, filters: { ...filters, categoryId } }}
        className={`${ledger.row} pressable-row`}
      >
        <span className={ledger.name}>
          {nameOf(categoryId)}
          <span className={ledger.details}>{shareOf(cents, expenses)}</span>
        </span>
        <strong>
          <Amount cents={cents} currency={currency} />
        </strong>
      </Link>
    </li>
  ))
  return (
    <section className={styles.section}>
      <h2>Gastos por categoría</h2>
      <ul>{rows.slice(0, SHOWN)}</ul>
      {rows.length > SHOWN && (
        <Disclosure summary={`Ver las otras ${rows.length - SHOWN}`} isQuiet>
          <ul>{rows.slice(SHOWN)}</ul>
        </Disclosure>
      )}
    </section>
  )
}

function shareOf(cents: number, total: number): string {
  const share = Math.round((cents / total) * 100)
  return share < 1 ? 'Menos del 1 % de los gastos' : `${share} % de los gastos`
}

type ChangesProps = { comparison: Comparison; currency: Currency; nameOf: NameOf }

function Changes({ comparison, currency, nameOf }: ChangesProps) {
  const { changes } = comparison
  const up = changes.filter(({ cents, previous }) => cents > previous).slice(0, SHOWN_CHANGES)
  const down = changes
    .filter(({ cents, previous }) => cents < previous)
    .slice(-SHOWN_CHANGES)
    .reverse()

  return [['Lo que más subió', up] as const, ['Lo que más bajó', down] as const].map(
    ([title, list]) =>
      list.length > 0 && (
        <section key={title}>
          <h2>{title}</h2>
          <ul>
            {list.map(({ categoryId, cents, previous }) => (
              <li key={categoryId} className={ledger.row}>
                <span className={ledger.name}>
                  {nameOf(categoryId)}
                  <span className={ledger.details}>
                    De <Amount cents={previous} currency={currency} /> a{' '}
                    <Amount cents={cents} currency={currency} />
                  </span>
                </span>
                <NetAmount cents={cents - previous} currency={currency} />
              </li>
            ))}
          </ul>
        </section>
      ),
  )
}
