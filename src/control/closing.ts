import { summarize } from '../month/summary.ts'
import type { Movement } from '../movements/movement.ts'
import { type Month, monthOf, monthsBetween } from '../shared/dates.ts'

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

/** El mismo límite está en firestore.rules. */
export const MAX_BALANCE = 10_000_000_000_000

export const realOf = ({ cash, bank, people, card }: Balances) => cash + bank + people - card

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
