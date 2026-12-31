import type { Day } from '../shared/dates.ts'
import type { Phone } from './phone.ts'

export type Person = {
  name: string
  phone?: Phone
  /** Con quién paga junto. Las dos se apuntan entre sí. */
  partnerId?: string
}
export type SavedPerson = Person & { id: string }

/** El mismo límite está en firestore.rules. */
export const MAX_PERSON_NAME = 40

export type PaidBy = 'bank' | 'cash'

export type Direction = 'owed' | 'owing'

/** Una anotación en la lista de una persona. */
export type Debt = {
  personId: string
  /** Positivo si me debe, negativo si le debo. Un pago va con el signo contrario a la deuda. */
  cents: number
  date: Day
  note: string
  /** El gasto dividido del que salió, si salió de uno. */
  movementId?: string
  /** Solo en un pago: por dónde entró o salió la plata. Los de antes no lo tienen y se toman como del banco. */
  method?: PaidBy
  /** Cuándo se cerró la lista en la que estaba. Sin este dato sigue abierta. */
  closedOn?: Day
}
export type SavedDebt = Debt & { id: string }

const isOpen = ({ closedOn }: Debt) => closedOn === undefined

/** Los primeros pagos no guardaban el medio: se reconocen por la descripción con que se anotan. */
export const isPayment = ({ method, note, movementId }: Debt) =>
  method !== undefined || (note === 'Pago' && movementId === undefined)

/** El neto de lo que sigue abierto: positivo si me deben, negativo si debo. */
export const netOf = (debts: Debt[]) =>
  debts.filter(isOpen).reduce((sum, { cents }) => sum + cents, 0)

/** El neto de cada persona que tiene una lista abierta. */
export function netByPerson(debts: Debt[]): Map<string, number> {
  const nets = new Map<string, number>()
  for (const { personId, cents } of debts.filter(isOpen)) {
    nets.set(personId, (nets.get(personId) ?? 0) + cents)
  }
  return nets
}

/** Primero quien más debe, y después a quienes les debo, también de mayor a menor. */
export const byNet = (a: number, b: number) =>
  Math.sign(b) - Math.sign(a) || Math.abs(b) - Math.abs(a)
