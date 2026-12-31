import { IconDots, IconX } from '@tabler/icons-react'
import { type ReactNode, useId, useState } from 'react'
import { startOfRecent } from '../shared/dates.ts'
import { PLACES, TileButton, Tiles } from '../shared/Tiles.tsx'
import type { Debt, SavedPerson } from './debts.ts'
import { atHand, byUse, countDebts } from './frequent.ts'
import { initialOf } from './initial.ts'

type PeoplePickerProps = {
  legend: ReactNode
  people: SavedPerson[]
  /** De acá sale con quiénes se anota más. Puede llegar después que las personas. */
  debts: Debt[] | undefined
  value: string[]
  /** Avisa a quién se tocó. */
  onToggle: (personId: string) => void
  problem?: string | undefined
}

/** Para elegir a una o a varias, con las más frecuentes primero. El resto, en *Más*. */
export function PeoplePicker(props: PeoplePickerProps) {
  const { legend, people, debts, value, onToggle, problem } = props
  const [isOpen, setIsOpen] = useState(false)
  // Queda como al abrir: los círculos no cambian de lugar mientras se está por tocar uno.
  const [uses, setUses] = useState<Map<string, number>>()
  if (!uses && debts) setUses(countDebts(debts, startOfRecent()))
  const ordered = byUse(people, uses ?? new Map())
  const id = useId()

  return (
    <Tiles
      legend={legend}
      name={`${id}-person`}
      tiles={(isOpen ? ordered : atHand(ordered, value)).map(({ id, name }) => ({
        value: id,
        name,
        icon: initialOf(name),
        tone: 'persona',
      }))}
      value={value}
      onChange={onToggle}
      problem={problem}
    >
      {people.length > PLACES && (
        <TileButton
          name={isOpen ? 'Menos' : 'Más'}
          icon={isOpen ? <IconX size={25} /> : <IconDots size={25} />}
          isOpen={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        />
      )}
    </Tiles>
  )
}
