import { type Change, saving } from '../data/change.ts'
import type { Person, SavedPerson } from './debts.ts'

/** Con quién paga junto alguien. Vale solo si las dos se apuntan: si una ya no está, no hay pareja. */
export const partnerOf = ({ id, partnerId }: SavedPerson, people: SavedPerson[]) =>
  people.find((one) => one.id === partnerId && one.partnerId === id)

/** En `?ver=`: la cuenta de las dos. */
export const TOGETHER = 'juntos'

/** Siempre en el mismo orden, se haya entrado por la que se haya entrado. */
export const byName = (a: SavedPerson, b: SavedPerson) => a.name.localeCompare(b.name, 'es')

/** Las cuentas que se muestran en la lista: las dos que pagan juntas son una sola. Por nombre. */
export function accountsOf(people: SavedPerson[]): SavedPerson[][] {
  const seen = new Set<string>()
  return people.toSorted(byName).flatMap((person) => {
    if (seen.has(person.id)) return []
    const partner = partnerOf(person, people)
    if (partner) seen.add(partner.id)
    return [partner ? [person, partner] : [person]]
  })
}

/**
 * Corrige a una persona, o la borra si no hay `next`. También corrige a con quién pasa a pagar y a
 * quienes quedan sin su pareja, así siempre se apuntan de a dos.
 */
export function savePerson(id: string, next: Person | null, people: SavedPerson[]): Change[] {
  const partnerId = next?.partnerId
  const others = people.flatMap(({ partnerId: old, ...one }): Change[] => {
    if (one.id === id) return []
    const isNew = one.id === partnerId
    const isLeft = !isNew && old !== undefined && (old === id || old === partnerId)
    if (isLeft) return [saving('people', one)]
    return isNew && old !== id ? [saving('people', { ...one, partnerId: id })] : []
  })
  return [{ in: 'people', id, data: next }, ...others]
}
