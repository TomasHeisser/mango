import type { Category } from '../categories/category.ts'
import { Amount } from '../shared/Amount.tsx'
import {
  type Day,
  formatDay,
  formatMonth,
  type Month,
  monthOf,
  today,
  weekdayOf,
} from '../shared/dates.ts'
import { Heading } from '../shared/Heading.tsx'
import { type SavedTag, tagNames } from '../tags/tags.ts'
import styles from './Days.module.css'
import { MovementRow } from './MovementRow.tsx'
import type { SavedMovement } from './store.ts'

type DaysProps = {
  /** Del más nuevo al más viejo. */
  movements: SavedMovement[]
  categories: Category[]
  tags: SavedTag[]
  /** De varios meses, como en una búsqueda: dice cuándo empieza cada uno, y se vuelve a ella. */
  areResults?: boolean
}

/** Los movimientos por día. El día queda a la izquierda y acompaña mientras se ve lo suyo. */
export function Days({ movements, categories, tags, areResults = false }: DaysProps) {
  const byId = new Map(categories.map((category) => [category.id, category]))
  const days = new Map<Day, SavedMovement[]>()
  for (const movement of movements) {
    days.set(movement.date, [...(days.get(movement.date) ?? []), movement])
  }
  let month: Month | undefined

  return (
    <div className={styles.days}>
      {[...days].map(([day, ofDay]) => {
        const isNewMonth = monthOf(day) !== month
        month = monthOf(day)
        return (
          <section key={day}>
            {areResults && isNewMonth && <Heading>{formatMonth(month)}</Heading>}
            <div className={styles.line}>
              <div className={styles.day} data-today={day === today() || undefined}>
                <h3 className="visually-hidden">{formatDay(day)}</h3>
                <p aria-hidden="true">
                  <strong>{Number(day.slice(8))}</strong>
                  {weekdayOf(day)}
                </p>
              </div>
              <div className={styles.card}>
                <ul>
                  {ofDay.map((movement) => (
                    <li key={movement.id}>
                      <MovementRow
                        movement={movement}
                        category={byId.get(movement.categoryId)}
                        tags={tagNames(tags, movement.tagIds)}
                        isResult={areResults}
                        hasDate={false}
                      />
                    </li>
                  ))}
                </ul>
                <Spent movements={ofDay} />
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}

/** Lo gastado en el día. Con un solo gasto repetiría el mismo monto. */
function Spent({ movements }: { movements: SavedMovement[] }) {
  const spent = movements.filter(({ kind, status }) => kind === 'expense' && status === 'confirmed')
  if (spent.length < 2) return null
  return (
    <p className={styles.total}>
      <span>Gastos del día</span>{' '}
      <Amount cents={spent.reduce((sum, { cents }) => sum + cents, 0)} sign="−" />
    </p>
  )
}
