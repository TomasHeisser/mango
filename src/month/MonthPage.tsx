import { Link } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { balanceOf, type Closing, openingOf } from '../control/closing.ts'
import { useLocks } from '../control/locks.ts'
import { MonthControl } from '../control/MonthControl.tsx'
import { type Control, useControl } from '../control/useControl.ts'
import { MonthStatus } from '../movements/MonthStatus.tsx'
import { filtersFor } from '../movements/search.ts'
import type { SavedMovement } from '../movements/store.ts'
import { useMonth } from '../movements/useMonth.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { PlansCard } from '../plans/PlansCard.tsx'
import { useRecurring } from '../recurring/useRecurring.ts'
import { Amount } from '../shared/Amount.tsx'
import { type Month, monthOf, today } from '../shared/dates.ts'
import styles from './MonthPage.module.css'
import { MonthPicker, useSelectedMonth } from './MonthPicker.tsx'
import { OpenMonth } from './OpenMonth.tsx'
import { Pending } from './Pending.tsx'
import { type Summary, summarize } from './summary.ts'

export function MonthPage({ userId }: { userId: string }) {
  const selected = useSelectedMonth()
  const { month, movements } = useMonth(userId, selected)
  const categories = useCategories(userId)
  const recurring = useRecurring(userId)
  const control = useControl(userId)
  const locks = useLocks(userId)
  // Sin conexión también se puede abrir un mes: si ya estaba abierto, el servidor no lo repite.
  const list: SavedMovement[] | undefined =
    movements === 'offline' ? [] : Array.isArray(movements) ? movements : undefined

  return (
    <Page title="Mes">
      <MonthPicker selected={selected} shown={month} />
      {list && Array.isArray(recurring) && locks && !locks.isLocked(month) && (
        <OpenMonth userId={userId} month={month} movements={list} recurring={recurring} />
      )}
      {/* Sin la cuenta central se muestra igual el mes: solo falta el saldo. */}
      {list &&
      Array.isArray(categories) &&
      control &&
      locks &&
      hasSomething(list, month, control) ? (
        <div className={styles.columns}>
          <div className={styles.main}>
            <Figures summary={summarize(list)} {...balanceIn(month, control)} />
            {control !== 'error' && (
              <MonthControl
                userId={userId}
                control={control}
                locks={locks}
                month={month}
                net={summarize(list).net}
              />
            )}
            {month === monthOf(today()) && <PlansCard userId={userId} />}
            {list.length === 0 && <MonthStatus movements={movements} />}
          </div>
          <Pending
            key={month}
            userId={userId}
            movements={list.map((movement) => ({
              ...movement,
              // Para reconocerlo en la lista aunque no tenga descripción.
              note: movement.note || nameOf(categories, movement.categoryId),
            }))}
            recurring={Array.isArray(recurring) ? recurring : []}
            isLocked={locks.isLocked(month)}
          />
          <ByCategory month={month} summary={summarize(list)} categories={categories} />
        </div>
      ) : (
        <MonthStatus movements={categories === 'error' ? 'error' : movements} />
      )}
    </Page>
  )
}

/** Un mes abierto se puede controlar aunque todavía no tenga movimientos. */
const hasSomething = (list: SavedMovement[], month: Month, control: Control | 'error') =>
  list.length > 0 || (control !== 'error' && month === control.month && control.closings.length > 0)

function balanceIn(month: Month, control: Control | 'error') {
  if (control === 'error') return { opening: undefined }
  const { closings, movements } = control
  const closing = closings.find(({ id }) => id === month)
  if (closing) return { opening: closing.opening, closing }
  return { opening: openingOf(month, closings, movements)?.cents }
}

type FiguresProps = {
  summary: Summary
  /** Con cuánto empezó el mes. Sin ningún cierre anterior no se sabe. */
  opening: number | undefined
  /** Con qué cerró, si ya está cerrado. */
  closing?: Closing
}

function Figures({ summary, opening, closing }: FiguresProps) {
  const { income, expenses, net, toPay, toCollect, estimate } = summary
  const hasPending = toPay > 0 || toCollect > 0
  const start = opening ?? 0
  return (
    <dl className={styles.figures}>
      <div className={styles.net}>
        <dt>{closing ? 'Cerró con' : opening === undefined ? 'Neto del mes' : 'Deberías tener'}</dt>
        <dd>
          <Amount cents={closing ? balanceOf(closing) : start + net} />
        </dd>
        {opening !== undefined && (
          <>
            <dt className={styles.origin}>Empezaste con</dt>
            <dd className={styles.origin}>
              <Amount cents={opening} />
            </dd>
            <dt className={styles.origin}>Neto</dt>
            <dd className={styles.origin}>
              <Amount cents={net} />
            </dd>
          </>
        )}
        {hasPending && (
          <>
            <dt>Estimado a fin de mes</dt>
            <dd className={styles.estimate}>
              <Amount cents={start + estimate} />
            </dd>
          </>
        )}
      </div>
      <div>
        <dt>Ingresos</dt>
        <dd>
          <Amount cents={income} />
        </dd>
      </div>
      <div>
        <dt>Gastos</dt>
        <dd>
          <Amount cents={expenses} />
        </dd>
      </div>
      {toCollect > 0 && (
        <div>
          <dt>Falta cobrar</dt>
          <dd>
            <Amount cents={toCollect} />
          </dd>
        </div>
      )}
      {toPay > 0 && (
        <div>
          <dt>Falta pagar</dt>
          <dd>
            <Amount cents={toPay} />
          </dd>
        </div>
      )}
    </dl>
  )
}

const nameOf = (categories: Category[], id: string) =>
  categories.find((category) => category.id === id)?.name ?? 'Sin categoría'

type ByCategoryProps = { month: Month; summary: Summary; categories: Category[] }

function ByCategory({ month, summary, categories }: ByCategoryProps) {
  const { byCategory, expenses } = summary
  if (byCategory.length === 0) return null
  return (
    <section>
      <h2>En qué gastaste</h2>
      <ul className={styles.categories}>
        {byCategory.map(({ categoryId, cents }) => (
          <li key={categoryId}>
            <Link
              to="/movimientos/buscar"
              state={{ ...fromHere, filters: filtersFor(month, categoryId) }}
              className="pressable-row"
            >
              <span>{nameOf(categories, categoryId)}</span>
              <span>
                <Amount cents={cents} />
              </span>
              <progress className={styles.bar} value={cents} max={expenses} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
