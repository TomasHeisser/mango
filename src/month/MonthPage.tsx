import { Link } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { useMonth } from '../movements/useMonth.ts'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import styles from './MonthPage.module.css'
import { MonthPicker, useSelectedMonth } from './MonthPicker.tsx'
import { type Summary, summarize } from './summary.ts'

export function MonthPage({ userId }: { userId: string }) {
  const month = useSelectedMonth()
  const movements = useMonth(userId, month)
  const categories = useCategories(userId)

  return (
    <Page title="Mes">
      <MonthPicker month={month} />
      {movements === 'error' || categories === 'error' ? (
        <p>No pudimos leer tus movimientos. Cerrá Mango y volvé a abrirlo.</p>
      ) : (
        movements &&
        categories &&
        (movements.length > 0 ? (
          <Totals summary={summarize(movements)} categories={categories} />
        ) : (
          <p>
            Todavía no hay movimientos en este mes. <Link to="/nuevo">Cargar uno</Link>
          </p>
        ))
      )}
    </Page>
  )
}

function Totals({ summary, categories }: { summary: Summary; categories: Category[] }) {
  const { income, expenses, net, byCategory } = summary
  const nameOf = (id: string) => categories.find((category) => category.id === id)?.name

  return (
    <div className={styles.totals}>
      <dl className={styles.figures}>
        <div className={styles.net}>
          <dt>Neto del mes</dt>
          <dd>
            <Amount cents={net} />
          </dd>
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
      </dl>

      {byCategory.length > 0 && (
        <section>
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
      )}
    </div>
  )
}
