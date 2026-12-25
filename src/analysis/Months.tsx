import { Link } from 'react-router'
import type { Category } from '../categories/category.ts'
import type { Market } from '../market/market.ts'
import { MonthPicker, useSelectedMonth } from '../month/MonthPicker.tsx'
import { filtersFor } from '../movements/search.ts'
import type { SavedMovement } from '../movements/store.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Amount } from '../shared/Amount.tsx'
import { addMonths, type Month, monthNameOf, monthOf, today } from '../shared/dates.ts'
import { Options } from '../shared/fields.tsx'
import ledger from '../shared/ledger.module.css'
import type { Currency } from '../shared/money.ts'
import styles from './Analysis.module.css'
import { Columns } from './Columns.tsx'
import { type Basis, type Comparison, compareMonth, spendingOf } from './spending.ts'
import { converter, currencyOf, explain, unitOptions } from './units.ts'
import { useParam, useUnit } from './useUnit.ts'

const basisOptions: [Basis, string][] = [
  ['paid', 'Cuando se paga'],
  ['bought', 'Cuando se compra'],
]

type MonthsProps = {
  movements: SavedMovement[]
  categories: Category[]
  market: Market | undefined
}

/** En qué cambió lo que se gastó: contra el mes anterior y contra lo habitual. */
export function Months({ movements, categories, market }: MonthsProps) {
  const month = useSelectedMonth()
  const [unit, setUnit] = useUnit()
  const [by, setBy] = useParam('por')
  const basis: Basis = by === 'bought' ? 'bought' : 'paid'
  const hasCredit = movements.some(({ purchasedOn }) => purchasedOn)

  const spending = spendingOf(movements, basis, converter(unit, market))
  const comparison = compareMonth(spending, month)
  const currency = currencyOf(unit)
  const note = explain(unit, market)
  const isEmpty = comparison.categories.length === 0

  return (
    <>
      <MonthPicker selected={month} shown={month} />
      <div className={styles.sections}>
        <div className={ledger.page}>
          <div className={styles.controls}>
            <Options legend="Mostrar en" options={unitOptions} value={unit} onChange={setUnit} />
            {note && <p className={styles.note}>{note}</p>}
            {hasCredit && (
              <Options
                legend="Contar las compras con crédito"
                options={basisOptions}
                value={basis}
                onChange={setBy}
              />
            )}
          </div>
          <Total month={month} comparison={comparison} currency={currency} />
          <Columns spending={spending} selected={month} currency={currency} />
        </div>
        <div className={ledger.page}>
          {isEmpty ? (
            <p className={styles.note}>No hay gastos en este mes ni en el anterior.</p>
          ) : (
            <ByCategory
              month={month}
              comparison={comparison}
              categories={categories}
              currency={currency}
              // La búsqueda filtra por la fecha en que se paga.
              isLinked={basis === 'paid'}
            />
          )}
        </div>
      </div>
    </>
  )
}

type TotalProps = { month: Month; comparison: Comparison; currency: Currency }

function Total({ month, comparison, currency }: TotalProps) {
  const { cents, previous, average, averaged } = comparison
  const last = monthNameOf(previousOf(month))
  return (
    <div className={ledger.figure}>
      Gastaste
      <strong>
        <Amount cents={cents} currency={currency} />
      </strong>
      {previous !== undefined && average !== undefined && (
        <>
          <Difference cents={cents - previous} currency={currency} to={`que en ${last}`} />
          <br />
          {averaged > 1 && (
            <Difference
              cents={cents - average}
              currency={currency}
              to={`que el promedio de los ${averaged} meses anteriores`}
            />
          )}
        </>
      )}
      {month === monthOf(today()) && (
        <p className={styles.note}>El mes todavía no terminó: estos números van a cambiar.</p>
      )}
    </div>
  )
}

const previousOf = (month: Month) => addMonths(month, -1)

type DifferenceProps = { cents: number; currency: Currency; to: string }

function Difference({ cents, currency, to }: DifferenceProps) {
  if (cents === 0) return <>Lo mismo {to}</>
  return (
    <>
      <Amount cents={Math.abs(cents)} currency={currency} /> {cents > 0 ? 'más' : 'menos'} {to}
    </>
  )
}

type ByCategoryProps = TotalProps & { categories: Category[]; isLinked: boolean }

function ByCategory({ month, comparison, currency, categories, isLinked }: ByCategoryProps) {
  const nameOf = (id: string) => categories.find((one) => one.id === id)?.name ?? 'Sin categoría'
  const last = monthNameOf(previousOf(month))
  return (
    <section>
      <h2>Por categoría</h2>
      <ul>
        {comparison.categories.map(({ categoryId, cents, previous, average }) => {
          const content = (
            <>
              <span className={ledger.name}>
                {nameOf(categoryId)}
                {previous !== undefined && average !== undefined && (
                  <span className={ledger.details}>
                    <span className={styles.past}>
                      En {last} <Amount cents={previous} currency={currency} />
                    </span>{' '}
                    <span className={styles.past}>
                      Promedio <Amount cents={average} currency={currency} />
                    </span>
                  </span>
                )}
              </span>
              <strong>
                <Amount cents={cents} currency={currency} />
              </strong>
            </>
          )
          return (
            <li key={categoryId}>
              {isLinked && cents > 0 ? (
                <Link
                  to="/movimientos/buscar"
                  state={{ ...fromHere, filters: filtersFor(month, categoryId) }}
                  className={`${ledger.row} pressable-row`}
                >
                  {content}
                </Link>
              ) : (
                <div className={ledger.row}>{content}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
