import { Link } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { openingOf } from '../control/closing.ts'
import { MonthControl } from '../control/MonthControl.tsx'
import { useControl } from '../control/useControl.ts'
import { MonthStatus } from '../movements/MonthStatus.tsx'
import { filtersFor } from '../movements/search.ts'
import type { SavedMovement } from '../movements/store.ts'
import { useMonth } from '../movements/useMonth.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { useRecurring } from '../recurring/useRecurring.ts'
import { Amount } from '../shared/Amount.tsx'
import type { Month } from '../shared/dates.ts'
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
  // Sin conexión también se puede abrir un mes: si ya estaba abierto, el servidor no lo repite.
  const list: SavedMovement[] | undefined =
    movements === 'offline' ? [] : Array.isArray(movements) ? movements : undefined

  return (
    <Page title="Mes">
      <MonthPicker selected={selected} shown={month} />
      {list && Array.isArray(recurring) && (
        <OpenMonth userId={userId} month={month} movements={list} recurring={recurring} />
      )}
      {/* Sin la cuenta central se muestra igual el mes: solo falta el saldo. */}
      {list && list.length > 0 && Array.isArray(categories) && control ? (
        <div className={styles.columns}>
          <div className={styles.main}>
            <Figures
              summary={summarize(list)}
              opening={
                control === 'error'
                  ? undefined
                  : openingOf(month, control.closings, control.movements)?.cents
              }
            />
            {control !== 'error' && <MonthControl control={control} month={month} />}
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
          />
          <ByCategory month={month} summary={summarize(list)} categories={categories} />
        </div>
      ) : (
        <MonthStatus movements={categories === 'error' ? 'error' : movements} />
      )}
    </Page>
  )
}

type FiguresProps = {
  summary: Summary
  /** Con cuánto empezó el mes. Sin ningún cierre anterior no se sabe. */
  opening: number | undefined
}

function Figures({ summary, opening }: FiguresProps) {
  const { income, expenses, net, toPay, toCollect, estimate } = summary
  const hasPending = toPay > 0 || toCollect > 0
  const start = opening ?? 0
  return (
    <dl className={styles.figures}>
      <div className={styles.net}>
        <dt>{opening === undefined ? 'Neto del mes' : 'Deberías tener'}</dt>
        <dd>
          <Amount cents={start + net} />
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
              <progress value={cents} max={expenses} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
