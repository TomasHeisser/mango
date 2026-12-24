import { Link } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { MonthPicker, useSelectedMonth } from '../month/MonthPicker.tsx'
import { Page } from '../navigation/Page.tsx'
import { type Day, formatDay, monthOf } from '../shared/dates.ts'
import { formatMoney } from '../shared/money.ts'
import styles from './MovementsPage.module.css'
import type { SavedMovement } from './store.ts'
import { useMonth } from './useMonth.ts'

export function MovementsPage({ userId }: { userId: string }) {
  const month = useSelectedMonth()
  const movements = useMonth(userId, month)
  const categories = useCategories(userId)

  return (
    <Page title="Movimientos">
      <MonthPicker month={month} />
      {movements === 'error' || categories === 'error' ? (
        <p>No pudimos leer tus movimientos. Cerrá Mango y volvé a abrirlo.</p>
      ) : (
        movements &&
        categories &&
        (movements.length > 0 ? (
          <Days movements={movements} categories={categories} />
        ) : (
          <p>
            Todavía no hay movimientos en este mes. <Link to="/nuevo">Cargar uno</Link>
          </p>
        ))
      )}
    </Page>
  )
}

type DaysProps = { movements: SavedMovement[]; categories: Category[] }

function Days({ movements, categories }: DaysProps) {
  const names = new Map(categories.map(({ id, name }) => [id, name]))
  // Ya vienen ordenados del más nuevo al más viejo, y los grupos conservan ese orden.
  const days = new Map<Day, SavedMovement[]>()
  for (const movement of movements) {
    days.set(movement.date, [...(days.get(movement.date) ?? []), movement])
  }

  return (
    <div className={styles.days}>
      {[...days].map(([day, ofDay]) => (
        <section key={day}>
          <h3>{formatDay(day)}</h3>
          <ul>
            {ofDay.map((movement) => (
              <li key={movement.id}>
                <Row movement={movement} category={names.get(movement.categoryId)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Row({
  movement,
  category = 'Sin categoría',
}: {
  movement: SavedMovement
  category?: string
}) {
  const { id, kind, cents, date, note, method, status, unsynced } = movement
  const details = [
    note && category,
    method === 'cash' && 'Efectivo',
    status === 'pending' && 'Pendiente',
    unsynced && 'Sin sincronizar',
  ].filter(Boolean)

  return (
    <Link to={`/movimientos/${id}?mes=${monthOf(date)}`} className={styles.row}>
      <span className={styles.name}>{note || category}</span>
      <span className={styles.amount}>
        {kind === 'expense' ? '−' : '+'}
        {formatMoney(cents)}
      </span>
      {details.length > 0 && <span className={styles.details}>{details.join(' · ')}</span>}
    </Link>
  )
}
