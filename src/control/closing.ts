import { summarize } from '../month/summary.ts'
import type { Movement } from '../movements/movement.ts'
import type { Debt } from '../people/debts.ts'
import { addMonths, type Day, dayIn, type Month, monthOf, monthsBetween } from '../shared/dates.ts'

/*
 * La cuenta central de Mango: cuánto debería haber, cuánto hay y la diferencia. Está explicada en
 * docs/casos-de-uso.md. Todos los montos son centavos enteros y pueden ser negativos.
 */

/** Lo que hay de verdad en un momento. */
export type Balances = {
  cash: number
  bank: number
  /** El neto de todas las personas: positivo si me deben, negativo si debo. */
  people: number
  /**
   * La parte de otros en compras con crédito que todavía no pagué. Ya me la deben, pero la plata
   * sigue en el banco.
   */
  card: number
}

/** El control con el que se cerró un mes. Su id es el mes. */
export type Closing = Balances & {
  /** Con cuánto empezó el mes. Se guarda porque puede no ser igual al cierre anterior. */
  opening: number
  /** El neto ya confirmado de los meses siguientes, que está incluido en efectivo y banco. */
  ahead: number
  /** Vino de la planilla histórica. */
  imported: boolean
}
export type SavedClosing = Closing & { id: Month }

/** El último control que se hizo, que no cierra el mes. */
export type Check = {
  date: Day
  cash: number
  bank: number
  /** La de ese momento: después cambian la plata y los movimientos. `null` si no había con qué comparar. */
  difference: number | null
}

/**
 * La última vez que la cuenta coincidió. Con lo que cambió desde entonces se sabe si lo que falta
 * salió del efectivo o del banco. Alcanza con una: guardar todas sería juntar datos de más.
 */
export type Matched = {
  /** Cuándo, en milisegundos. */
  at: number
  cash: number
  bank: number
  /** El efectivo que se movió según lo anotado en ese momento. Ver `cashNotedIn`. */
  cashNoted: number
  /** El último cierre que había. Con otro ya no sirve: se cuenta desde cero. */
  since: Month
}

/** El mismo límite está en firestore.rules. */
export const MAX_BALANCE = 10_000_000_000_000

export const isBalance = (cents: number | null): cents is number =>
  cents !== null && cents <= MAX_BALANCE
export const BALANCE_PROBLEM = 'Escribí cuánto hay, o 0 si no hay nada'

export const realOf = ({ cash, bank, people, card }: Balances) => cash + bank + people - card

/** La parte de otros en lo que falta pagar de la tarjeta. */
export const cardOf = (movements: Movement[]) =>
  movements
    .filter(({ status, method }) => status === 'pending' && method === 'credit')
    .reduce((sum, { others = 0 }) => sum + others, 0)

/** Con cuánto cerró el mes. No cambia aunque después se corrija un movimiento: era plata real. */
export const balanceOf = (closing: Closing) => realOf(closing) - closing.ahead

/**
 * Lo que no se sabe en qué se fue, si es negativa, o de dónde salió. Se calcula siempre con los
 * movimientos actuales: agregar un gasto olvidado la corrige sola.
 */
export const differenceOf = (closing: Closing, net: number) =>
  balanceOf(closing) - closing.opening - net

const netOf = (movements: Movement[], isIncluded: (month: Month) => boolean) =>
  summarize(movements.filter(({ date }) => isIncluded(monthOf(date)))).net

export type Opening = {
  cents: number
  /** El mes anterior sigue abierto, así que todavía puede cambiar. */
  isProvisional: boolean
}

/**
 * Con cuánto empieza un mes: el último cierre más lo confirmado de los meses que quedaron abiertos
 * en el medio. Sin ningún cierre anterior no se puede saber.
 */
export function openingOf(
  month: Month,
  closings: SavedClosing[],
  movements: Movement[],
): Opening | undefined {
  const last = lastClosing(closings.filter(({ id }) => id < month))
  if (!last) return undefined
  return {
    cents: balanceOf(last) + netOf(movements, (one) => one > last.id && one < month),
    isProvisional: monthsBetween(last.id, month) > 1,
  }
}

/** Cuánto debería haber en un mes abierto, con lo confirmado hasta ahora. */
export function expectedIn(
  month: Month,
  closings: SavedClosing[],
  movements: Movement[],
): number | undefined {
  const opening = openingOf(month, closings, movements)
  return opening && opening.cents + netOf(movements, (one) => one === month)
}

export function lastClosing(closings: SavedClosing[]): SavedClosing | undefined {
  return closings.toSorted((a, b) => a.id.localeCompare(b.id)).at(-1)
}

/** El cierre de un mes según lo que hay ahora, que incluye lo ya confirmado de los siguientes. */
export function closeMonth(
  month: Month,
  opening: number,
  balances: Balances,
  movements: Movement[],
): Closing {
  const ahead = netOf(movements, (one) => one > month)
  return { ...balances, opening, ahead, imported: false }
}

/** El día con el que se carga algo nuevo: hoy, o el primero que quedó abierto si ya se cerró el mes. */
export function openDay(now: Day, closings: SavedClosing[]): Day {
  const last = lastClosing(closings)
  return last && last.id >= monthOf(now) ? `${addMonths(last.id, 1)}-01` : now
}

/**
 * Los cierres que cambian al agregar deudas con fecha de un mes cerrado: ya existían al cerrarlo,
 * así que se suman a su saldo y al de los siguientes. Las diferencias posteriores no cambian. Para
 * quitar una deuda se pasa su monto con el signo contrario.
 *
 * Los cierres de la planilla ya incluían las deudas anotadas en ese momento, y solo cambian por un
 * gasto dividido, que es algo que faltaba.
 *
 * Lo que ya se debía al empezar a usar Mango es parte del punto de partida, así que también cambia con
 * cuánto empezó: si no, aparecería como plata que sobra o que falta.
 */
export function adjustClosings(
  closings: SavedClosing[],
  debts: { cents: number; date: Day; movementId?: string }[],
): SavedClosing[] {
  const next = new Map(closings.map((closing) => [closing.id, closing]))
  const months = [...next.keys()].sort()
  const changed = new Set<Month>()
  const first = next.get(months[0] ?? '')
  const start = first && isStart(first) ? first.id : undefined
  for (const { cents, date, movementId } of debts) {
    let carried = 0
    for (const month of months.filter((one) => one >= monthOf(date))) {
      const closing = next.get(month) as SavedClosing
      const isPrevious = month === start && !movementId
      const opening = closing.opening + (isPrevious ? cents : carried)
      carried = closing.imported && !movementId ? 0 : cents
      if (opening === closing.opening && carried === 0) continue
      // Deja de ser el de la planilla: importar otra vez no lo reemplaza.
      const people = closing.people + carried
      next.set(month, { ...closing, opening, people, imported: closing.imported && !carried })
      changed.add(month)
    }
  }
  return [...changed].sort().map((month) => next.get(month) as SavedClosing)
}

/**
 * El punto de partida de quien empieza: lo que tiene hoy es con lo que cerró el mes anterior. Así lo
 * que anote desde ahora es lo único que cambia la cuenta, cualquiera sea el día del mes.
 */
export const startingPoint = (cash: number, bank: number): Closing => ({
  opening: cash + bank,
  cash,
  bank,
  people: 0,
  card: 0,
  ahead: 0,
  imported: false,
})

/** Si un cierre es un punto de partida, y no el de un mes con movimientos. */
const isStart = (closing: SavedClosing) =>
  !closing.imported && closing.ahead === 0 && closing.opening === realOf(closing)

/**
 * El punto de partida, mientras sea el único cierre. Con otro mes ya cerrado no se corrige: la cuenta
 * sigue desde ese último, que era plata real, y no cambiaría.
 */
export function startOf(closings: SavedClosing[]): SavedClosing | undefined {
  const [first] = closings
  return closings.length === 1 && first && isStart(first) ? first : undefined
}

/** Con otro saldo. Lo que ya le debían, que se anotó en Personas, sigue igual. */
export const correctStart = (start: SavedClosing, cash: number, bank: number): SavedClosing => ({
  ...start,
  cash,
  bank,
  opening: realOf({ ...start, cash, bank }),
})

/**
 * Qué día proponer para la primera deuda de alguien. Mientras solo está el punto de partida, es algo
 * que ya se debía: con la fecha de hoy aparecería como plata que sobra o que falta.
 */
export function usualDebtDay(now: Day, closings: SavedClosing[]): Day {
  const start = startOf(closings)
  return start ? dayIn(start.id, 31) : openDay(now, closings)
}

/**
 * Cuánto efectivo entró o salió según lo anotado. Solo sirve para comparar dos momentos del mismo
 * período: lo que no se sabe de dónde salió se toma como del banco.
 */
export function cashNotedIn(movements: (Movement & { id: string })[], debts: Debt[]): number {
  const inCash = movements.filter(
    ({ method, status }) => method === 'cash' && status === 'confirmed',
  )
  const ids = new Set(inCash.map(({ id }) => id))
  // Si pagué por varios en efectivo, salió también lo de los demás.
  const fromPeople = debts.filter(
    ({ method, movementId }) => method === 'cash' || (movementId && ids.has(movementId)),
  )
  return summarize(inCash).net - fromPeople.reduce((sum, { cents }) => sum + cents, 0)
}

/** El primer mes sin cerrar. Sin ningún cierre, es el del movimiento más viejo. */
export function currentMonth(closings: SavedClosing[], movements: Movement[], now: Day): Month {
  const last = lastClosing(closings)
  if (last) return addMonths(last.id, 1)
  const months = movements
    .filter(({ status }) => status === 'confirmed')
    .map((one) => monthOf(one.date))
  return [...months, monthOf(now)].sort()[0] as Month
}

/** Cómo está la cuenta de un mes: lo que debería haber, lo que hay y con cuánto cierra. */
export type Account = { closing: Closing; expected: number; real: number; difference: number }

/**
 * La cuenta del primer mes abierto con lo que hay ahora. En el primer control no hay saldo inicial:
 * se toma el que hace que cierre, y sirve de punto de partida.
 */
export function accountOf(
  month: Month,
  closings: SavedClosing[],
  movements: Movement[],
  balances: Balances,
): Account {
  const net = netOf(movements, (one) => one === month)
  const known = openingOf(month, closings, movements)?.cents
  const draft = closeMonth(month, known ?? 0, balances, movements)
  const closing = known === undefined ? { ...draft, opening: balanceOf(draft) - net } : draft
  const real = balanceOf(closing)
  const difference = differenceOf(closing, net)
  return { closing, expected: real - difference, real, difference }
}
