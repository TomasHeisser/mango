import type { Movement } from '../movements/movement.ts'
import { addMonths, type Month, monthOf } from '../shared/dates.ts'
import type { Convert } from './units.ts'

/** Un gasto con crédito cuenta cuando se paga, que es lo que cierra el mes, o cuando se compró. */
export type Basis = 'paid' | 'bought'

/** Cuánto se gastó en cada categoría, por mes. */
export type Spending = Map<Month, Map<string, number>>

export function spendingOf(movements: Movement[], basis: Basis, convert: Convert): Spending {
  const spending: Spending = new Map()
  for (const { kind, status, method, cents, date, purchasedOn, categoryId } of movements) {
    // Por fecha de compra cuentan también las cuotas que faltan: ya se consumió.
    const isBought = basis === 'bought' && method === 'credit' && status === 'pending'
    if (kind !== 'expense' || (status !== 'confirmed' && !isBought)) continue
    const day = basis === 'bought' ? (purchasedOn ?? date) : date
    const value = convert(cents, day)
    if (value === undefined) continue
    const month = spending.get(monthOf(day)) ?? new Map<string, number>()
    month.set(categoryId, (month.get(categoryId) ?? 0) + value)
    spending.set(monthOf(day), month)
  }
  return spending
}

export const totalOf = (spending: Spending, month: Month) =>
  [...(spending.get(month)?.values() ?? [])].reduce((sum, cents) => sum + cents, 0)

/** Cuántos meses entran en el promedio: más mezclarían otra época, menos lo mueve cualquier gasto. */
export const AVERAGED_MONTHS = 6

type Figures = {
  cents: number
  /** Lo del mes anterior y el promedio, o `undefined` si no hay meses con qué comparar. */
  previous: number | undefined
  average: number | undefined
}
export type Comparison = Figures & {
  /** Cuántos meses se promediaron. */
  averaged: number
  /** De la que más se gastó a la que menos, con las que solo tuvieron gastos el mes anterior. */
  categories: ({ categoryId: string } & Figures)[]
}

export function compareMonth(spending: Spending, month: Month): Comparison {
  const first = [...spending.keys()].sort()[0]
  const before = Array.from({ length: AVERAGED_MONTHS }, (_, index) =>
    addMonths(month, -1 - index),
  ).filter((one) => first !== undefined && one >= first)

  function figures(read: (month: Month) => number): Figures {
    const past = before.map(read)
    const sum = past.reduce((total, cents) => total + cents, 0)
    return {
      cents: read(month),
      previous: past[0],
      average: past.length > 0 ? Math.round(sum / past.length / 100) * 100 : undefined,
    }
  }

  const shown = [month, addMonths(month, -1)].flatMap((one) => [
    ...(spending.get(one)?.keys() ?? []),
  ])
  return {
    ...figures((one) => totalOf(spending, one)),
    averaged: before.length,
    categories: [...new Set(shown)]
      .map((categoryId) => ({
        categoryId,
        ...figures((one) => spending.get(one)?.get(categoryId) ?? 0),
      }))
      .sort((a, b) => b.cents - a.cents || (b.previous ?? 0) - (a.previous ?? 0)),
  }
}
