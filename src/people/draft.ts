import type { Day } from '../shared/dates.ts'
import type { Direction, SavedPerson } from './debts.ts'
import { partnerOf } from './partners.ts'
import { formatPhone } from './phone.ts'

/** Lo que se completa en el formulario, tal como se escribe. */
export type PersonValues = {
  name: string
  phone: string
  partnerId: string
  /** La primera deuda, solo al agregar a alguien. */
  direction: Direction
  amount: string
  note: string
  /** Vacía mientras no se la cambie, así un borrador de ayer no se guarda con la fecha de ayer. */
  date: Day | null
}

export const NEW_PERSON = 'persona/nueva'
export const personDraftId = (id = '') => `persona/${id}`

export const emptyPerson: PersonValues = {
  name: '',
  phone: '',
  partnerId: '',
  direction: 'owed',
  amount: '',
  note: '',
  date: null,
}

export const personValuesOf = (person: SavedPerson, people: SavedPerson[]): PersonValues => ({
  ...emptyPerson,
  name: person.name,
  phone: person.phone ? formatPhone(person.phone) : '',
  partnerId: partnerOf(person, people)?.id ?? '',
})
