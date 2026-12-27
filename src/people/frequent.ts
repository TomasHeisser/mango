import type { Day } from '../shared/dates.ts'
import { PLACES } from '../shared/Tiles.tsx'
import type { Debt, SavedPerson } from './debts.ts'
import { byName } from './partners.ts'

/** Cuántas veces se anotó algo con cada persona desde ese día. */
export function countDebts(debts: Debt[], since: Day): Map<string, number> {
  const uses = new Map<string, number>()
  for (const { personId, date } of debts) {
    if (date >= since) uses.set(personId, (uses.get(personId) ?? 0) + 1)
  }
  return uses
}

/** Primero con quienes más se anota, y el resto por nombre. */
export const byUse = (people: SavedPerson[], uses: Map<string, number>) =>
  people.toSorted((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || byName(a, b))

/**
 * Las que están a la vista si no entran todas. Las elegidas están siempre, en lugar de las menos
 * frecuentes: si no, se anotaría algo a alguien que no se ve.
 */
export function atHand(ordered: SavedPerson[], chosenIds: string[]): SavedPerson[] {
  if (ordered.length <= PLACES) return ordered
  const isChosen = ({ id }: SavedPerson) => chosenIds.includes(id)
  const first = ordered.slice(0, PLACES - 1)
  const hidden = ordered.slice(PLACES - 1).filter(isChosen)
  const room = Math.max(PLACES - 1 - hidden.length, 0)
  const spare = first.filter((person) => !isChosen(person))
  const leaving = spare.slice(Math.max(spare.length - (first.length - room), 0))
  return [...first.filter((person) => !leaving.includes(person)), ...hidden]
}
