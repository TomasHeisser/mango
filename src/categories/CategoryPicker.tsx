import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import type { Kind } from '../movements/movement.ts'
import { Disclosure } from '../shared/Disclosure.tsx'
import fields from '../shared/fields.module.css'
import { Options } from '../shared/fields.tsx'
import { CategoryBadge } from './CategoryBadge.tsx'
import styles from './CategoryPicker.module.css'
import { type Category, familyOf, groups, mostUsed, selectable } from './category.ts'
import { iconOf } from './icons.ts'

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
  categories.map((category): [string, ReactNode] => {
    const Icon = iconOf(category)
    return [
      category.id,
      <span key={category.id} className={styles.option} data-tone={familyOf(category.group)}>
        <Icon aria-hidden="true" size={18} />
        {category.name}
      </span>,
    ]
  })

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
  const shared = { value, onChange: choose, name }

  // Una vez elegida, las demás solo ocupan lugar. La sugerida queda entre las otras, para compararla.
  const [isOpen, setIsOpen] = useState(!value || Boolean(suggested))
  const isPointer = useRef(false)
  const picker = useRef<HTMLDivElement>(null)
  const change = useRef<HTMLButtonElement>(null)
  const chosen = categories.find(({ id }) => id === value)
  const isCollapsed = !isOpen && chosen !== undefined
  const wasOpen = useRef(!isCollapsed)

  function choose(id: string) {
    onChange(id)
    // Con las flechas del teclado se pasa por varias antes de llegar a la que se busca.
    if (isPointer.current) setIsOpen(false)
  }

  useEffect(() => {
    // Lo que se tocó ya no está: el foco sigue en lo que ocupa su lugar.
    if (wasOpen.current && isCollapsed) change.current?.focus({ preventScroll: true })
    if (!wasOpen.current && !isCollapsed) {
      picker.current?.querySelector<HTMLInputElement>(':checked')?.focus({ preventScroll: true })
    }
    wasOpen.current = !isCollapsed
  }, [isCollapsed])

  if (isCollapsed) {
    return (
      <div className={styles.picker}>
        <span className={fields.label}>Categoría</span>
        <div className={styles.chosen}>
          <CategoryBadge category={chosen} />
          <span className={styles.name}>{chosen.name}</span>
          <button
            ref={change}
            type="button"
            className={styles.change}
            aria-label={`Cambiar la categoría, ${chosen.name}`}
            onClick={() => setIsOpen(true)}
          >
            Cambiar
          </button>
        </div>
      </div>
    )
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: solo distingue si se elige tocando o con el teclado.
    <div
      ref={picker}
      className={styles.picker}
      data-invalid={Boolean(problem)}
      onPointerDown={() => {
        isPointer.current = true
      }}
      onKeyDown={() => {
        isPointer.current = false
      }}
    >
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
