import { useId, useState } from 'react'
import type { Kind } from '../movements/movement.ts'
import { Disclosure } from '../shared/Disclosure.tsx'
import { Options } from '../shared/fields.tsx'
import styles from './CategoryPicker.module.css'
import { type Category, groups, mostUsed, selectable } from './category.ts'

type CategoryPickerProps = {
  categories: Category[]
  kind: Kind
  value: string
  onChange: (id: string) => void
  /** Cuántas veces se usó cada una, para mostrar primero las habituales. */
  uses?: Map<string, number>
  /** La que se propone según la descripción. Llega ya marcada en `value`. */
  suggested?: string | undefined
  problem?: string
}

// Con menos que estas a la vista, conviene mostrar todas.
const ENOUGH_FREQUENT = 4
// Las que entran en la pantalla sin agruparlas.
const FEW = 8

const toOptions = (categories: Category[]) =>
  categories.map(({ id, name }): [string, string] => [id, name])

/** Primero las más usadas; las demás, agrupadas y plegadas para que el formulario quede corto. */
export function CategoryPicker(props: CategoryPickerProps) {
  const { categories, kind, value, onChange, uses = new Map(), suggested, problem } = props
  const name = useId()
  // La que ya tenía el movimiento, o la última sugerida, queda a la vista aunque se elija otra.
  const [pinned, setPinned] = useState(value)
  if (suggested && suggested !== pinned) setPinned(suggested)
  const all = selectable(categories, kind, pinned)
  const used = mostUsed(all, uses)
  const frequent = all.length <= FEW ? [...new Set([...used, ...all])] : used
  const current = all.find(({ id }) => id === pinned)
  if (current && !frequent.includes(current)) frequent.unshift(current)
  const rest = all.filter((category) => !frequent.includes(category))
  const shared = { value, onChange, name }

  return (
    <div className={styles.picker} data-invalid={Boolean(problem)}>
      <Options
        legend="Categoría"
        hint={suggested && 'sugerida'}
        options={toOptions(frequent)}
        problem={problem}
        {...shared}
      />
      {rest.length > 0 && (
        <Disclosure
          summary={frequent.length > 0 ? 'Más categorías' : 'Todas las categorías'}
          startsOpen={!current && frequent.length < ENOUGH_FREQUENT}
        >
          <div className={styles.groups}>
            {groups.map(([group, title]) => {
              const ofGroup = rest.filter((category) => category.group === group)
              return (
                ofGroup.length > 0 && (
                  <Options key={group} legend={title} options={toOptions(ofGroup)} {...shared} />
                )
              )
            })}
          </div>
        </Disclosure>
      )}
    </div>
  )
}
