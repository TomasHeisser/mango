import type { Category } from '../categories/category.ts'
import { adjustClosings, previousDebt, type SavedClosing } from '../control/closing.ts'
import { type Change, newId, saving } from '../data/change.ts'
import type { Kind, Movement } from '../movements/movement.ts'
import type { Day } from '../shared/dates.ts'
import { type Debt, netByPerson, netOf, type PaidBy, type SavedDebt } from './debts.ts'
import type { DebtValues } from './PersonForm.tsx'

/*
 * Lo que cierra la lista de una persona. Cada función recibe sus anotaciones abiertas y devuelve
 * los cambios, que se guardan todos juntos.
 */

const closing = (open: SavedDebt[], day: Day) =>
  open.map((debt) => saving('debts', { ...debt, closedOn: day }))

/** Anota una deuda. Si tiene fecha de un mes cerrado, también corrige los cierres. */
export const addDebt = (personId: string, values: DebtValues, closings: SavedClosing[]) =>
  addDebts([{ ...values, personId }], closings)

/** Lo mismo con varias a la vez. Los cierres se corrigen por la suma de todas. */
export const addDebts = (debts: Debt[], closings: SavedClosing[]): Change[] => [
  ...debts.map((debt): Change => ({ in: 'debts', id: newId(), data: debt })),
  ...adjustClosings(closings, debts).map((one) => saving('closings', one)),
]

/**
 * La primera deuda de alguien. Si recién se empieza a usar Mango y es de antes, es parte del punto de
 * partida: si no, aparecería como plata que sobra o que falta.
 */
export function firstDebt(
  personId: string,
  values: DebtValues,
  now: Day,
  closings: SavedClosing[],
): Change[] {
  const { date, closing } = previousDebt(values.cents, now, closings)
  if (!closing || values.date > date) return addDebt(personId, values, closings)
  return [{ in: 'debts', id: newId(), data: { ...values, personId } }, saving('closings', closing)]
}

export type Payment = { cents: number; method: PaidBy }

/** Anota un pago. Va con el signo contrario al saldo, y si lo cancela la lista se cierra. */
export function pay(
  personId: string,
  open: SavedDebt[],
  { cents, method }: Payment,
  day: Day,
): Change[] {
  const net = netOf(open)
  const payment: Debt = {
    personId,
    cents: net < 0 ? cents : -cents,
    date: day,
    note: 'Pago',
    method,
  }
  const isSettled = net + payment.cents === 0
  return [
    { in: 'debts', id: newId(), data: isSettled ? { ...payment, closedOn: day } : payment },
    ...(isSettled ? closing(open, day) : []),
  ]
}

/** Cierra las listas de varias personas con un solo pago: a cada una se le anota lo suyo. */
export const payAll = (open: SavedDebt[], method: PaidBy, day: Day): Change[] =>
  [...netByPerson(open)].flatMap(([personId, net]) => {
    const own = open.filter((debt) => debt.personId === personId)
    return net === 0 ? closing(own, day) : pay(personId, own, { cents: Math.abs(net), method }, day)
  })

/** Dónde se registran las diferencias que se perdonan. Se crean la primera vez que hacen falta. */
const adjustments: Record<Kind, Category> = {
  expense: {
    id: 'ajustes',
    name: 'Ajustes',
    kind: 'expense',
    group: 'otros',
    order: 900,
    archived: false,
  },
  income: {
    id: 'ajustes-ingreso',
    name: 'Ajustes',
    kind: 'income',
    group: 'ingresos',
    order: 901,
    archived: false,
  },
}

/**
 * Cierra la lista aunque el saldo no sea cero. La diferencia es un gasto si me debían, o un ingreso
 * si debía yo: así el control sigue dando bien.
 */
export function evenUp(
  person: { id: string; name: string },
  open: SavedDebt[],
  categories: Category[],
  day: Day,
): Change[] {
  const net = netOf(open)
  if (net === 0) return closing(open, day)

  const { id: categoryId, ...category } = adjustments[net > 0 ? 'expense' : 'income']
  const movement: Movement = {
    kind: category.kind,
    status: 'confirmed',
    cents: Math.abs(net),
    date: day,
    categoryId,
    note: `A mano con ${person.name}`,
    method: 'bank',
  }
  const movementId = newId()
  const debt: Debt = {
    personId: person.id,
    cents: -net,
    date: day,
    note: 'Quedamos a mano',
    movementId,
    closedOn: day,
  }
  const isMissing = !categories.some(({ id }) => id === categoryId)
  return [
    ...(isMissing ? [{ in: 'categories' as const, id: categoryId, data: category }] : []),
    { in: 'movements', id: movementId, data: movement },
    { in: 'debts', id: newId(), data: debt },
    ...closing(open, day),
  ]
}
