import { type Day, formatShortDay } from '../shared/dates.ts'
import { formatMoney } from '../shared/money.ts'
import type { Phone } from './phone.ts'

export type Person = { name: string; phone?: Phone }
export type SavedPerson = Person & { id: string }

/** El mismo límite está en firestore.rules. */
export const MAX_PERSON_NAME = 40

/** Una anotación en la lista de una persona. */
export type Debt = {
  personId: string
  /** Positivo si me debe, negativo si le debo. Un pago va con el signo contrario a la deuda. */
  cents: number
  date: Day
  note: string
  /** El gasto dividido del que salió, si salió de uno. */
  movementId?: string
  /** Cuándo se cerró la lista en la que estaba. Sin este dato sigue abierta. */
  closedOn?: Day
}
export type SavedDebt = Debt & { id: string }

const isOpen = ({ closedOn }: Debt) => closedOn === undefined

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

/**
 * La lista abierta de una persona como texto, para mandársela. Está escrita para quien la recibe:
 * incluye solo lo suyo, y lo que ya pagó figura restando.
 */
export function toMessage(debts: Debt[]): string {
  const open = debts.filter(isOpen).toSorted((a, b) => a.date.localeCompare(b.date))
  const net = netOf(open)
  // Si soy yo quien debe, los signos se dan vuelta para que el total quede en positivo.
  const sign = net < 0 ? -1 : 1
  const lines = open.map(
    ({ date, note, cents }) =>
      `• ${formatShortDay(date)}: ${note || 'Sin descripción'}, ${formatMoney(cents * sign)}`,
  )
  const total =
    net === 0 ? 'Estamos a mano.' : `${net > 0 ? 'Me debés' : 'Te debo'} ${formatMoney(net * sign)}`
  return [...lines, '', total].join('\n')
}
