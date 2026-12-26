import { IconSearch } from '@tabler/icons-react'
import { Link } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { MonthPicker, useSelectedMonth } from '../month/MonthPicker.tsx'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import buttons from '../shared/buttons.module.css'
import { type Day, formatDay } from '../shared/dates.ts'
import { type SavedTag, tagNames } from '../tags/tags.ts'
import { useOptionalTags } from '../tags/useTags.ts'
import { MonthStatus } from './MonthStatus.tsx'
import { MovementRow } from './MovementRow.tsx'
import styles from './MovementsPage.module.css'
import type { SavedMovement } from './store.ts'
import { useMonth } from './useMonth.ts'

export function MovementsPage({ userId }: { userId: string }) {
  const selected = useSelectedMonth()
  const { month, movements: all } = useMonth(userId, selected)
  // Los fijos que se omitieron ese mes se ven solo en Mes, donde se pueden recuperar.
  const movements = Array.isArray(all) ? all.filter(({ status }) => status !== 'skipped') : all
  const categories = useCategories(userId)
  const tags = useOptionalTags(userId)

  return (
    <Page
      title="Movimientos"
      lead={<MonthPicker selected={selected} shown={month} />}
      actions={
        <Link
          to="/movimientos/buscar"
          state={fromHere}
          className={`${buttons.icon} pressable`}
          aria-label="Buscar en todos los meses"
        >
          <IconSearch aria-hidden="true" />
        </Link>
      }
    >
      {Array.isArray(movements) && movements.length > 0 && Array.isArray(categories) ? (
        <Days movements={movements} categories={categories} tags={tags} />
      ) : (
        <MonthStatus movements={categories === 'error' ? 'error' : movements} />
      )}
    </Page>
  )
}

type DaysProps = { movements: SavedMovement[]; categories: Category[]; tags: SavedTag[] }

function Days({ movements, categories, tags }: DaysProps) {
  const byId = new Map(categories.map((category) => [category.id, category]))
  // Ya vienen ordenados del más nuevo al más viejo, y los grupos conservan ese orden.
  const days = new Map<Day, SavedMovement[]>()
  for (const movement of movements) {
    days.set(movement.date, [...(days.get(movement.date) ?? []), movement])
  }

  return (
    <div className={styles.days}>
      {[...days].map(([day, ofDay]) => (
        <section key={day}>
          <div className={styles.day}>
            <h3>{formatDay(day)}</h3>
            <Spent movements={ofDay} />
          </div>
          <ul>
            {ofDay.map((movement) => (
              <li key={movement.id}>
                <MovementRow
                  movement={movement}
                  category={byId.get(movement.categoryId)}
                  tags={tagNames(tags, movement.tagIds)}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** Lo gastado en el día. Con un solo gasto repetiría el mismo monto. */
function Spent({ movements }: { movements: SavedMovement[] }) {
  const spent = movements.filter(({ kind, status }) => kind === 'expense' && status === 'confirmed')
  if (spent.length < 2) return null
  return (
    <p>
      <span className="visually-hidden">Gastos del día: </span>
      <Amount cents={spent.reduce((sum, { cents }) => sum + cents, 0)} sign="−" />
    </p>
  )
}
