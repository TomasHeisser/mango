import { IconClock } from '@tabler/icons-react'
import { useState } from 'react'
import { type Category, familyOf, mostUsed } from '../categories/category.ts'
import { iconOf } from '../categories/icons.ts'
import { addMonths, monthOf, today } from '../shared/dates.ts'
import { Heading } from '../shared/Heading.tsx'
import ledger from '../shared/ledger.module.css'
import { forgetSearches, readSearches } from './recentSearches.ts'
import styles from './SearchPage.module.css'
import type { SavedMovement } from './store.ts'

const MAX_CATEGORIES = 6

type SearchStartProps = {
  movements: SavedMovement[]
  categories: Category[]
  onText: (text: string) => void
  onCategory: (id: string) => void
}

/** Lo que se ve antes de buscar: atajos a lo que se busca seguido. */
export function SearchStart({ movements, categories, onText, onCategory }: SearchStartProps) {
  const [recent, setRecent] = useState(readSearches)
  // Los últimos meses: lo que se usaba hace años no es lo que se busca hoy.
  const from = `${addMonths(monthOf(today()), -2)}-01`
  const uses = new Map<string, number>()
  for (const { categoryId, kind, date } of movements) {
    if (kind === 'expense' && date >= from) uses.set(categoryId, (uses.get(categoryId) ?? 0) + 1)
  }
  const usual = mostUsed(categories, uses).slice(0, MAX_CATEGORIES)

  if (recent.length + usual.length === 0) {
    return <p className={styles.start}>Escribí qué buscás, o elegí en Más filtros.</p>
  }
  return (
    <div className={ledger.page}>
      {recent.length > 0 && (
        <section>
          <Heading
            total={
              <button
                type="button"
                className={styles.clear}
                aria-label="Borrar las últimas búsquedas"
                onClick={() => {
                  forgetSearches()
                  setRecent([])
                }}
              >
                Borrar
              </button>
            }
          >
            Últimas búsquedas
          </Heading>
          <ul>
            {recent.map((text) => (
              <li key={text}>
                <button
                  type="button"
                  className={`${ledger.row} pressable-row`}
                  onClick={() => onText(text)}
                >
                  <IconClock aria-hidden="true" size={20} />
                  <span className={ledger.name}>{text}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {usual.length > 0 && (
        <section>
          <Heading>Categorías más usadas</Heading>
          <div className={styles.chips}>
            {usual.map((category) => {
              const Icon = iconOf(category)
              return (
                <button
                  key={category.id}
                  type="button"
                  className={`${styles.usual} pressable`}
                  data-tone={familyOf(category.group)}
                  onClick={() => onCategory(category.id)}
                >
                  <Icon aria-hidden="true" size={20} />
                  {category.name}
                </button>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
