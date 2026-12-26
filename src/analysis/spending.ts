import type { Movement } from '../movements/movement.ts'
import { addMonths, type Day, dayIn, type Month, monthOf } from '../shared/dates.ts'
import type { Convert } from './units.ts'

/** Un gasto con crédito cuenta cuando se paga, que es lo que cierra el mes, o cuando se compró. */
export type Basis = 'paid' | 'bought'

/** Cuánto se gastó en cada categoría, por mes. */
export type Spending = Map<Month, Map<string, number>>

/** @param untilDay hasta qué día de cada mes contar, o todo si no se indica. */
export function spendingOf(
  movements: Movement[],
  basis: Basis,
  convert: Convert,
  untilDay = 31,
): Spending {
  const spending: Spending = new Map()
  for (const { kind, status, method, cents, date, purchasedOn, categoryId } of movements) {
    // Por fecha de compra cuentan también las cuotas que faltan: ya se consumió.
    const isBought = basis === 'bought' && method === 'credit' && status === 'pending'
    if (kind !== 'expense' || (status !== 'confirmed' && !isBought)) continue
    const day = basis === 'bought' ? (purchasedOn ?? date) : date
    if (Number(day.slice(8)) > untilDay) continue
    const value = convert(cents, day)
    if (value === undefined) continue
    const month = spending.get(monthOf(day)) ?? new Map<string, number>()
    month.set(categoryId, (month.get(categoryId) ?? 0) + value)
    spending.set(monthOf(day), month)
  }
  return spending
}

/** Hasta qué día comparar un mes sin terminar. El último día, todos los meses cuentan enteros. */
export function dayToCompare(month: Month, now: Day): number | undefined {
  return month === monthOf(now) && now !== dayIn(month, 31) ? Number(now.slice(8)) : undefined
}

/** Lo gastado en cada mes hasta un mismo día, para no comparar un mes sin terminar con uno entero. */
export type SoFar = {
  spending: Spending
  /** Las categorías de los fijos se comparan enteras: pagarlos unos días antes cambiaría todo. */
  fixed: Set<string>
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
  /** Lo que se compara con `previous` y `average`. En un mes sin terminar no incluye los fijos. */
  compared: number
  /** Cuántos meses se promediaron. */
  averaged: number
  /** De la que más se gastó a la que menos, con las que solo tuvieron gastos el mes anterior. */
  categories: ({ categoryId: string } & Figures)[]
}

export function compareMonth(spending: Spending, month: Month, soFar?: SoFar): Comparison {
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
  const isSoFar = (categoryId: string) => soFar && !soFar.fixed.has(categoryId)
  const comparable = (one: Month) =>
    soFar
      ? [...(soFar.spending.get(one) ?? [])]
          .filter(([categoryId]) => isSoFar(categoryId))
          .reduce((sum, [, cents]) => sum + cents, 0)
      : totalOf(spending, one)
  return {
    ...figures(comparable),
    cents: totalOf(spending, month),
    compared: comparable(month),
    averaged: before.length,
    categories: [...new Set(shown)]
      .map((categoryId) => ({
        categoryId,
        ...figures(
          (one) =>
            (isSoFar(categoryId) ? soFar?.spending : spending)?.get(one)?.get(categoryId) ?? 0,
        ),
        cents: spending.get(month)?.get(categoryId) ?? 0,
      }))
      .sort((a, b) => b.cents - a.cents || (b.previous ?? 0) - (a.previous ?? 0)),
  }
}
