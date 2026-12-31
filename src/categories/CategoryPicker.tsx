import { IconLayoutGrid, IconX } from '@tabler/icons-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { Kind } from '../movements/movement.ts'
import { PLACES, type Tile, TileButton, Tiles } from '../shared/Tiles.tsx'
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
  problem?: string
}

const toTile = (category: Category): Tile => {
  const Icon = iconOf(category)
  return {
    value: category.id,
    name: category.name,
    icon: <Icon size={25} />,
    tone: familyOf(category.group),
  }
}

/**
 * Las que están a la vista: las más usadas, y la elegida aunque no sea una de ellas. En ese caso ocupa el
 * último lugar: las demás no se corren mientras se está por tocar una.
 */
function atHand(all: Category[], uses: Map<string, number>, value: string) {
  if (all.length <= PLACES) return all
  const first = [...new Set([...mostUsed(all, uses), ...all])].slice(0, PLACES - 1)
  const chosen = all.find(({ id }) => id === value)
  return !chosen || first.includes(chosen) ? first : [...first.slice(0, -1), chosen]
}

export function CategoryPicker(props: CategoryPickerProps) {
  const { categories, kind, value, onChange, uses = new Map(), problem } = props
  const name = useId()
  // La que ya tenía el movimiento sigue disponible aunque se elija otra.
  const [pinned] = useState(value)
  const all = selectable(categories, kind, pinned)
  const shown = atHand(all, uses, value)
  const rest = all.filter((category) => !shown.includes(category))
  const [isOpen, setIsOpen] = useState(false)
  const isPointer = useRef(false)
  const picker = useRef<HTMLDivElement>(null)
  const shared = { value, onChange: choose, name }

  function choose(id: string) {
    onChange(id)
    // Con las flechas del teclado se pasa por varias antes de llegar a la que se busca.
    if (isPointer.current) setIsOpen(false)
  }

  // La elegida en Todas pasó a estar a la vista: el foco va con ella.
  const wasOpen = useRef(isOpen)
  useEffect(() => {
    if (wasOpen.current && !isOpen && document.activeElement === document.body) {
      picker.current?.querySelector<HTMLInputElement>(':checked')?.focus({ preventScroll: true })
    }
    wasOpen.current = isOpen
  }, [isOpen])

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
      <Tiles
        legend={<span className="visually-hidden">Categoría</span>}
        tiles={shown.map(toTile)}
        problem={problem}
        {...shared}
      >
        {rest.length > 0 && (
          <TileButton
            name={isOpen ? 'Menos' : 'Todas'}
            icon={isOpen ? <IconX size={25} /> : <IconLayoutGrid size={25} />}
            isOpen={isOpen}
            onClick={() => setIsOpen(!isOpen)}
          />
        )}
      </Tiles>
      {isOpen &&
        groups.map(([group, title]) => {
          const ofGroup = rest.filter((category) => category.group === group)
          return (
            ofGroup.length > 0 && (
              <Tiles key={group} legend={title} tiles={ofGroup.map(toTile)} {...shared} />
            )
          )
        })}
    </div>
  )
}
