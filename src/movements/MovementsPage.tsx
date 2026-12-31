import { IconSearch } from '@tabler/icons-react'
import { Link } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { MonthPicker, useSelectedMonth } from '../month/MonthPicker.tsx'
import { summarize } from '../month/summary.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import buttons from '../shared/buttons.module.css'
import { RememberedDisclosure } from '../shared/Disclosure.tsx'
import { type SavedTag, tagNames } from '../tags/tags.ts'
import { useOptionalTags } from '../tags/useTags.ts'
import { Days } from './Days.tsx'
import { MonthStatus } from './MonthStatus.tsx'
import { MovementRow } from './MovementRow.tsx'
import styles from './MovementsPage.module.css'
import { inMonth } from './search.ts'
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
          state={{ ...fromHere, filters: inMonth(month) }}
          className={`${buttons.icon} pressable`}
          aria-label="Buscar"
        >
          <IconSearch aria-hidden="true" />
        </Link>
      }
    >
      {Array.isArray(movements) && movements.length > 0 && Array.isArray(categories) ? (
        <Month movements={movements} categories={categories} tags={tags} />
      ) : (
        <MonthStatus movements={categories === 'error' ? 'error' : movements} />
      )}
    </Page>
  )
}

type MonthProps = { movements: SavedMovement[]; categories: Category[]; tags: SavedTag[] }

/** Lo que salió, lo que todavía falta, plegado, y lo que ya pasó, día por día. */
function Month({ movements, categories, tags }: MonthProps) {
  const pending = movements.filter(({ status }) => status === 'pending').toReversed()
  const past = movements.filter(({ status }) => status !== 'pending')
  return (
    <div className={styles.days}>
      <p className={styles.spent}>
        Salió{' '}
        <strong>
          <Amount cents={summarize(movements).expenses} isPrivate />
        </strong>
      </p>
      {pending.length > 0 && (
        <RememberedDisclosure name="upcoming" summary={<h2>Lo que viene ({pending.length})</h2>}>
          <ul>
            {pending.map((movement) => (
              <li key={movement.id}>
                <MovementRow
                  movement={movement}
                  category={categories.find(({ id }) => id === movement.categoryId)}
                  tags={tagNames(tags, movement.tagIds)}
                  hasDate
                />
              </li>
            ))}
          </ul>
        </RememberedDisclosure>
      )}
      <Days movements={past} categories={categories} tags={tags} />
    </div>
  )
}
