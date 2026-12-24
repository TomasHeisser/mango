import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { MonthStatus } from '../movements/MonthStatus.tsx'
import type { SavedMovement } from '../movements/store.ts'
import { useMonth } from '../movements/useMonth.ts'
import { Page } from '../navigation/Page.tsx'
import { useRecurring } from '../recurring/useRecurring.ts'
import { Amount } from '../shared/Amount.tsx'
import styles from './MonthPage.module.css'
import { MonthPicker, useSelectedMonth } from './MonthPicker.tsx'
import { OpenMonth } from './OpenMonth.tsx'
import { Pending } from './Pending.tsx'
import { type Summary, summarize } from './summary.ts'

export function MonthPage({ userId }: { userId: string }) {
  const month = useSelectedMonth()
  const movements = useMonth(userId, month)
  const categories = useCategories(userId)
  const recurring = useRecurring(userId)
  // Sin conexión también se puede abrir un mes: si ya estaba abierto, el servidor no lo repite.
  const list: SavedMovement[] | undefined =
    movements === 'offline' ? [] : Array.isArray(movements) ? movements : undefined

  return (
    <Page title="Mes">
      <MonthPicker month={month} />
      {list && Array.isArray(recurring) && (
        <OpenMonth userId={userId} month={month} movements={list} recurring={recurring} />
      )}
      {list && list.length > 0 && Array.isArray(categories) ? (
        <>
          <Figures summary={summarize(list)} />
          <Pending
            key={month}
            userId={userId}
            movements={list}
            recurring={Array.isArray(recurring) ? recurring : []}
          />
          <ByCategory summary={summarize(list)} categories={categories} />
        </>
      ) : (
        <MonthStatus movements={categories === 'error' ? 'error' : movements} />
      )}
    </Page>
  )
}

function Figures({ summary }: { summary: Summary }) {
  const { income, expenses, net, toPay, toCollect, estimate } = summary
  const hasPending = toPay > 0 || toCollect > 0
  return (
    <dl className={styles.figures}>
      <div className={styles.net}>
        <dt>Neto del mes</dt>
        <dd>
          <Amount cents={net} />
        </dd>
        {hasPending && (
          <>
            <dt>Estimado a fin de mes</dt>
            <dd className={styles.estimate}>
              <Amount cents={estimate} />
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
      {hasPending && (
        <>
          <div>
            <dt>Falta cobrar</dt>
            <dd>
              <Amount cents={toCollect} />
            </dd>
          </div>
          <div>
            <dt>Falta pagar</dt>
            <dd>
              <Amount cents={toPay} />
            </dd>
          </div>
        </>
      )}
    </dl>
  )
}

function ByCategory({ summary, categories }: { summary: Summary; categories: Category[] }) {
  const { byCategory, expenses } = summary
  const nameOf = (id: string) => categories.find((category) => category.id === id)?.name

  if (byCategory.length === 0) return null
  return (
    <section className={styles.section}>
      <h2>En qué gastaste</h2>
      <ul className={styles.categories}>
        {byCategory.map(({ categoryId, cents }) => (
          <li key={categoryId}>
            <span>{nameOf(categoryId) ?? 'Sin categoría'}</span>
            <span>
              <Amount cents={cents} />
            </span>
            <progress value={cents} max={expenses} aria-hidden="true" />
          </li>
        ))}
      </ul>
    </section>
  )
}
