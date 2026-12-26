import { IconChevronRight } from '@tabler/icons-react'
import { Link } from 'react-router'
import { CategoryBadge } from '../categories/CategoryBadge.tsx'
import type { Category } from '../categories/category.ts'
import type { Market } from '../market/market.ts'
import { useSelectedMonth } from '../month/MonthPicker.tsx'
import { filtersFor } from '../movements/search.ts'
import type { SavedMovement } from '../movements/store.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import type { SavedRecurring } from '../recurring/recurring.ts'
import { Amount } from '../shared/Amount.tsx'
import { addMonths, type Month, monthNameOf, today } from '../shared/dates.ts'
import { Heading } from '../shared/Heading.tsx'
import { HideButton } from '../shared/HideButton.tsx'
import ledger from '../shared/ledger.module.css'
import type { Currency } from '../shared/money.ts'
import styles from './Analysis.module.css'
import { Columns } from './Columns.tsx'
import { Difference } from './Difference.tsx'
import { type Comparison, compareMonth, dayToCompare, spendingOf } from './spending.ts'
import { converter, currencyOf } from './units.ts'
import { useBasis, useUnit } from './useUnit.ts'

type MonthsProps = {
  movements: SavedMovement[]
  categories: Category[]
  recurring: SavedRecurring[]
  market: Market | undefined
}

/** En qué cambió lo que se gastó: contra el mes anterior y contra lo habitual. */
export function Months({ movements, categories, recurring, market }: MonthsProps) {
  const month = useSelectedMonth()
  const [unit] = useUnit()
  const [basis] = useBasis()

  const convert = converter(unit, market)
  const spending = spendingOf(movements, basis, convert)
  const day = dayToCompare(month, today())
  const fixed = new Set(
    recurring.filter(({ kind }) => kind === 'expense').map(({ categoryId }) => categoryId),
  )
  const soFar = day ? { spending: spendingOf(movements, basis, convert, day), fixed } : undefined
  const comparison = compareMonth(spending, month, soFar)
  const currency = currencyOf(unit)
  const isEmpty = comparison.categories.length === 0

  return (
    <div className={styles.sections}>
      <div className={ledger.page}>
        <Total month={month} day={day} comparison={comparison} currency={currency} />
        <Columns spending={spending} selected={month} currency={currency} />
      </div>
      <div className={ledger.page}>
        {isEmpty ? (
          <p className={styles.note}>No hay gastos en este mes ni en el anterior.</p>
        ) : (
          <ByCategory
            month={month}
            day={day}
            fixed={fixed}
            comparison={comparison}
            categories={categories}
            currency={currency}
            // La búsqueda filtra por la fecha en que se paga.
            isLinked={basis === 'paid'}
          />
        )}
      </div>
    </div>
  )
}

type TotalProps = {
  month: Month
  /** Hasta qué día se compara, si el mes no terminó. */
  day: number | undefined
  comparison: Comparison
  currency: Currency
}

function Total({ month, day, comparison, currency }: TotalProps) {
  const { cents, compared, previous, average, averaged } = comparison
  const last = monthNameOf(previousOf(month))
  const amount = (value: number) => <Amount cents={value} currency={currency} isPrivate />
  const rows: [name: string, cents: number][] = []
  if (previous !== undefined) rows.push([last.charAt(0).toUpperCase() + last.slice(1), previous])
  if (average !== undefined && averaged > 1) rows.push([`Promedio de ${averaged} meses`, average])

  return (
    <>
      <div className={ledger.figure}>
        <div className={ledger.corner}>
          <HideButton />
        </div>
        {day ? `Gastaste hasta el ${day}` : 'Gastaste'}
        <strong>{amount(cents)}</strong>
      </div>
      {rows.length > 0 && (
        <section>
          <Heading total={day && amount(compared)}>
            {day ? 'En el día a día' : 'Contra lo habitual'}
          </Heading>
          <ul>
            {rows.map(([name, before]) => (
              <li key={name} className={ledger.row}>
                <span className={ledger.name}>
                  {name}
                  <span className={ledger.details}>
                    {amount(before)}
                    {day && ` al día ${day}`}
                  </span>
                </span>
                <span className={styles.change}>
                  <Difference cents={compared - before} currency={currency} />
                </span>
              </li>
            ))}
          </ul>
          {day && (
            <p className={styles.note}>
              Hasta el día {day} de cada mes y sin las categorías de tus fijos.
            </p>
          )}
        </section>
      )}
    </>
  )
}

const previousOf = (month: Month) => addMonths(month, -1)

type ByCategoryProps = TotalProps & {
  fixed: Set<string>
  categories: Category[]
  isLinked: boolean
}

function ByCategory(props: ByCategoryProps) {
  const { month, day, fixed, comparison, currency, categories, isLinked } = props
  const nameOf = (id: string) => categories.find((one) => one.id === id)?.name ?? 'Sin categoría'
  const last = monthNameOf(previousOf(month))
  return (
    <section>
      <h2>Gastos por categoría</h2>
      <ul>
        {comparison.categories.map(({ categoryId, cents, previous, average }) => {
          const content = (
            <>
              <CategoryBadge category={categories.find(({ id }) => id === categoryId)} />
              <span className={ledger.name}>
                {nameOf(categoryId)}
                {previous !== undefined && average !== undefined && (
                  <span className={ledger.details}>
                    <span className={styles.past}>
                      {day && !fixed.has(categoryId) ? `Al ${day} de` : 'En'} {last}{' '}
                      <Amount cents={previous} currency={currency} />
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
                  <IconChevronRight aria-hidden="true" size={20} />
                </Link>
              ) : (
                <div className={`${ledger.row} ${isLinked ? styles.still : ''}`}>{content}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
